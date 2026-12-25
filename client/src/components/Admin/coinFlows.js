// Gom số liệu kho bạc thành dòng tiền theo nguồn, nhìn từ phía ví người dùng.
const SOURCES = [
  { key: 'signup', label: 'Vốn đăng ký', in: [['signupGranted', 'Vốn đăng ký']] },
  { key: 'daily', label: 'Thưởng mỗi ngày', in: [['dailyGranted', 'Thưởng mỗi ngày']] },
  { key: 'lucky', label: 'Lì xì', in: [['luckyRainGranted', 'Đã phát lì xì']] },
  { key: 'christmas', label: 'Quà mùa lễ', in: [['christmasGiftGranted', 'Đã phát quà Giáng sinh, Năm mới, Tết']] },
  { key: 'bid', label: 'Bid nhạc', out: [['songBidSpent', 'Đã bid']], in: [['songBidRefund', 'Hoàn bid']] },
  { key: 'skip', label: 'Góp chuyển bài', out: [['songSkipSpent', 'Đã góp']], in: [['songSkipRefund', 'Hoàn góp']] },
  { key: 'chohan', label: 'Cho-Han', out: [['chohanWagered', 'Cược Cho-Han']], in: [['chohanPayout', 'Thưởng Cho-Han'], ['chohanRefund', 'Hoàn cược']] },
  { key: 'thirteen', label: 'Tiến Lên', out: [['thirteenWagered', 'Cược Tiến Lên']], in: [['thirteenPayout', 'Thưởng Tiến Lên']] },
  { key: 'lottery', label: 'Lô đề', out: [['lotteryWagered', 'Cược Lô đề']], in: [['lotteryPayout', 'Trúng Lô đề'], ['lotteryRefund', 'Hoàn cược']] },
  { key: 'xiangqi', label: 'Cờ tướng', out: [['xiangqiWagered', 'Cược Cờ tướng']], in: [['xiangqiPayout', 'Thưởng Cờ tướng'], ['xiangqiRefund', 'Hoàn cược']] },
  { key: 'wordchain', label: 'Nối từ', out: [['wordChainSpent', 'Phí Nối từ']], in: [['wordChainPayout', 'Thưởng Nối từ'], ['wordChainRefund', 'Hoàn phí']] },
  { key: 'redlight', label: 'Đèn xanh đèn đỏ', in: [['redLightPayout', 'Thưởng Đèn xanh đèn đỏ']] },
  { key: 'core', label: 'Gói Core', out: [['corePurchased', 'Mua Core']], in: [['coreBonus', 'Thưởng Core']] },
]

const collect = (fields = [], totals) => {
  const parts = fields.map(([field, label]) => ({ label, value: Number(totals[field]) || 0 })).filter((part) => part.value > 0)
  return { parts, value: parts.reduce((sum, part) => sum + part.value, 0) }
}

/**
 * Trả { rows, quiet, max }: rows xếp theo tổng PC đi qua, quiet là tên các nguồn không có giao dịch,
 * max là cột dài nhất để mọi cột dùng chung một thang đo.
 */
export const buildCoinFlows = (totals = {}) => {
  const all = SOURCES.map((source) => ({
    key: source.key,
    label: source.label,
    out: collect(source.out, totals),
    in: collect(source.in, totals),
  }))

  // Phần server chưa tách riêng (Ma Sói, Cờ thú, Au đi sần, đổi tên…) vẫn phải hiện để tổng khớp sổ.
  const known = (side) => all.reduce((sum, row) => sum + row[side].value, 0)
  const restOut = Math.max(0, (Number(totals.spent) || 0) - known('out'))
  const restIn = Math.max(0, (Number(totals.received) || 0) - known('in'))
  const rows = all
    .filter((row) => row.in.value || row.out.value)
    .sort((a, b) => b.in.value + b.out.value - (a.in.value + a.out.value))
  if (restOut || restIn) {
    rows.push({
      key: 'other',
      label: 'Nguồn khác',
      out: { value: restOut, parts: restOut ? [{ label: 'Trò chơi khác, đổi tên', value: restOut }] : [] },
      in: { value: restIn, parts: restIn ? [{ label: 'Ma Sói, Cờ thú, Au đi sần…', value: restIn }] : [] },
    })
  }

  return {
    rows,
    quiet: all.filter((row) => !row.in.value && !row.out.value).map((row) => row.label),
    max: Math.max(1, ...rows.flatMap((row) => [row.in.value, row.out.value])),
    totalIn: rows.reduce((sum, row) => sum + row.in.value, 0),
    totalOut: rows.reduce((sum, row) => sum + row.out.value, 0),
  }
}
