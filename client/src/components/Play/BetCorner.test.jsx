import React from 'react'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BetCorner from './BetCorner'
import { ChohanContext } from '../../contexts/ChohanContext'
import { LotteryContext } from '../../contexts/LotteryContext'
import { getBilliardsSummary } from '../../services/api'
import { renderWithProviders } from '../../test/testUtils'

vi.mock('../../services/api', () => ({ getBilliardsSummary: vi.fn() }))
vi.mock('../Lottery/LotteryOverlay', () => ({ default: ({ open }) => (open ? <div data-testid='overlay'>lottery</div> : null) }))
vi.mock('../Chohan/ChohanOverlay', () => ({ default: ({ open }) => (open ? <div data-testid='overlay'>chohan</div> : null) }))
vi.mock('../Billiards/BilliardsOverlay', () => ({ default: ({ open }) => (open ? <div data-testid='overlay'>billiards</div> : null) }))

const NOW = new Date('2026-12-25T14:00:00+07:00').getTime()
const iso = (ms) => new Date(NOW + ms).toISOString()

const renderCorner = async ({ lottery = {}, chohan = {}, ...options } = {}) => {
  const view = renderWithProviders(
    <LotteryContext.Provider value={{ draw: null, results: [], todayBets: [], ...lottery }}>
      <ChohanContext.Provider value={{ active: false, round: null, history: [], ...chohan }}>
        <BetCorner />
      </ChohanContext.Provider>
    </LotteryContext.Provider>,
    options,
  )
  await act(async () => {})
  return view
}

const row = (name) => screen.getByRole('button', { name: new RegExp(name) })

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  getBilliardsSummary.mockReset().mockResolvedValue({ data: { game: { startsAt: iso(-1000), finished: false } } })
})
afterEach(() => vi.useRealTimers())

describe('BetCorner', () => {
  it('gom đúng ba hàng: Lê Đồ, Cho-Han, Bi-a', async () => {
    await renderCorner()
    const names = within(screen.getByRole('region', { name: 'Góc cược' })).getAllByRole('button').map((node) => node.querySelector('.bet-row__name').textContent)
    expect(names).toEqual(['Lê Đồ', 'Cho-Han', 'Bi-a'])
    expect(row('Lê Đồ')).toHaveTextContent('Đang đóng')
    expect(row('Cho-Han')).toHaveTextContent('Đang đóng')
    expect(row('Bi-a')).toHaveTextContent('Đang dọn bàn')
  })

  it('đếm ngược và làm nổi hàng đang nhận cược', async () => {
    await renderCorner({
      lottery: { draw: { bettingOpen: true, cutoffAt: iso(3 * 3600_000 + 32 * 60_000) } },
      chohan: { active: true, round: { status: 'betting', bettingEndsAt: iso(23_000) } },
    })
    expect(row('Lê Đồ')).toHaveTextContent('Còn 3h32')
    expect(row('Cho-Han')).toHaveTextContent('Cược 23s')
    expect(row('Lê Đồ')).toHaveClass('is-hot')
    expect(row('Cho-Han')).toHaveClass('is-hot')
    expect(row('Bi-a')).not.toHaveClass('is-hot')

    act(() => vi.advanceTimersByTime(3000))
    expect(row('Cho-Han')).toHaveTextContent('Cược 20s')
  })

  it('hiện kết quả gần nhất ở dòng phụ', async () => {
    await renderCorner({
      lottery: { draw: { status: 'settled' }, results: [{ dateKey: '2026-12-24', special2: '07', prize7: ['12'] }] },
      chohan: { history: [{ roundNumber: 2, die1: 1, die2: 2, result: 'han' }, { roundNumber: 1, die1: 1, die2: 1, result: 'cho' }] },
    })
    expect(row('Lê Đồ')).toHaveTextContent('Đã trả thưởng')
    expect(row('Lê Đồ')).toHaveTextContent('KQ 24/12: 07')
    expect(row('Cho-Han').querySelector('.bet-streak')).toHaveTextContent('LC')
  })

  it.each([['Lê Đồ', 'lottery'], ['Cho-Han', 'chohan'], ['Bi-a', 'billiards']])('bấm %s mở đúng lớp phủ, nằm ngoài sidebar', async (name, overlay) => {
    const { container } = await renderCorner()
    fireEvent.click(row(name))
    expect(screen.getByTestId('overlay')).toHaveTextContent(overlay)
    expect(container).not.toContainElement(screen.getByTestId('overlay'))
  })

  it('hỏi lại ván bi-a mỗi 15 giây và cập nhật số dư khi kèo của mình được chốt', async () => {
    const socket = { on: vi.fn(), off: vi.fn() }
    const refreshBalance = vi.fn()
    await renderCorner({ playlistValue: { socket }, authValue: { user: { _id: 'u1' }, refreshBalance } })
    expect(getBilliardsSummary).toHaveBeenCalledTimes(1)
    await act(async () => { vi.advanceTimersByTime(15_000) })
    expect(getBilliardsSummary).toHaveBeenCalledTimes(2)

    const settled = socket.on.mock.calls.find(([event]) => event === 'billiards_settled')[1]
    settled({ userIds: ['someone-else'] })
    expect(refreshBalance).not.toHaveBeenCalled()
    settled({ userIds: ['u1'] })
    expect(refreshBalance).toHaveBeenCalledTimes(1)
  })
})
