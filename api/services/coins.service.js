const crypto = require('crypto')
const User = require('../models/user.model')
const CoinTransaction = require('../models/coinTransaction.model')

// Số PC thưởng mỗi ngày khi user truy cập lần đầu trong ngày
const DAILY_BONUS = Number(process.env.DAILY_BONUS_PC || 20)

const createOperationKey = (type, userId) =>
  `${type}:${userId}:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`

async function recordTransaction(user, amount, details = {}) {
  if (!user || !Number.isFinite(amount) || amount === 0 || !details.type) return null

  const operationKey = details.operationKey || createOperationKey(details.type, user._id)

  try {
    return await CoinTransaction.create({
      userId: user._id,
      username: user.username,
      displayName: user.displayName || user.username,
      type: details.type,
      amount,
      balanceAfter: user.polites,
      operationKey,
      referenceType: details.referenceType,
      referenceId: details.referenceId,
      metadata: details.metadata,
    })
  } catch (error) {
    if (error?.code === 11000) {
      console.warn('[Coins] Bỏ qua ledger trùng operationKey:', operationKey)
      return null
    }

    // Ledger phục vụ analytics; không làm hỏng mutation số dư đã thành công.
    console.error('[Coins] Không ghi được lịch sử giao dịch:', error.message)
    return null
  }
}

const EARNED_ONLY_TYPES = new Set(['jungle_bet', 'jungle_payout', 'jungle_refund'])
const PVP_REFERENCE_TYPES = new Set(['XiangqiPvp', 'TableGameMatch'])
const SEED_GRANT_TYPES = new Set(['signup_grant', 'daily_bonus', 'lucky_rain_reward', 'christmas_gift'])

const earnedBalance = (user) => Math.max(0, (user?.polites ?? 0) - (user?.seedPolites ?? 0))

const isEarnedOnly = (transaction = {}) => transaction.earnedOnly === true
  || EARNED_ONLY_TYPES.has(transaction.type)
  || PVP_REFERENCE_TYPES.has(transaction.referenceType)

// Pure split used by house debits and by tests.
function seedSpentAmount(seedPolites, polites, amount) {
  const seed = Math.min(Math.max(0, Number(seedPolites) || 0), Math.max(0, Number(polites) || 0))
  return Math.min(seed, amount)
}

// Refunds put the seed stake back. Payouts put back at most the stake; the profit stays earned.
function seedRestoreAmount({ type, seedSpent, amount, stake, earnedOnly = false, grant = false }) {
  if (earnedOnly) return 0
  if (grant) return amount
  const spent = Math.max(0, Number(seedSpent) || 0)
  if (spent <= 0 || amount <= 0) return 0
  if (String(type || '').endsWith('_refund')) return Math.min(spent, amount)
  if (Number.isFinite(stake) && stake > 0) return Math.min(spent, stake, amount)
  return 0
}

async function resolveSeedRestore(transaction, amount) {
  if (isEarnedOnly(transaction)) return 0
  if (SEED_GRANT_TYPES.has(transaction.type)) return amount
  if (Number.isFinite(transaction.seedRestore)) {
    return Math.max(0, Math.min(transaction.seedRestore, amount))
  }
  const fromKey = transaction.restoreSeedFromOperationKey
  if (!fromKey) return 0
  const debitTxn = await CoinTransaction.findOne({ operationKey: fromKey }).select('metadata').lean()
  return seedRestoreAmount({
    type: transaction.type,
    seedSpent: debitTxn?.metadata?.seedSpent,
    amount,
    stake: Number(transaction.metadata?.stake),
  })
}

function spendSeedPipeline(amount, extraSet = {}) {
  const seedNow = {
    $min: [
      { $ifNull: ['$polites', 0] },
      { $max: [0, { $ifNull: ['$seedPolites', 0] }] },
    ],
  }
  return [
    {
      $set: {
        ...extraSet,
        seedSpentHold: { $min: [seedNow, amount] },
        polites: { $subtract: [{ $ifNull: ['$polites', 0] }, amount] },
        seedPolites: { $subtract: [seedNow, { $min: [seedNow, amount] }] },
      },
    },
  ]
}

async function clearSeedHold(userId) {
  await User.updateOne({ _id: userId }, { $unset: { seedSpentHold: 1 } })
}

