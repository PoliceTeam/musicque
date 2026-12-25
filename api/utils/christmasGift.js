const crypto = require('crypto')

// Ba mùa quà nối liền nhau, tính theo ngày lịch giờ Việt Nam (vietnamNow), lặp lại mỗi năm:
// christmas 18–26/12 → newyear 27/12–4/1 → tet 5/1 tới hết mùng 3 Tết.
const GIFT_EVENTS = ['christmas', 'newyear', 'tet']

// Mùng 1 Tết theo giờ VN (thuật toán Hồ Ngọc Đức) — khớp TET_DATES trong client/src/utils/season.js.
// Đừng thay bằng Intl lịch 'chinese': ICU trả sai 2027. Hết bảng thì mùa Tết tự tắt, nhớ bổ sung năm mới.
const TET_DATES = {
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-02',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
  2036: '2036-01-28',
}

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

// Các mùa sau dùng đúng thang tiền và trọng số của Giáng sinh, chỉ đổi món quà.
const onSameLadder = (items) => items.map((item, index) => ({
  ...item, amount: GIFT_TIERS[index].amount, weight: GIFT_TIERS[index].weight,
}))

const NEWYEAR_TIERS = onSameLadder([
  { id: 'sparkler', label: 'Pháo bông que', emoji: '🎇' },
  { id: 'cake', label: 'Bánh kem', emoji: '🍰' },
  { id: 'balloon', label: 'Bóng bay', emoji: '🎈' },
  { id: 'cheers', label: 'Ly chúc mừng', emoji: '🥂' },
  { id: 'firework', label: 'Pháo hoa giao thừa', emoji: '🎆' },
])

const TET_TIERS = onSameLadder([
  { id: 'seed', label: 'Hạt dưa', emoji: '🌻' },
  { id: 'melon', label: 'Dưa hấu đỏ', emoji: '🍉' },
  { id: 'cracker', label: 'Tràng pháo đỏ', emoji: '🧨' },
  { id: 'mai', label: 'Cành mai vàng', emoji: '🌼' },
  { id: 'lixi', label: 'Lì xì đại cát', emoji: '🧧' },
])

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

const NEWYEAR_WISHES = [
  'Chúc năm mới họp ít đi một nửa mà việc vẫn xong như thường.',
  'Chúc cả năm không ai nhắn "em ơi, gấp" lúc 17:55 thứ Sáu.',
  'Chúc task bạn hứa hai ngày thì đúng hai ngày là xong.',
  'Chúc deploy chiều thứ Sáu êm ru, cuối tuần điện thoại nằm im.',
  'Chúc bài bạn order luôn tới lượt đúng lúc cả phòng đang có mặt.',
  'Chúc việc tồn năm cũ có cái nào thì tự hết hạn cái đó.',
  'Chúc laptop năm mới không đòi cập nhật giữa lúc bạn đang trình bày.',
  'Chúc năm nay mọi người trả lời tin nhắn của bạn trước khi bạn kịp nhắc.',
]

const TET_WISHES = [
  'Chúc bạn về quê vé rẻ, đường thông, lúc lên lại nặng vali đồ ăn.',
  'Chúc bạn ăn đủ ba ngày Tết mà cân nặng vẫn y như hôm tất niên.',
  'Chúc họ hàng hỏi lương đúng một câu rồi chuyển qua khen bạn mát tay.',
  'Chúc bạn hết Tết mở hộp thư ra chỉ thấy lời chúc, không thấy việc tồn.',
  'Chúc server trực Tết thay bạn, không gọi điện lấy một lần.',
  'Chúc bạn khai xuân nhận đúng ticket dễ nhất bảng.',
  'Chúc bao lì xì năm nay mở ra lúc nào cũng dày hơn bạn đoán.',
  'Chúc nồi bánh chưng nhà bạn chín đều, kế hoạch cả năm cũng vậy.',
]

const EVENT_GIFTS = {
  christmas: { tiers: GIFT_TIERS, wishes: WISHES },
  newyear: { tiers: NEWYEAR_TIERS, wishes: NEWYEAR_WISHES },
  tet: { tiers: TET_TIERS, wishes: TET_WISHES },
}
const ALL_TIERS = GIFT_EVENTS.flatMap((event) => EVENT_GIFTS[event].tiers)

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
/** Giờ treo tường ở Việt Nam, không phụ thuộc TZ của máy chủ: production để TZ trống thì ngày sẽ đổi lúc 7h sáng. */
const vietnamNow = (at = new Date()) => new Date(at.getTime() + (at.getTimezoneOffset() + 420) * 60_000)

