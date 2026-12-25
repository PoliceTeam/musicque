import React from 'react'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import ChatBox from './ChatBox'
import { renderWithProviders } from '../../test/testUtils'
import { uploadChatImage } from '../../services/api'

vi.mock('../../services/api', () => ({
  getChatMessages: vi.fn(() => Promise.resolve({ data: { messages: [] } })),
  getStoredToken: vi.fn(() => 'token-demo'),
  uploadChatImage: vi.fn(() => Promise.resolve({ data: { url: '/api/chat/images/shot.png' } })),
}))

const SESSION_ID = '507f1f77bcf86cd799439011'
const USER_ID = '507f191e810c19729de860ea'
const TINY_PNG = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137,
  0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 207, 192, 80, 15, 0, 4, 133, 1, 128, 4, 41, 140, 33, 0, 0, 0, 0, 73,
  69, 78, 68, 174, 66, 96, 130,
])

const createSocket = () => {
  const handlers = {}
  const emits = []

  return {
    handlers,
    emits,
    emit: vi.fn((event, payload) => {
      emits.push({ event, payload })
    }),
    on: vi.fn((event, handler) => {
      handlers[event] = handler
    }),
    off: vi.fn((event, handler) => {
      if (handlers[event] === handler) delete handlers[event]
    }),
  }
}

const renderSessionChat = (socket) =>
  renderWithProviders(<ChatBox />, {
    playlistValue: {
      currentSession: { _id: SESSION_ID, isActive: true },
      socket,
    },
    authValue: {
      isAuthenticated: true,
      user: {
        _id: USER_ID,
        username: 'tien',
        displayName: 'Tiến',
        core: {
          active: true,
          expiresAt: '2999-09-21T00:00:00Z',
          style: 'polite-blue',
          intensity: 'vivid',
          motionEnabled: true,
        },
      },
    },
  })