// Đổi tên và trừ phí trên cùng document: lỗi/trùng tên không thể làm mất PC.
async function chargeProfileRename(user, names) {
  const updated = await User.findOneAndUpdate(
    {
      _id: user._id,
      username: user.username,
      displayName: user.displayName ?? null,
      polites: { $gte: 1000 },
    },
    spendSeedPipeline(1000, names),
    { new: true },
  )
  if (updated) {
    const seedSpent = updated.seedSpentHold || 0
    await clearSeedHold(user._id)
    await recordTransaction(updated, -1000, {
      type: 'profile_rename',
      metadata: {
        previousUsername: user.username,
        previousDisplayName: user.displayName,
        seedSpent,
      },
    })
  }
  return updated
}

// House spends take seed first. PvP spends only polites minus seedPolites.
async function debit(userId, amount, transaction = {}) {
  if (!Number.isFinite(amount) || amount <= 0) return null

  const earnedOnly = isEarnedOnly(transaction)
  const updated = await User.findOneAndUpdate(
    earnedOnly
      ? {
        _id: userId,
        $expr: {
          $gte: [
            { $subtract: [{ $ifNull: ['$polites', 0] }, { $ifNull: ['$seedPolites', 0] }] },
            amount,
          ],
        },
      }
      : { _id: userId, polites: { $gte: amount } },
    earnedOnly
      ? { $inc: { polites: -amount } }
      : spendSeedPipeline(amount),
    { new: true },
  )

  if (!updated) return null
  const seedSpent = earnedOnly ? 0 : (updated.seedSpentHold || 0)
  if (!earnedOnly) await clearSeedHold(userId)
  updated.$locals.seedSpent = seedSpent
  await recordTransaction(updated, -amount, {
    ...transaction,
    metadata: { ...(transaction.metadata || {}), seedSpent },
  })
  return updated
}

/**
 * Trừ PC idempotent theo operationKey. Dùng cho request có thể được gửi lại
 * sau timeout/reload để một ván chỉ thu cược đúng một lần.
 */
async function debitOnce(userId, amount, transaction = {}) {
  const operationKey = transaction.operationKey
  if (!Number.isFinite(amount) || amount <= 0 || !operationKey) return null

  const earnedOnly = isEarnedOnly(transaction)
  const updated = await User.findOneAndUpdate(
    earnedOnly
      ? {
        _id: userId,
        appliedCoinOperations: { $ne: operationKey },
        $expr: {
          $gte: [
            { $subtract: [{ $ifNull: ['$polites', 0] }, { $ifNull: ['$seedPolites', 0] }] },
            amount,
          ],
        },
      }
      : {
        _id: userId,
        polites: { $gte: amount },
        appliedCoinOperations: { $ne: operationKey },
      },
    earnedOnly
      ? {
        $inc: { polites: -amount },
        $addToSet: { appliedCoinOperations: operationKey },
      }
      : spendSeedPipeline(amount, {
        appliedCoinOperations: {
          $concatArrays: [{ $ifNull: ['$appliedCoinOperations', []] }, [operationKey]],
        },
      }),
    { new: true },
  )

  if (!updated) return null
  const seedSpent = earnedOnly ? 0 : (updated.seedSpentHold || 0)
  if (!earnedOnly) await clearSeedHold(userId)
  updated.$locals.seedSpent = seedSpent
  await recordTransaction(updated, -amount, {
    ...transaction,
    metadata: { ...(transaction.metadata || {}), seedSpent },
  })
  return updated
}

/**
 * Cộng PC (thắng cược, hoàn cược khi void...). Trả về User đã cập nhật.
 */
function creditPipeline(amount, seedAdd, extraSet = {}) {
  const nextPolites = { $add: [{ $ifNull: ['$polites', 0] }, amount] }
  return [
    {
      $set: {
        ...extraSet,
        polites: nextPolites,
        seedPolites: {
          $min: [
            nextPolites,
            { $max: [0, { $add: [{ $ifNull: ['$seedPolites', 0] }, seedAdd] }] },
          ],
        },
      },
    },
  ]
}

async function credit(userId, amount, transaction = {}) {
  if (!Number.isFinite(amount) || amount <= 0) return null
  const seedAdd = await resolveSeedRestore(transaction, amount)

  const updated = await User.findByIdAndUpdate(
    userId,
    creditPipeline(amount, seedAdd),
    { new: true },
  )

  if (updated) {
    await recordTransaction(updated, amount, transaction)
  }

  return updated
}