const dayKeyOf = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`

const addDays = (dayKey, days) => {
  const [year, month, day] = dayKey.split('-').map(Number)
  return dayKeyOf(new Date(year, month - 1, day + days, 12))
}

/** [ngày đầu, ngày cuối] của một mùa trong chuỗi bắt đầu từ tháng 12 năm `year`; null khi chưa có ngày Tết. */
function eventRange(event, year) {
  if (event === 'christmas') return [`${year}-12-18`, `${year}-12-26`]
  if (event === 'newyear') return [`${year}-12-27`, `${year + 1}-01-04`]
  const tet = event === 'tet' ? TET_DATES[year + 1] : null
  return tet ? [`${year + 1}-01-05`, addDays(tet, 2)] : null
}

const chainRange = (year) => {
  const ranges = GIFT_EVENTS.map((event) => eventRange(event, year)).filter(Boolean)
  return [ranges[0][0], ranges[ranges.length - 1][1]]
}

/** Năm (của tháng 12) mở đầu chuỗi mùa quà chứa `date`; giữa hai chuỗi thì lấy chuỗi kế tiếp. */
const chainYearOf = (date) => {
  const year = date.getFullYear()
  return dayKeyOf(date) <= chainRange(year - 1)[1] ? year - 1 : year
}

/** 'christmas' | 'newyear' | 'tet' | null */
function giftEventOf(date) {
  const today = dayKeyOf(date)
  const year = chainYearOf(date)
  return GIFT_EVENTS.find((event) => {
    const range = eventRange(event, year)
    return range && range[0] <= today && today <= range[1]
  }) || null
}

/** Mùa của một hộp quà đã mở, suy từ dayKey nên hộp cũ không cần lưu thêm field. */
const eventOfDayKey = (dayKey) => {
  const [year, month, day] = dayKey.split('-').map(Number)
  return giftEventOf(new Date(year, month - 1, day, 12))
}

const isNoelDay = (date) => date.getMonth() + 1 === 12 && NOEL_DAYS.has(date.getDate())

/** Mọi ngày (YYYY-MM-DD) của mùa `event` thuộc chuỗi chứa `date`, hoặc chuỗi kế tiếp nếu đang ngoài mùa. */
function eventDayKeys(event, date) {
  const range = eventRange(event, chainYearOf(date))
  const keys = []
  if (range) for (let key = range[0]; key <= range[1]; key = addDays(key, 1)) keys.push(key)
  return keys
}

/** [ngày đầu, ngày cuối] của cả chuỗi ba mùa chứa `date`. */
const giftChainRange = (date) => chainRange(chainYearOf(date))

const tiersOf = (event) => (EVENT_GIFTS[event] || EVENT_GIFTS.christmas).tiers

/** randomInt(min, max) trả [min, max) — mặc định crypto.randomInt, test truyền hàm cố định. */
function drawGift(date, randomInt = crypto.randomInt) {
  const { tiers, wishes } = EVENT_GIFTS[giftEventOf(date)] || EVENT_GIFTS.christmas
  let roll = randomInt(0, TOTAL_WEIGHT)
  let tier = tiers[tiers.length - 1]
  for (const candidate of tiers) {
    if (roll < candidate.weight) { tier = candidate; break }
    roll -= candidate.weight
  }
  const noel = isNoelDay(date)
  return {
    tier: tier.id,
    amount: tier.amount * (noel ? NOEL_MULTIPLIER : 1),
    noel,
    wish: wishes[randomInt(0, wishes.length)],
  }
}

const tierOf = (id) => ALL_TIERS.find((tier) => tier.id === id) || null

module.exports = {
  GIFT_EVENTS, TET_DATES, NOEL_MULTIPLIER, GIFT_TIERS, NEWYEAR_TIERS, TET_TIERS, ALL_TIERS,
  WISHES, NEWYEAR_WISHES, TET_WISHES, GIFT_REACTIONS, summarizeReactions,
  vietnamNow, dayKeyOf, giftEventOf, eventOfDayKey, eventDayKeys, giftChainRange, isNoelDay, drawGift, tiersOf, tierOf,
}
