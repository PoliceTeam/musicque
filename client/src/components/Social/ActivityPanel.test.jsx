import React from 'react'
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ActivityPanel from './ActivityPanel'
import { getRecentActivity } from '../../services/api'
import { renderWithProviders } from '../../test/testUtils'

vi.mock('../../services/api', () => ({
  getChristmasState: vi.fn(() => Promise.resolve({ data: {} })),
  getLookbackShares: vi.fn(() => Promise.resolve({ data: { shares: [] } })),
  getRecentActivity: vi.fn(() => Promise.resolve({ data: { events: [] } })),
}))

// ActivityPanel và LiveActivityFeed cùng nghe activity_event nên mỗi sự kiện phải giữ được nhiều handler.
const createSocket = () => {
  const handlers = {}
  return {
    on: (event, handler) => { (handlers[event] ||= new Set()).add(handler) },
    off: (event, handler) => handlers[event]?.delete(handler),
    fire: (event, payload) => act(() => { [...(handlers[event] || [])].forEach((handler) => handler(payload)) }),
  }
}

const songAdded = (id, songTitle) => ({ id, type: 'song_added', timestamp: '2026-12-25T07:00:00Z', displayName: 'An', songTitle })
let setVisible

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { setVisible = (isIntersecting) => act(() => callback([{ isIntersecting }])) }
    observe() {}
    disconnect() {}
  })
})
afterEach(() => vi.unstubAllGlobals())

it('mở trang là thấy ngay hoạt động gần đây, sự kiện trùng từ socket không hiện hai lần', async () => {
  getRecentActivity.mockResolvedValueOnce({ data: { events: [songAdded('e1', 'Bài cũ')] } })
  const socket = createSocket()
  renderWithProviders(<ActivityPanel />, { playlistValue: { currentSession: { _id: 's1' }, socket } })
  expect(await screen.findByText('Bài cũ')).toBeInTheDocument()
  socket.fire('activity_event', songAdded('e1', 'Bài cũ'))
  socket.fire('activity_event', songAdded('e2', 'Bài mới'))
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

it('chỉ báo có việc mới khi ngăn kéo đang đóng, mở ra xem thì tắt', async () => {
  const socket = createSocket()
  const onNews = vi.fn()
  renderWithProviders(<ActivityPanel onNews={onNews} />, { playlistValue: { currentSession: { _id: 's1' }, socket } })
  await screen.findByText('Chưa có gì mới')

  setVisible(true)
  socket.fire('activity_event', songAdded('e1', 'Đang xem'))
  expect(onNews).not.toHaveBeenCalledWith(true)

  setVisible(false)
  socket.fire('activity_event', { id: 'x', type: 'loại_lạ' })
  expect(onNews).not.toHaveBeenCalledWith(true)
  socket.fire('activity_event', songAdded('e2', 'Vắng mặt'))
  expect(onNews).toHaveBeenLastCalledWith(true)

  setVisible(true)
  expect(onNews).toHaveBeenLastCalledWith(false)
})