/**
 * Credit idempotent theo operationKey. Balance và dấu vết operation nằm trên cùng
 * User document nên một retry sau restart không thể cộng tiền lần thứ hai.
 */
async function creditOnce(userId, amount, transaction = {}) {
  const operationKey = transaction.operationKey
  if (!Number.isFinite(amount) || amount <= 0 || !operationKey) return null
  const seedAdd = await resolveSeedRestore(transaction, amount)

  const updated = await User.findOneAndUpdate(
    { _id: userId, appliedCoinOperations: { $ne: operationKey } },
    creditPipeline(amount, seedAdd, {
      appliedCoinOperations: {
        $concatArrays: [{ $ifNull: ['$appliedCoinOperations', []] }, [operationKey]],
      },
    }),
    { new: true },
  )

  if (updated) await recordTransaction(updated, amount, transaction)
  return updated
}

// Ví + dấu chống nhận trùng + biên nhận được ghi trong cùng một atomic update.
// Ledger có thể retry từ biên nhận kể cả khi ví đã thay đổi bởi cược/bid khác.
async function creditLuckyRainOnce(userId, amount, transaction) {
  const operationKey = transaction.operationKey
  if (!operationKey || !Number.isSafeInteger(amount) || amount <= 0) return null
  let user = await User.findOneAndUpdate(
    { _id: userId, appliedCoinOperations: { $ne: operationKey } },
    [
      { $set: {
        polites: { $add: [{ $ifNull: ['$polites', 0] }, amount] },
        seedPolites: { $min: [
          { $add: [{ $ifNull: ['$polites', 0] }, amount] },
          { $add: [{ $ifNull: ['$seedPolites', 0] }, amount] },
        ] },
        appliedCoinOperations: { $concatArrays: [
          { $ifNull: ['$appliedCoinOperations', []] }, [operationKey],
        ] },
      } },
      { $set: { luckyRainReceipts: { $concatArrays: [
        { $ifNull: ['$luckyRainReceipts', []] },
        [{ operationKey, amount, balanceAfter: '$polites', creditedAt: '$$NOW' }],
      ] } } },
    ],
    { new: true },
  ).select('+luckyRainReceipts')
  if (!user) user = await User.findById(userId).select('+luckyRainReceipts')
  const receipt = user?.luckyRainReceipts?.find((item) => item.operationKey === operationKey)
  if (!receipt) return null
  const recorded = await recordTransaction({
    _id: user._id, username: user.username, displayName: user.displayName,
    polites: receipt.balanceAfter,
  }, receipt.amount, transaction)
  if (!recorded && !await CoinTransaction.exists({ operationKey })) {
    throw new Error('Chưa ghi được lịch sử lì xì; sẽ thử lại từ biên nhận')
  }
  return { user, receipt }
}

/**
 * Trả thưởng cờ tướng và khóa trần ngày ngay trên User document. Pipeline
 * reset quota khi sang ngày mới rồi cộng tối đa phần còn lại; operationKey
 * giữ cho retry sau restart không trả thưởng hai lần.
 */
async function creditXiangqiRewardOnce(userId, requestedAmount, transaction = {}) {
  const operationKey = transaction.operationKey
  const dailyCap = Math.max(0, Number(transaction.dailyCap) || 0)
  const dateKey = transaction.dateKey
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || !operationKey || !dateKey) {
    return null
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, appliedCoinOperations: { $ne: operationKey } },
    [
      {
        $set: {
          appliedCoinOperations: {
            $concatArrays: [{ $ifNull: ['$appliedCoinOperations', []] }, [operationKey]],
          },
          xiangqiRewardEarned: {
            $cond: [{ $eq: ['$xiangqiRewardDateKey', dateKey] }, { $ifNull: ['$xiangqiRewardEarned', 0] }, 0],
          },
          xiangqiRewardDateKey: dateKey,
        },
      },
      {
        $set: {
          xiangqiLastRewardOperation: operationKey,
          xiangqiLastRewardAmount: {
            $min: [requestedAmount, { $max: [0, { $subtract: [dailyCap, '$xiangqiRewardEarned'] }] }],
          },
        },
      },
      {
        $set: {
          xiangqiRewardEarned: { $add: ['$xiangqiRewardEarned', '$xiangqiLastRewardAmount'] },
          polites: { $add: ['$polites', '$xiangqiLastRewardAmount'] },
        },
      },
    ],
    { new: true },
  )

  if (!updated) return null
  const credited = updated.xiangqiLastRewardOperation === operationKey
    ? updated.xiangqiLastRewardAmount
    : 0
  if (credited > 0) await recordTransaction(updated, credited, transaction)
  return { user: updated, credited }
}

