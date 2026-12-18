const mongoose = require('mongoose')
const ChristmasGift = require('../models/christmasGift.model')
const User = require('../models/user.model')
const coins = require('./coins.service')
const { emitActivity } = require('../utils/activityEmitter')
const {
  SEASON, GIFT_TIERS, GIFT_REACTIONS, summarizeReactions, dayKeyOf, isGiftDay, isNoelDay, seasonDayKeys, drawGift, tierOf,
} = require('../utils/christmasGift')

const fail = (status, message, code) => Object.assign(new Error(message), { status, code })

const serializeGift = (gift) => gift ? {
  id: String(gift._id),
  dayKey: gift.dayKey,
  tier: gift.tier,
  label: tierOf(gift.tier)?.label,
  emoji: tierOf(gift.tier)?.emoji,
  amount: gift.amount,
  noel: gift.noel,
  wish: gift.wish,
  openedAt: gift.createdAt,
} : null

// Cộng PC idempotent theo operationKey: hỏng giữa chừng thì lần gọi sau cộng nốt, không bao giờ cộng hai lần.
async function settle(gift) {
  if (gift.credited) return gift
  const updated = await coins.creditOnce(gift.userId, gift.amount, {
    type: 'christmas_gift',
    operationKey: `christmas_gift:${gift.userId}:${gift.dayKey}`,
    referenceType: 'ChristmasGift',
    referenceId: gift._id,
    metadata: { tier: gift.tier, dayKey: gift.dayKey, noel: gift.noel },
  })
  // null = operationKey đã áp dụng trước đó (lần trước cộng xong nhưng chưa kịp đánh dấu).
  const balanceAfter = updated?.polites ?? (await User.findById(gift.userId).select('polites'))?.polites
  return ChristmasGift.findByIdAndUpdate(gift._id, { $set: { credited: true, balanceAfter } }, { new: true })
}

async function getState(user, now = new Date()) {
  const year = now.getFullYear()
  const days = seasonDayKeys(year)
  const active = isGiftDay(now)
  const today = dayKeyOf(now)

  const recent = await ChristmasGift.find({ dayKey: { $in: days } })
    .sort({ createdAt: -1 }).limit(15).select('userId displayName tier amount noel createdAt reactions').lean()

  const state = {
    active,
    today,
    noel: isNoelDay(now),
    season: { startsOn: days[0], endsOn: days[days.length - 1], totalDays: days.length, month: SEASON.month },
    tiers: GIFT_TIERS.map(({ id, label, emoji, amount }) => ({ id, label, emoji, amount })),
    reactionChoices: GIFT_REACTIONS,
    recent: recent.map((gift) => ({
      id: String(gift._id),
      userId: String(gift.userId),
      displayName: gift.displayName,
      tier: gift.tier,
      emoji: tierOf(gift.tier)?.emoji,
      label: tierOf(gift.tier)?.label,
      amount: gift.amount,
      noel: gift.noel,
      openedAt: gift.createdAt,
      reactions: summarizeReactions(gift.reactions),
    })),
    todayGift: null,
    openedDays: [],
    totalReceived: 0,
  }
  if (!user) return state

  let mine = await ChristmasGift.find({ userId: user._id, dayKey: { $in: days } }).sort({ dayKey: 1 })
  mine = await Promise.all(mine.map(settle))
  state.openedDays = mine.map((gift) => gift.dayKey)
  state.totalReceived = mine.reduce((sum, gift) => sum + gift.amount, 0)
  state.todayGift = serializeGift(mine.find((gift) => gift.dayKey === today))
  return state
}

async function openGift(user, io, now = new Date()) {
  if (!isGiftDay(now)) {
    throw fail(400, `Hộp quà chỉ mở từ ${SEASON.startDay}/${SEASON.month} đến ${SEASON.endDay}/${SEASON.month}`, 'SEASON_CLOSED')
  }
  const dayKey = dayKeyOf(now)
  const drawn = drawGift(now)

  let gift
  try {
    gift = await ChristmasGift.create({
      userId: user._id,
      displayName: user.displayName || user.username,
      dayKey,
      ...drawn,
    })
  } catch (error) {
    if (error?.code !== 11000) throw error
    const existing = await settle(await ChristmasGift.findOne({ userId: user._id, dayKey }))
    return { alreadyOpened: true, gift: serializeGift(existing), balance: existing.balanceAfter }
  }

  gift = await settle(gift)
  emitActivity(io, {
    // id cố định theo hộp để client gộp với danh sách nạp sẵn, không hiện trùng.
    id: `gift-${gift._id}`,
    type: 'christmas_gift',
    giftId: String(gift._id),
    userId: String(gift.userId),
    tier: gift.tier,
    noel: gift.noel,
    displayName: gift.displayName,
    amount: gift.amount,
    emoji: tierOf(gift.tier)?.emoji,
    label: tierOf(gift.tier)?.label,
  })
  return { alreadyOpened: false, gift: serializeGift(gift), balance: gift.balanceAfter }
}

/**
 * Thả / đổi / gỡ cảm xúc cho lượt mở quà của người khác. Một update pipeline duy nhất:
 * bỏ reaction cũ của mình, rồi thêm emoji mới trừ khi đó chính là emoji vừa gỡ.
 */
async function react(user, giftId, emoji, io) {
  if (!GIFT_REACTIONS.includes(emoji)) throw fail(400, 'Cảm xúc không hợp lệ', 'BAD_REACTION')
  if (!mongoose.isValidObjectId(giftId)) throw fail(404, 'Không tìm thấy hộp quà', 'NOT_FOUND')

  const me = user._id
  const mine = { $filter: { input: '$reactions', cond: { $and: [{ $eq: ['$$this.userId', me] }, { $eq: ['$$this.emoji', emoji] }] } } }
  const others = { $filter: { input: '$reactions', cond: { $ne: ['$$this.userId', me] } } }
  const gift = await ChristmasGift.findOneAndUpdate(
    { _id: giftId, userId: { $ne: me } },
    [{
      $set: {
        reactions: {
          $cond: [
            { $gt: [{ $size: mine }, 0] },
            others,
            { $concatArrays: [others, [{ userId: me, displayName: user.displayName || user.username, emoji }]] },
          ],
        },
      },
    }],
    { new: true },
  )
  if (!gift) {
    const exists = await ChristmasGift.exists({ _id: giftId })
    if (exists) throw fail(400, 'Không tự thả cảm xúc cho quà của mình được nha', 'OWN_GIFT')
    throw fail(404, 'Không tìm thấy hộp quà', 'NOT_FOUND')
  }

  const reactions = summarizeReactions(gift.reactions)
  io?.emit('christmas_gift_reactions', { giftId: String(gift._id), reactions })
  return { giftId: String(gift._id), reactions }
}

module.exports = { getState, openGift, react }