describe('ChatBox phòng chat phiên', () => {
  beforeEach(() => {
    vi.mocked(uploadChatImage).mockClear()
  })

  it('gửi một tin nhắn có clientMessageId và không hiện trùng khi server broadcast lại', async () => {
    const socket = createSocket()
    renderSessionChat(socket)

    expect(await screen.findByText('Phòng còn im ắng')).toBeInTheDocument()

    const input = screen.getByPlaceholderText('Nhắn tin…')
    fireEvent.change(input, { target: { value: 'Xin chào phòng phiên' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false })

    const sentMessages = socket.emits.filter((item) => item.event === 'chat:message')
    expect(sentMessages).toHaveLength(1)
    expect(sentMessages[0].payload).toMatchObject({
      sessionId: SESSION_ID,
      content: 'Xin chào phòng phiên',
      token: 'token-demo',
    })
    expect(sentMessages[0].payload.clientMessageId).toEqual(expect.any(String))

    const serverMessage = {
      _id: '65f1f77bcf86cd7994390ff',
      sessionId: SESSION_ID,
      content: 'Xin chào phòng phiên',
      clientMessageId: sentMessages[0].payload.clientMessageId,
      createdAt: new Date('2026-08-17T09:00:00Z').toISOString(),
      user: {
        _id: USER_ID,
        username: 'tien',
        displayName: 'Tiến',
        core: {
          active: true,
          expiresAt: '2999-09-21T00:00:00Z',
          style: 'polite-blue',
          intensity: 'vivid',
          motionEnabled: true,
        },
      },
      username: 'tien',
      displayName: 'Tiến',
      role: 'user',
    }

    act(() => {
      socket.handlers['chat:message'](serverMessage)
      socket.handlers['chat:message']({ ...serverMessage })
    })

    await waitFor(() => {
      expect(screen.getAllByText('Xin chào phòng phiên')).toHaveLength(1)
    })
    // Tin của mình nằm bên phải, không lặp lại tên mình.
    expect(screen.getByText('Xin chào phòng phiên').closest('article')).toHaveClass('is-mine')
    expect(screen.queryByText('Tiến')).toBeNull()

    act(() => {
      socket.handlers['chat:message']({
        ...serverMessage,
        _id: '65f1f77bcf86cd7994390aa',
        content: 'Chào bạn',
        clientMessageId: 'khac',
        user: { ...serverMessage.user, _id: 'nguoi-khac', displayName: 'Hải Yến' },
        displayName: 'Hải Yến',
      })
    })
    expect(screen.getByText('CORE')).toBeInTheDocument()
    expect(screen.getByText('Hải Yến').closest('.core-identity')).toHaveClass('core-identity--polite-blue')
  })

  it('gộp tin liên tiếp cùng người trong vài phút, tách cụm khi cách xa hoặc đổi người', async () => {
    const socket = createSocket()
    renderSessionChat(socket)
    await screen.findByText('Phòng còn im ắng')

    const send = (id, userId, minute) => socket.handlers['chat:message']({
      _id: id, sessionId: SESSION_ID, content: id, createdAt: `2026-08-17T09:${minute}:00Z`,
      user: { _id: userId, displayName: userId }, displayName: userId,
    })
    act(() => {
      send('a1', 'An Phạm', '00')
      send('a2', 'An Phạm', '02')
      send('b1', 'Bình Lê', '03')
      send('a3', 'An Phạm', '04')
      send('a4', 'An Phạm', '20')
    })

    expect(screen.getAllByText('An Phạm')).toHaveLength(3)
    expect(screen.getAllByText('Bình Lê')).toHaveLength(1)
    expect(screen.getByText('a2').closest('article')).not.toHaveClass('is-first')
  })

  it('đang đọc tin cũ thì không giật xuống cuối mà báo số tin mới; bấm vào mới cuộn', async () => {
    const socket = createSocket()
    const { container } = renderSessionChat(socket)
    await screen.findByText('Phòng còn im ắng')
    const scroller = container.querySelector('.chat__scroll')
    scroller.scrollTo = vi.fn()
    Object.defineProperties(scroller, {
      scrollHeight: { value: 1000, configurable: true },
      clientHeight: { value: 300, configurable: true },
    })
    const receive = (id) => act(() => socket.handlers['chat:message']({
      _id: id, sessionId: SESSION_ID, content: id, createdAt: '2026-08-17T09:00:00Z', user: { _id: 'An', displayName: 'An' }, displayName: 'An',
    }))

    receive('tin 1')
    expect(scroller.scrollTo).toHaveBeenCalledTimes(1)

    scroller.scrollTop = 100
    fireEvent.scroll(scroller)
    receive('tin 2')
    expect(scroller.scrollTo).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: '1 tin mới' }))
    expect(scroller.scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: 'smooth' })
    expect(screen.queryByRole('button', { name: '1 tin mới' })).toBeNull()
  })

  it('khách thấy lời mời đăng nhập thay cho ô nhập; chưa có phiên thì không có ô nhập', async () => {
    const openAuthModal = vi.fn()
    const guest = renderWithProviders(<ChatBox />, {
      playlistValue: { currentSession: { _id: SESSION_ID }, socket: createSocket() },
      authValue: { openAuthModal },
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Đăng nhập để trò chuyện' }))
    expect(openAuthModal).toHaveBeenCalledWith('login', expect.any(String))
    guest.unmount()

    renderWithProviders(<ChatBox />, { authValue: { isAuthenticated: true } })
    expect(screen.getByText('Chưa có phiên phát nhạc')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('chèn emoji vào ô nhập khi chọn từ bảng emoji', async () => {
    const socket = createSocket()
    renderSessionChat(socket)

    const input = await screen.findByPlaceholderText('Nhắn tin…')
    fireEvent.change(input, { target: { value: 'hi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Chọn emoji' }))
    fireEvent.click(await screen.findByRole('button', { name: '🔥' }))

    expect(input.value).toMatch(/🔥/)
  })

  it('dán ảnh rồi gửi kèm imageUrl sau khi upload', async () => {
    const socket = createSocket()
    renderSessionChat(socket)

    const input = await screen.findByPlaceholderText('Nhắn tin…')
    const file = new File([TINY_PNG], 'shot.png', { type: 'image/png' })

    fireEvent.paste(input, {
      clipboardData: {
        items: [{ type: 'image/png', getAsFile: () => file }],
      },
    })

    expect(await screen.findByAltText('shot.png')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }))

    await waitFor(() => {
      expect(uploadChatImage).toHaveBeenCalledTimes(1)
    })

    await waitFor(() => {
      const sentMessages = socket.emits.filter((item) => item.event === 'chat:message')
      expect(sentMessages).toHaveLength(1)
      expect(sentMessages[0].payload).toMatchObject({
        sessionId: SESSION_ID,
        content: '',
        imageUrl: '/api/chat/images/shot.png',
        token: 'token-demo',
      })
    })
  })
})