/**
 * Trả thưởng nối từ với trần ngày ngay trong một atomic pipeline. Retry cùng
 * operationKey không thể cộng lại lần hai, kể cả server restart lúc settle.
 */
async function creditWordChainRewardOnce(userId, requestedAmount, transaction = {}) {
  const operationKey = transaction.operationKey
  const dailyCap = Math.max(0, Number(transaction.dailyCap) || 0)
  const dateKey = transaction.dateKey
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || !operationKey || !dateKey) {
    return null
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, appliedCoinOperations: { $ne: operationKey } },
    [
      {
        $set: {
          appliedCoinOperations: {
            $concatArrays: [{ $ifNull: ['$appliedCoinOperations', []] }, [operationKey]],
          },
          wordChainRewardEarned: {
            $cond: [
              { $eq: ['$wordChainRewardDateKey', dateKey] },
              { $ifNull: ['$wordChainRewardEarned', 0] },
              0,
            ],
          },
          wordChainRewardDateKey: dateKey,
        },
      },
      {
        $set: {
          wordChainLastRewardOperation: operationKey,
          wordChainLastRewardAmount: {
            $min: [
              requestedAmount,
              { $max: [0, { $subtract: [dailyCap, '$wordChainRewardEarned'] }] },
            ],
          },
        },
      },
      {
        $set: {
          wordChainRewardEarned: {
            $add: ['$wordChainRewardEarned', '$wordChainLastRewardAmount'],
          },
          polites: { $add: ['$polites', '$wordChainLastRewardAmount'] },
        },
      },
    ],
    { new: true },
  )

  if (!updated) {
    const previous = await User.findById(userId)
      .select('wordChainLastRewardOperation wordChainLastRewardAmount polites')
    if (previous?.wordChainLastRewardOperation === operationKey) {
      return { user: previous, credited: previous.wordChainLastRewardAmount || 0 }
    }
    return null
  }
  const credited = updated.wordChainLastRewardOperation === operationKey
    ? updated.wordChainLastRewardAmount
    : 0
  if (credited > 0) await recordTransaction(updated, credited, transaction)
  return { user: updated, credited }
}

async function creditRedLightRewardOnce(userId, requestedAmount, transaction = {}) {
  const operationKey = transaction.operationKey
  const dailyCap = Math.max(0, Number(transaction.dailyCap) || 0)
  const dateKey = transaction.dateKey
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || !operationKey || !dateKey) {
    return null
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, appliedCoinOperations: { $ne: operationKey } },
    [
      {
        $set: {
          appliedCoinOperations: {
            $concatArrays: [{ $ifNull: ['$appliedCoinOperations', []] }, [operationKey]],
          },
          redLightRewardEarned: {
            $cond: [
              { $eq: ['$redLightRewardDateKey', dateKey] },
              { $ifNull: ['$redLightRewardEarned', 0] },
              0,
            ],
          },
          redLightRewardDateKey: dateKey,
        },
      },
      {
        $set: {
          redLightLastRewardOperation: operationKey,
          redLightLastRewardAmount: {
            $min: [
              requestedAmount,
              { $max: [0, { $subtract: [dailyCap, '$redLightRewardEarned'] }] },
            ],
          },
        },
      },
      {
        $set: {
          redLightRewardEarned: {
            $add: ['$redLightRewardEarned', '$redLightLastRewardAmount'],
          },
          polites: { $add: ['$polites', '$redLightLastRewardAmount'] },
        },
      },
    ],
    { new: true },
  )

  if (!updated) {
    const previous = await User.findById(userId)
      .select('redLightLastRewardOperation redLightLastRewardAmount polites')
    if (previous?.redLightLastRewardOperation === operationKey) {
      return { user: previous, credited: previous.redLightLastRewardAmount || 0 }
    }
    return null
  }
  const credited = updated.redLightLastRewardOperation === operationKey
    ? updated.redLightLastRewardAmount
    : 0
  if (credited > 0) await recordTransaction(updated, credited, transaction)
  return { user: updated, credited }
}

