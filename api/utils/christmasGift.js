const crypto = require('crypto')

// Mùa phát quà tính theo ngày lịch giờ server (TZ=Asia/Ho_Chi_Minh), lặp lại mỗi năm.
const SEASON = { month: 12, startDay: 18, endDay: 26 }
// Đêm Noel và ngày Giáng sinh: quà nhân đôi.
const NOEL_DAYS = new Set([24, 25])
const NOEL_MULTIPLIER = 2

// Kỳ vọng ~23 PC/ngày, ngang thưởng đăng nhập; trọng số cộng lại = 100.
const GIFT_TIERS = [
  { id: 'candy', label: 'Kẹo gậy', emoji: '🍬', amount: 10, weight: 38 },
  { id: 'cookie', label: 'Bánh gừng', emoji: '🍪', amount: 20, weight: 30 },
  { id: 'sock', label: 'Tất len', emoji: '🧦', amount: 30, weight: 18 },
  { id: 'bell', label: 'Chuông vàng', emoji: '🔔', amount: 50, weight: 11 },
  { id: 'star', label: 'Ngôi sao đỉnh thông', emoji: '⭐', amount: 100, weight: 3 },
]
const TOTAL_WEIGHT = GIFT_TIERS.reduce((sum, tier) => sum + tier.weight, 0)

const WISHES = [
  'Chúc bạn một mùa Giáng sinh ấm áp, deadline nào cũng xong sớm!',
  'Ông già Noel đã ghé — năm mới không còn bug production nhé!',
  'Chúc playlist của bạn luôn đứng top hàng chờ.',
  'Merry Christmas! Chúc bạn an lành, vui vẻ bên đồng đội.',
  'Chúc bạn cuối năm review toàn điểm A, thưởng Tết thật dày.',
  'Một chút ngọt ngào cho ngày làm việc — Giáng sinh vui vẻ!',
  'Chúc bạn tuyết rơi ngoài trời, còn trong lòng thì luôn ấm.',
  'Chúc mọi PR của bạn đều được approve ngay lần đầu.',
]

// Cảm xúc người khác thả vào lượt mở quà — mỗi người một cảm xúc cho mỗi hộp.
const GIFT_REACTIONS = ['🎉', '😱', '🤣', '🫂']

/** Gom danh sách reaction thô thành [{ emoji, count, userIds, names }], giữ thứ tự GIFT_REACTIONS. */
function summarizeReactions(reactions = []) {
  return GIFT_REACTIONS.map((emoji) => {
    const list = reactions.filter((item) => item.emoji === emoji)
    return {
      emoji,
      count: list.length,
      userIds: list.map((item) => String(item.userId)),
      names: list.slice(0, 6).map((item) => item.displayName),
    }
  }).filter((item) => item.count > 0)
}

const pad2 = (value) => String(value).padStart(2, '0')
const dayKeyOf = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`

const isGiftDay = (date) => date.getMonth() + 1 === SEASON.month
  && date.getDate() >= SEASON.startDay && date.getDate() <= SEASON.endDay

const isNoelDay = (date) => date.getMonth() + 1 === SEASON.month && NOEL_DAYS.has(date.getDate())

const seasonDayKeys = (year) => {
  const keys = []
  for (let day = SEASON.startDay; day <= SEASON.endDay; day++) keys.push(`${year}-${pad2(SEASON.month)}-${pad2(day)}`)
  return keys
}

/** randomInt(min, max) trả [min, max) — mặc định crypto.randomInt, test truyền hàm cố định. */
function drawGift(date, randomInt = crypto.randomInt) {
  let roll = randomInt(0, TOTAL_WEIGHT)
  let tier = GIFT_TIERS[GIFT_TIERS.length - 1]
  for (const candidate of GIFT_TIERS) {
    if (roll < candidate.weight) { tier = candidate; break }
    roll -= candidate.weight
  }
  const noel = isNoelDay(date)
  return {
    tier: tier.id,
    amount: tier.amount * (noel ? NOEL_MULTIPLIER : 1),
    noel,
    wish: WISHES[randomInt(0, WISHES.length)],
  }
}

const tierOf = (id) => GIFT_TIERS.find((tier) => tier.id === id) || null

module.exports = {
  SEASON, NOEL_MULTIPLIER, GIFT_TIERS, WISHES, GIFT_REACTIONS, summarizeReactions,
  dayKeyOf, isGiftDay, isNoelDay, seasonDayKeys, drawGift, tierOf,
}
