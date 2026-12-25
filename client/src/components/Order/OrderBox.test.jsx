import React from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OrderBox from './OrderBox'
import { renderWithProviders } from '../../test/testUtils'
import { getSongLibrary, previewSong, searchYouTube } from '../../services/api'

vi.mock('../../services/api', () => ({ getSongLibrary: vi.fn(), previewSong: vi.fn(), searchYouTube: vi.fn() }))

const LINK = 'https://youtu.be/dQw4w9WgXcQ'
const song = { youtubeId: 'ekr2nIex040', title: 'APT.', channel: 'ROSÉ', duration: 170, playCount: 3 }
const loggedIn = { user: { _id: 'u1' }, isAuthenticated: true, requireAuth: () => true }
const session = { currentSession: { _id: 's1' }, playlist: [], currentSong: null }
const box = () => screen.getByRole('combobox')

beforeEach(() => {
  getSongLibrary.mockReset().mockResolvedValue({ data: { items: [song] } })
  previewSong.mockReset().mockResolvedValue({ data: { youtubeId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', channel: 'Rick Astley', duration: 213, embeddable: true } })
  searchYouTube.mockReset().mockResolvedValue({ data: { items: [{ youtubeId: 'abcdefghijk', title: 'Kết quả YouTube', channel: 'Kênh', duration: 100 }] } })
})

describe('OrderBox', () => {
  it('dán link → xem trước → gửi kèm lời nhắn → báo bài vừa thêm', async () => {
    const user = userEvent.setup()
    const addSong = vi.fn().mockResolvedValue(true)
    const onAdded = vi.fn()
    renderWithProviders(<OrderBox onAdded={onAdded} />, { authValue: loggedIn, playlistValue: { ...session, addSong } })

    fireEvent.change(box(), { target: { value: LINK } })
    expect(await screen.findByText('Never Gonna Give You Up')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Lời nhắn đọc lên loa/), 'Tặng cả nhà{Enter}')

    await waitFor(() => expect(onAdded).toHaveBeenCalledWith('dQw4w9WgXcQ'))
    expect(addSong).toHaveBeenCalledWith('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'Tặng cả nhà')
    expect(box()).toHaveValue('')
  })

  it('dán link ở chỗ bất kỳ trên trang cũng mở bước gửi', async () => {
    renderWithProviders(<OrderBox />, { authValue: loggedIn, playlistValue: session })
    fireEvent.paste(document.body, { clipboardData: { getData: () => LINK } })
    expect(await screen.findByText('Never Gonna Give You Up')).toBeInTheDocument()
  })

  it('gõ chữ chỉ lọc thư viện; Enter mới gọi YouTube; chọn bằng bàn phím', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OrderBox />, { authValue: loggedIn, playlistValue: session })
    await user.type(box(), 'apt')
    expect(await screen.findByRole('option', { name: /APT\./ })).toBeInTheDocument()
    expect(searchYouTube).not.toHaveBeenCalled()

    await user.keyboard('{Enter}')
    expect(await screen.findByText('Kết quả YouTube')).toBeInTheDocument()
    expect(searchYouTube).toHaveBeenCalledTimes(1)

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(await screen.findByLabelText(/Lời nhắn đọc lên loa/)).toBeInTheDocument()
    expect(screen.getByText('Kết quả YouTube')).toBeInTheDocument()
  })

  it('hết lượt tìm YouTube thì hiện câu báo của server', async () => {
    const user = userEvent.setup()
    searchYouTube.mockRejectedValue({ response: { status: 429, data: { message: 'Hôm nay đã hết lượt tìm' } } })
    renderWithProviders(<OrderBox />, { authValue: loggedIn, playlistValue: session })
    await user.type(box(), 'lạc trôi{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Hôm nay đã hết lượt tìm')
  })

  it('chưa có phiên thì không gửi được và nói lý do; bài đã ở hàng chờ cũng vậy', async () => {
    const first = renderWithProviders(<OrderBox />, { authValue: loggedIn, playlistValue: { ...session, currentSession: null } })
    fireEvent.change(box(), { target: { value: LINK } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa có phiên nhạc')
    expect(screen.getByRole('button', { name: 'Thêm vào hàng chờ' })).toBeDisabled()
    first.unmount()

    renderWithProviders(<OrderBox />, { authValue: loggedIn, playlistValue: { ...session, playlist: [{ _id: 'x', youtubeId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up' }] } })
    fireEvent.change(box(), { target: { value: LINK } })
    expect(await screen.findByRole('alert')).toHaveTextContent('đang ở hàng chờ rồi')
  })

  it('khách bấm gửi thì được mời đăng nhập, không mất bài đang soạn', async () => {
    const user = userEvent.setup()
    const requireAuth = vi.fn(() => false)
    const addSong = vi.fn()
    renderWithProviders(<OrderBox />, { authValue: { requireAuth }, playlistValue: { ...session, addSong } })
    fireEvent.change(box(), { target: { value: LINK } })
    await user.click(await screen.findByRole('button', { name: 'Đăng nhập để gửi' }))
    expect(requireAuth).toHaveBeenCalled()
    expect(addSong).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Lời nhắn đọc lên loa/)).toBeInTheDocument()
  })

  it('phím / đưa con trỏ vào ô order, trừ khi đang gõ ở ô khác', async () => {
    const user = userEvent.setup()
    renderWithProviders(<><OrderBox /><input aria-label='chat' /></>, { authValue: loggedIn, playlistValue: session })
    await user.click(screen.getByLabelText('chat'))
    await user.keyboard('/')
    expect(screen.getByLabelText('chat')).toHaveValue('/')
    screen.getByLabelText('chat').blur()
    await user.keyboard('/')
    await waitFor(() => expect(box()).toHaveFocus())
  })
})
