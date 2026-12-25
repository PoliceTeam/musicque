import { describe, expect, it } from 'vitest'
import { buildCoinFlows } from './coinFlows'

describe('buildCoinFlows', () => {
  it('tách tiền ra/vào theo nguồn, gộp hoàn cược vào phía nhận, xếp nguồn lớn lên trước', () => {
    const flows = buildCoinFlows({ chohanWagered: 50, chohanPayout: 40, chohanRefund: 5, dailyGranted: 200 })
    expect(flows.rows.map((row) => [row.key, row.out.value, row.in.value])).toEqual([['daily', 0, 200], ['chohan', 50, 45]])
    expect(flows.max).toBe(200)
    expect(flows.quiet).toContain('Lô đề')
  })

  it('phần server chưa tách riêng dồn vào "Nguồn khác" để tổng khớp sổ', () => {
    const flows = buildCoinFlows({ received: 130, spent: 70, songBidSpent: 40, dailyGranted: 100 })
    expect(flows.rows.at(-1)).toMatchObject({ key: 'other', out: { value: 30 }, in: { value: 30 } })
    expect([flows.totalIn, flows.totalOut]).toEqual([130, 70])
  })

  it('không có giao dịch thì không có hàng nào', () => {
    expect(buildCoinFlows({}).rows).toEqual([])
  })
})