/**
 * Thưởng đăng nhập ngày: +DAILY_BONUS, tối đa 1 lần/ngày lịch (giờ server).
 * Điều kiện lastDailyBonusAt < đầu ngày hôm nay nằm ngay trong câu update nên
 * hai request đồng thời chỉ một cái trúng — không cần transaction.
 */
async function claimDailyBonus(userId) {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const updated = await User.findOneAndUpdate(
    {
      _id: userId,
      $or: [{ lastDailyBonusAt: null }, { lastDailyBonusAt: { $lt: startOfToday } }],
    },
    { $inc: { polites: DAILY_BONUS, seedPolites: DAILY_BONUS }, $set: { lastDailyBonusAt: new Date() } },
    { new: true },
  )

  if (updated) {
    const dateKey = startOfToday.toISOString().slice(0, 10)
    await recordTransaction(updated, DAILY_BONUS, {
      type: 'daily_bonus',
      operationKey: `daily_bonus:${userId}:${dateKey}`,
    })
    return { granted: true, amount: DAILY_BONUS, balance: updated.polites }
  }

  const current = await User.findById(userId).select('polites')
  return { granted: false, amount: 0, balance: current?.polites ?? 0 }
}

/**
 * Top người dùng sở hữu nhiều PC nhất. Chỉ tính tài khoản thường đã kích hoạt,
 * không đưa admin hoặc user legacy chưa claim vào bảng xếp hạng.
 */
async function getLeaderboard(limit = 5) {
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 5))
  const users = await User.find({
    role: 'user',
    password: { $exists: true, $ne: null },
  })
    .select('username displayName color avatarId polites coreStartedAt coreExpiresAt coreStyle coreMotionEnabled coreIntensity')
    .sort({ polites: -1, createdAt: 1, _id: 1 })
    .limit(safeLimit)
    .lean()

  return users.map((user, index) => ({
    rank: index + 1,
    userId: user._id,
    username: user.username,
    displayName: user.displayName || user.username,
    color: user.color,
    avatarId: user.avatarId,
    core: User.getCoreProfile(user),
    balance: user.polites ?? 0,
  }))
}

const PERIOD_DAYS = {
  '7d': 7,
  '30d': 30,
}

