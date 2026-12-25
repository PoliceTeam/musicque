import React from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OrderBox from './OrderBox'
import { IceCityIntroContext } from '../IceCity/intro-context'
import { renderWithProviders } from '../../test/testUtils'
import { getSongLibrary, searchYouTube } from '../../services/api'
import { guideFor, ORDER_TOUR_KEY } from '../../utils/orderTour'

vi.mock('../../services/api', () => ({ getSongLibrary: vi.fn(), previewSong: vi.fn(), searchYouTube: vi.fn() }))

const options = (playlistValue = {}) => ({
  authValue: { user: { _id: 'u1' }, isAuthenticated: true, requireAuth: () => true },
  playlistValue: { currentSession: { _id: 's1' }, playlist: [], currentSong: null, ...playlistValue },
})
const intro = () => screen.findByRole('dialog', { name: 'Order nhạc ở ngay ô này' }, { timeout: 2500 })
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => {
  localStorage.clear()
  getSongLibrary.mockReset().mockResolvedValue({ data: { items: [] } })
  searchYouTube.mockReset().mockResolvedValue({ data: { items: [{ youtubeId: 'abcdefghijk', title: 'Lạc trôi', channel: 'Kênh', duration: 100 }] } })
})

describe('Hướng dẫn order', () => {
  it('dẫn từ màn giới thiệu tới khi thêm được bài đầu tiên rồi thôi hẳn', async () => {
    const user = userEvent.setup()
    const addSong = vi.fn().mockResolvedValue(true)
    const first = renderWithProviders(<OrderBox tour />, options({ addSong }))
    await intro()
    expect(screen.getByRole('button', { name: 'Thử ngay' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Thử ngay' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
    expect(screen.getByText('Gõ tên bài hoặc ca sĩ. Dán link YouTube cũng được.')).toBeInTheDocument()

    await user.keyboard('lạc trôi')
    expect(await screen.findByText('Nhấn Enter để tìm trên YouTube.')).toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Bấm vào bài bạn muốn nghe.')).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /Lạc trôi/ }))
    expect(screen.getByText('Viết lời nhắn nếu thích, rồi thêm bài vào hàng chờ.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm vào hàng chờ' }))
    await waitFor(() => expect(localStorage.getItem(ORDER_TOUR_KEY)).toBe('done'))

    first.unmount()
    renderWithProviders(<OrderBox tour />, options())
    await wait(1100)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox'))
    expect(screen.queryByLabelText('Ba bước order')).not.toBeInTheDocument()
  })

  it('để sau thì không chiếu lại, nhưng mở ô order vẫn có chỉ dẫn; ẩn được và xem lại được', async () => {
    const user = userEvent.setup()
    getSongLibrary.mockResolvedValue({ data: { items: [{ youtubeId: 'ekr2nIex040', title: 'APT.', playCount: 3 }] } })
    renderWithProviders(<OrderBox tour />, options())
    await intro()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem(ORDER_TOUR_KEY)).toBe('guide')

    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('button', { name: 'Ẩn hướng dẫn' }))
    expect(screen.queryByLabelText('Ba bước order')).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Xem hướng dẫn' }))
    expect(screen.getByLabelText('Ba bước order')).toBeInTheDocument()
  })

  it('bấm vào chỗ ô order đang sáng là vào thẳng ô nhập', async () => {
    renderWithProviders(<OrderBox tour />, options())
    await intro()
    fireEvent.click(screen.getByTestId('order-intro-hole'))
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
  })

  it('không chen ngang khi intro ICE City còn chờ hoặc đang mở', async () => {
    renderWithProviders(<IceCityIntroContext.Provider value={{ pending: true }}><OrderBox tour /></IceCityIntroContext.Provider>, options())
    await wait(1100)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('không bật ở nơi không yêu cầu', async () => {
    renderWithProviders(<OrderBox />, options())
    await wait(1100)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('guideFor', () => {
  const base = { song: null, blocked: false, hasSession: true, query: 'apt', localCount: 0, youtube: null }
  it.each([
    [{ query: '' }, 1, /Gõ tên bài/],
    [{ query: 'a' }, 1, /Gõ thêm/],
    [{ localCount: 2 }, 2, /Chưa thấy thì nhấn Enter/],
    [{ youtube: { loading: true, items: [] } }, 2, /Kết quả/],
    [{ youtube: { error: 'hết lượt', items: [] } }, 1, /dán link/],
    [{ youtube: { items: [] } }, 1, /tên khác/],
    [{ song: {}, hasSession: false }, 3, /Khi có phiên nhạc/],
    [{ song: {}, blocked: true }, 3, /chưa gửi được/],
  ])('%o → bước %i', (state, step, text) => {
    const guide = guideFor({ ...base, ...state })
    expect(guide.step).toBe(step)
    expect(guide.text).toMatch(text)
  })
})
