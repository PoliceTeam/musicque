import React from 'react'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Stage from './Stage'
import { renderWithProviders } from '../../test/testUtils'

const song = { _id: 'song-1', title: 'ROSÉ & Bruno Mars - APT. (Official Music Video)', youtubeId: 'ekr2nIex040', message: 'Tặng cả nhà', addedBy: { username: 'alice', displayName: 'Alice' } }
const session = { currentSession: { _id: 's1' } }
const fakeSocket = () => {
  const handlers = {}
  return { on: (name, fn) => { handlers[name] = fn }, off: vi.fn(), emit: vi.fn(), fire: (name, data) => act(() => handlers[name](data)) }
}
const render = (options, props) => renderWithProviders(<MemoryRouter><Stage {...props} /></MemoryRouter>, options)

describe('Stage', () => {
  it('chưa có phiên: thành viên chờ admin, admin có lối sang bảng điều khiển', () => {
    const member = render({})
    expect(screen.getByText('Chưa có phiên nhạc')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    member.unmount()
    render({ authValue: { isAdmin: true } })
    expect(screen.getByRole('button', { name: 'Tới bảng điều khiển' })).toBeInTheDocument()
  })

  it('có phiên nhưng chưa có bài: mời order', async () => {
    const onOrder = vi.fn()
    render({ playlistValue: session }, { onOrder })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Order bài đầu tiên' }))
    expect(onOrder).toHaveBeenCalled()
  })

  it('đang phát: tên gọn, người gửi, lời nhắn và tiến độ thật từ máy phát', () => {
    const socket = fakeSocket()
    render({ playlistValue: { ...session, currentSong: song, socket } })
    expect(screen.getByRole('heading', { name: 'ROSÉ & Bruno Mars - APT.' })).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Tặng cả nhà')).toBeInTheDocument()
    expect(socket.emit).toHaveBeenCalledWith('player:sync')

    socket.fire('player_progress', { songId: 'song-1', position: 65, duration: 170, playing: true })
    expect(screen.getByText('1:05')).toBeInTheDocument()
    expect(screen.getByText('2:50')).toBeInTheDocument()

    socket.fire('player_progress', { songId: 'song-1', position: 0, duration: 170, playing: false, speaking: true })
    expect(screen.getByText('Đang đọc lời nhắn')).toBeInTheDocument()
  })
})
