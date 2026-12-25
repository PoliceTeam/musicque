import React from 'react'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminQueue from './AdminQueue'
import SessionManager from './SessionManager'
import { playSongNow, removeSongFromPlaylist } from '../../services/api'
import { renderWithProviders } from '../../test/testUtils'

vi.mock('../../services/api', () => ({ playSongNow: vi.fn(), removeSongFromPlaylist: vi.fn() }))

const NOW = new Date(2026, 11, 25, 14, 0).getTime()
const playlist = [
  { _id: 'a', title: 'Bài A', youtubeId: 'aaaaaaaaaaa', duration: 180, voteScore: 2, bidScore: 15, coreBoost: 3, rankScore: 17, addedBy: { displayName: 'Linh' } },
  { _id: 'b', title: 'Bài B', youtubeId: 'bbbbbbbbbbb', duration: 240, voteScore: 1, rankScore: 1, addedBy: { displayName: 'Quân' } },
]
const playlistValue = { playlist, currentSession: { _id: 's', startTime: new Date(NOW - 90 * 60000).toISOString() }, currentSong: { _id: 'x', title: 'Bài đang chạy' } }

describe('AdminQueue', () => {
  beforeEach(() => vi.clearAllMocks())

  it('hiện giờ phát dự kiến tính từ phần còn lại của bài đang phát', () => {
    renderWithProviders(<AdminQueue now={NOW} currentRemaining={120} />, { playlistValue })
    const [first, second] = screen.getAllByRole('listitem')
    expect(within(first).getByText('14:02')).toBeInTheDocument()
    expect(within(second).getByText('14:05')).toBeInTheDocument()
  })

  it('xoá bài có bid thì cảnh báo mất PC, chỉ xoá sau khi xác nhận', async () => {
    removeSongFromPlaylist.mockResolvedValue({ data: {} })
    renderWithProviders(<AdminQueue now={NOW} />, { playlistValue })

    fireEvent.click(screen.getByRole('button', { name: 'Xoá Bài A' }))
    // 15 điểm bid gồm 3 điểm Core tặng, chỉ 12 là PC thật
    expect(await screen.findByText(/12 PC đã bid sẽ mất, không hoàn/)).toBeInTheDocument()
    expect(removeSongFromPlaylist).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Xoá bài' }))
    await waitFor(() => expect(removeSongFromPlaylist).toHaveBeenCalledWith('a'))
  })

  it('phát ngay nói rõ bài nào sẽ bị bỏ', async () => {
    playSongNow.mockResolvedValue({ data: {} })
    renderWithProviders(<AdminQueue now={NOW} />, { playlistValue })

    fireEvent.click(screen.getByRole('button', { name: 'Phát ngay Bài B' }))
    expect(await screen.findByText(/“Bài đang chạy” sẽ dừng giữa chừng/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Phát ngay' }))
    await waitFor(() => expect(playSongNow).toHaveBeenCalledWith('b'))
  })
})

describe('SessionManager', () => {
  it('kết thúc phiên phải xác nhận và nói còn bao nhiêu bài chưa phát', async () => {
    const endSession = vi.fn().mockResolvedValue(true)
    renderWithProviders(<SessionManager now={NOW} queueCount={2} />, { playlistValue: { ...playlistValue, endSession } })
    expect(screen.getByText('1 giờ 30 phút')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Kết thúc phiên' }))
    expect(await screen.findByText(/2 bài chưa phát sẽ không được phát nữa/)).toBeInTheDocument()
    expect(endSession).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Kết thúc phiên' }).at(-1))
    await waitFor(() => expect(endSession).toHaveBeenCalled())
  })
})