async function getEconomyStats(period = '30d') {
  const normalizedPeriod = Object.hasOwn(PERIOD_DAYS, period) ? period : 'all'
  const transactionMatch = {}

  if (normalizedPeriod !== 'all') {
    const from = new Date()
    from.setDate(from.getDate() - PERIOD_DAYS[normalizedPeriod])
    transactionMatch.createdAt = { $gte: from }
  }

  const [transactionStats, circulation, ledgerStart] = await Promise.all([
    CoinTransaction.aggregate([
      { $match: transactionMatch },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                transactionCount: { $sum: 1 },
                activeUsers: { $addToSet: '$userId' },
                received: {
                  $sum: { $cond: [{ $gt: ['$amount', 0] }, '$amount', 0] },
                },
                spent: {
                  $sum: { $cond: [{ $lt: ['$amount', 0] }, { $abs: '$amount' }, 0] },
                },
                signupGranted: {
                  $sum: { $cond: [{ $eq: ['$type', 'signup_grant'] }, '$amount', 0] },
                },
                dailyGranted: {
                  $sum: { $cond: [{ $eq: ['$type', 'daily_bonus'] }, '$amount', 0] },
                },
                luckyRainGranted: {
                  $sum: { $cond: [{ $eq: ['$type', 'lucky_rain_reward'] }, '$amount', 0] },
                },
                christmasGiftGranted: {
                  $sum: { $cond: [{ $eq: ['$type', 'christmas_gift'] }, '$amount', 0] },
                },
                corePurchased: {
                  $sum: { $cond: [{ $eq: ['$type', 'core_purchase'] }, { $abs: '$amount' }, 0] },
                },
                profileRenameSpent: {
                  $sum: { $cond: [{ $eq: ['$type', 'profile_rename'] }, { $abs: '$amount' }, 0] },
                },
                coreBonus: {
                  $sum: { $cond: [{ $eq: ['$type', 'core_bonus'] }, '$amount', 0] },
                },
                songBidSpent: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'song_bid'] }, { $abs: '$amount' }, 0],
                  },
                },
                songSkipSpent: {
                  $sum: {
                    $cond: [
                      { $eq: ['$type', 'song_skip_contribution'] },
                      { $abs: '$amount' },
                      0,
                    ],
                  },
                },
                chohanWagered: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'chohan_bet'] }, { $abs: '$amount' }, 0],
                  },
                },
                chohanPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'chohan_payout'] }, '$amount', 0] },
                },
                thirteenWagered: {
                  $sum: { $cond: [{ $eq: ['$type', 'thirteen_stake'] }, { $abs: '$amount' }, 0] },
                },
                thirteenPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'thirteen_payout'] }, '$amount', 0] },
                },
                thirteenWinProfit: {
                  $sum: { $cond: [{ $eq: ['$type', 'thirteen_payout'] }, { $max: [0, { $subtract: ['$amount', { $ifNull: ['$metadata.stake', 0] }] }] }, 0] },
                },
                xiangqiWagered: {
                  $sum: { $cond: [{ $eq: ['$type', 'xiangqi_bet'] }, { $abs: '$amount' }, 0] },
                },
                xiangqiPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'xiangqi_payout'] }, '$amount', 0] },
                },
                wordChainSpent: {
                  $sum: { $cond: [{ $eq: ['$type', 'wordchain_answer'] }, { $abs: '$amount' }, 0] },
                },
                wordChainPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'wordchain_payout'] }, '$amount', 0] },
                },
                redLightPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'redlight_payout'] }, '$amount', 0] },
                },
                lotteryWagered: {
                  $sum: { $cond: [{ $eq: ['$type', 'lottery_bet'] }, { $abs: '$amount' }, 0] },
                },
                lotteryPayout: {
                  $sum: { $cond: [{ $eq: ['$type', 'lottery_payout'] }, '$amount', 0] },
                },
                refunded: {
                  $sum: {
                    $cond: [
                      {
                        $in: [
                          '$type',
                          [
                            'song_bid_refund',
                            'song_skip_refund',
                            'chohan_refund',
                            'thirteen_refund',
                            'xiangqi_refund',
                            'wordchain_refund',
                            'lottery_refund',
                          ],
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                songBidRefund: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'song_bid_refund'] }, '$amount', 0],
                  },
                },
                songSkipRefund: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'song_skip_refund'] }, '$amount', 0],
                  },
                },
                chohanRefund: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'chohan_refund'] }, '$amount', 0],
                  },
                },
                xiangqiRefund: {
                  $sum: { $cond: [{ $eq: ['$type', 'xiangqi_refund'] }, '$amount', 0] },
                },
                wordChainRefund: {
                  $sum: { $cond: [{ $eq: ['$type', 'wordchain_refund'] }, '$amount', 0] },
                },
                lotteryRefund: {
                  $sum: { $cond: [{ $eq: ['$type', 'lottery_refund'] }, '$amount', 0] },
                },
              },
            },
            {
              $project: {
                _id: 0,
                transactionCount: 1,
                activeUserCount: { $size: '$activeUsers' },
                received: 1,
                spent: 1,
                signupGranted: 1,
                dailyGranted: 1,
                luckyRainGranted: 1,
                christmasGiftGranted: 1,
                corePurchased: 1,
                coreBonus: 1,
                songBidSpent: 1,
                songSkipSpent: 1,
                chohanWagered: 1,
                chohanPayout: 1,
                thirteenWagered: 1,
                thirteenPayout: 1,
                thirteenWinProfit: 1,
                xiangqiWagered: 1,
                xiangqiPayout: 1,
                wordChainSpent: 1,
                wordChainPayout: 1,
                redLightPayout: 1,
                lotteryWagered: 1,
                lotteryPayout: 1,
                refunded: 1,
                songBidRefund: 1,
                songSkipRefund: 1,
                chohanRefund: 1,
                xiangqiRefund: 1,
                wordChainRefund: 1,
                lotteryRefund: 1,
              },
            },
          ],
          topUsers: [
            {
              $group: {
                _id: '$userId',
                username: { $last: '$username' },
                displayName: { $last: '$displayName' },
                received: {
                  $sum: { $cond: [{ $gt: ['$amount', 0] }, '$amount', 0] },
                },
                spent: {
                  $sum: { $cond: [{ $lt: ['$amount', 0] }, { $abs: '$amount' }, 0] },
                },
                transactionCount: { $sum: 1 },
              },
            },
            { $addFields: { activity: { $add: ['$received', '$spent'] } } },
            { $sort: { activity: -1, transactionCount: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 0,
                userId: '$_id',
                username: 1,
                displayName: 1,
                received: 1,
                spent: 1,
                net: { $subtract: ['$received', '$spent'] },
                transactionCount: 1,
              },
            },
          ],
        },
      },
    ]),
    User.aggregate([
      {
        $match: {
          role: 'user',
          password: { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          currentSupply: { $sum: { $ifNull: ['$polites', 0] } },
          userCount: { $sum: 1 },
        },
      },
      { $project: { _id: 0, currentSupply: 1, userCount: 1 } },
    ]),
    CoinTransaction.findOne().sort({ createdAt: 1 }).select('createdAt').lean(),
  ])

  const totals = transactionStats[0]?.totals?.[0] || {
    transactionCount: 0,
    activeUserCount: 0,
    received: 0,
    spent: 0,
    signupGranted: 0,
    dailyGranted: 0,
    luckyRainGranted: 0,
    christmasGiftGranted: 0,
    corePurchased: 0,
    profileRenameSpent: 0,
    coreBonus: 0,
    songBidSpent: 0,
    songSkipSpent: 0,
    chohanWagered: 0,
    chohanPayout: 0,
    refunded: 0,
    songBidRefund: 0,
    songSkipRefund: 0,
    chohanRefund: 0,
    thirteenWagered: 0,
    thirteenPayout: 0,
    thirteenWinProfit: 0,
    xiangqiWagered: 0,
    xiangqiPayout: 0,
    xiangqiRefund: 0,
    wordChainSpent: 0,
    wordChainPayout: 0,
    wordChainRefund: 0,
    redLightPayout: 0,
    lotteryWagered: 0,
    lotteryPayout: 0,
    lotteryRefund: 0,
  }

  return {
    period: normalizedPeriod,
    trackingSince: ledgerStart?.createdAt || null,
    circulation: circulation[0] || { currentSupply: 0, userCount: 0 },
    totals: {
      ...totals,
      issued: totals.signupGranted + totals.dailyGranted + totals.coreBonus + (totals.luckyRainGranted || 0) + (totals.christmasGiftGranted || 0),
      songBidConsumed: totals.songBidSpent - totals.songBidRefund,
      songSkipConsumed: totals.songSkipSpent - totals.songSkipRefund,
      houseNet:
        totals.songBidSpent
        + totals.songSkipSpent
        + totals.corePurchased
        + (totals.thirteenWagered || 0)
        + (totals.profileRenameSpent || 0)
        + totals.chohanWagered
        + totals.xiangqiWagered
        + totals.wordChainSpent
        + (totals.lotteryWagered || 0)
        - (totals.thirteenPayout || 0)
        - totals.chohanPayout
        - totals.xiangqiPayout
        - totals.wordChainPayout
        - (totals.redLightPayout || 0)
        - (totals.lotteryPayout || 0)
        - totals.coreBonus
        - totals.refunded,
      playerWinProfit:
        (totals.thirteenWinProfit || 0)
        + totals.chohanPayout / 2
        + Math.max(0, totals.xiangqiPayout - totals.xiangqiWagered)
        + Math.max(0, totals.wordChainPayout - totals.wordChainSpent)
        + (totals.redLightPayout || 0)
        + Math.max(0, (totals.lotteryPayout || 0) - (totals.lotteryWagered || 0)),
    },
    topUsers: transactionStats[0]?.topUsers || [],
  }
}

/**
 * Backfill 1 lần lúc boot: cấp số dư khởi điểm cho user tạo từ thời chưa có ví.
 * Idempotent — chỉ chạm doc thiếu field polites.
 */
async function backfillBalances(startBalance = 100) {
  const result = await User.updateMany(
    { polites: { $exists: false } },
    { $set: { polites: startBalance } },
  )
  return result.modifiedCount || 0
}

module.exports = {
  DAILY_BONUS,
  chargeProfileRename,
  debit,
  debitOnce,
  credit,
  creditOnce,
  creditLuckyRainOnce,
  creditXiangqiRewardOnce,
  creditWordChainRewardOnce,
  creditRedLightRewardOnce,
  recordTransaction,
  earnedBalance,
  seedSpentAmount,
  seedRestoreAmount,
  claimDailyBonus,
  getLeaderboard,
  getEconomyStats,
  backfillBalances,
}
