import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import MusicPlayer from './MusicPlayer'

const apiMocks = vi.hoisted(() => ({
  advanceSong: vi.fn(),
  getCurrentSong: vi.fn(),
  generateTTS: vi.fn(),
  getStoredToken: vi.fn(() => 'token-admin'),
}))
const playerMocks = vi.hoisted(() => ({ props: null, seekTo: vi.fn() }))

vi.mock('../../services/api', () => apiMocks)

vi.mock('react-player', async () => {
  const ReactModule = await import('react')
  const MockPlayer = ReactModule.forwardRef((props, ref) => {
    ReactModule.useImperativeHandle(ref, () => ({
      getInternalPlayer: () => ({ playVideo: vi.fn() }),
      seekTo: playerMocks.seekTo,
    }))
    playerMocks.props = props

    return (
      <div>
        <button data-testid='mock-player-ended' onClick={props.onEnded}>ended</button>
        <button data-testid='mock-player-embed-error' onClick={() => props.onError(150)}>
          embed error
        </button>
      </div>
    )
  })

  return { default: MockPlayer }
})

const currentSong = {
  _id: 'song-1',
  title: 'Bài hiện tại',
  youtubeUrl: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
  message: '',
  addedBy: { username: 'tien' },
}

const nextSong = {
  _id: 'song-2',
  title: 'Bài tiếp theo',
  youtubeUrl: 'https://www.youtube.com/watch?v=bbbbbbbbbbb',
  message: '',
  addedBy: { username: 'linh' },
}

const renderPlayer = () =>
  render(
    <PlaylistContext.Provider
      value={{
        playlist: [nextSong],
        refreshPlaylist: vi.fn().mockResolvedValue(undefined),
        currentSession: { _id: 'session-1' },
        socket: null,
      }}
    >
      <MusicPlayer />
    </PlaylistContext.Provider>,
  )

describe('MusicPlayer auto-next', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.getCurrentSong.mockResolvedValue({
      data: { currentSong, updatedPlaylist: [nextSong] },
    })
    apiMocks.advanceSong.mockResolvedValue({
      data: { currentSong: nextSong, playlist: [] },
    })
  })

  it('chuyển bài qua callback onEnded chính thức của ReactPlayer', async () => {
    renderPlayer()
    await screen.findByText('Bài hiện tại')

    fireEvent.click(screen.getByTestId('mock-player-ended'))

    await waitFor(() => expect(apiMocks.advanceSong).toHaveBeenCalledWith('song-1'))
    expect(await screen.findByRole('heading', { name: 'Bài tiếp theo' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Tạm dừng/ })).toBeInTheDocument()
  })

  it('tự bỏ qua video cũ bị chủ sở hữu chặn embed', async () => {
    renderPlayer()
    await screen.findByText('Bài hiện tại')

    fireEvent.click(screen.getByTestId('mock-player-embed-error'))

    await waitFor(() => expect(apiMocks.advanceSong).toHaveBeenCalledWith('song-1'))
    expect(await screen.findByRole('heading', { name: 'Bài tiếp theo' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Tạm dừng/ })).toBeInTheDocument()
  })
})

const createSocket = () => {
  const handlers = {}
  return {
    on: vi.fn((event, handler) => { handlers[event] = handler }),
    off: vi.fn(),
    emit: vi.fn(),
    fire: (event, payload) => act(() => handlers[event](payload)),
    reports() {
      return this.emit.mock.calls.filter(([event]) => event === 'player:progress').map(([, data]) => data)
    },
  }
}

const Player = ({ session = { _id: 'session-1' }, socket = null, ...props }) => (
  <PlaylistContext.Provider value={{ playlist: [], refreshPlaylist: vi.fn(), currentSession: session, socket }}>
    <MusicPlayer {...props} />
  </PlaylistContext.Provider>
)

const press = (key, target = document.body) => fireEvent.keyDown(target, { key })

describe('MusicPlayer bàn phát', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    apiMocks.getCurrentSong.mockResolvedValue({ data: { currentSong } })
    apiMocks.advanceSong.mockResolvedValue({ data: { currentSong: nextSong, playlist: [] } })
  })

  it('phím tắt phát/dừng, tắt tiếng, chuyển bài; không ăn phím khi đang gõ hoặc mở hộp thoại', async () => {
    render(<><Player /><input aria-label='ô gõ' /><div data-testid='modal' /></>)
    await screen.findByRole('heading', { name: 'Bài hiện tại' })

    press(' ')
    expect(await screen.findByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
    press('m')
    expect(playerMocks.props.muted).toBe(true)

    press(' ', screen.getByLabelText('ô gõ'))
    press('n', screen.getByLabelText('ô gõ'))
    screen.getByTestId('modal').setAttribute('aria-modal', 'true')
    press('n')
    expect(playerMocks.props.playing).toBe(true)
    expect(apiMocks.advanceSong).not.toHaveBeenCalled()

    screen.getByTestId('modal').removeAttribute('aria-modal')
    press('n')
    await waitFor(() => expect(apiMocks.advanceSong).toHaveBeenCalledWith('song-1'))
  })

  it('báo tiến độ khi trạng thái đổi, khi tua và khi rời trang', async () => {
    const socket = createSocket()
    const onReport = vi.fn()
    const { unmount } = render(<Player socket={socket} onReport={onReport} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Phát' }))
    await screen.findByRole('button', { name: 'Tạm dừng' })

    act(() => {
      playerMocks.props.onDuration(200)
      playerMocks.props.onProgress({ playedSeconds: 12 })
    })
    const seek = screen.getByRole('slider', { name: 'Tua bài hát' })
    fireEvent.change(seek, { target: { value: '90' } })
    expect(playerMocks.seekTo).not.toHaveBeenCalled()
    fireEvent.keyUp(seek)
    expect(playerMocks.seekTo).toHaveBeenCalledWith(90, 'seconds')

    const last = { token: 'token-admin', songId: 'song-1', position: 90, duration: 200, playing: true, speaking: false }
    expect(socket.reports().at(-1)).toEqual(last)
    expect(onReport).toHaveBeenLastCalledWith(expect.objectContaining({ position: 90, playing: true }))

    unmount()
    expect(socket.reports().at(-1)).toEqual({ ...last, playing: false })
  })

  it('nhớ âm lượng trên máy và mở lại đúng mức cũ', async () => {
    const { unmount } = render(<Player />)
    fireEvent.change(await screen.findByRole('slider', { name: 'Âm lượng' }), { target: { value: '35' } })
    expect(playerMocks.props.volume).toBe(0.35)
    unmount()

    render(<Player />)
    await screen.findByRole('heading', { name: 'Bài hiện tại' })
    expect(playerMocks.props.volume).toBe(0.35)
  })

  it('đang đọc lời nhắn thì có nút bỏ qua, bấm là vào nhạc luôn', async () => {
    const audio = { play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), load: vi.fn() }
    vi.stubGlobal('Audio', vi.fn(() => audio))
    apiMocks.getCurrentSong.mockResolvedValue({ data: { currentSong: { ...currentSong, message: 'Chúc cả nhà vui' } } })
    apiMocks.generateTTS.mockResolvedValue({ data: { audioUrl: '/loi-nhan.wav' } })

    render(<Player />)
    await screen.findByText('Sẽ đọc lên loa trước khi phát')
    expect(screen.queryByRole('button', { name: 'Bỏ qua lời nhắn' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
    expect(await screen.findByText('Đang đọc lên loa')).toBeInTheDocument()
    expect(playerMocks.props.playing).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua lời nhắn' }))
    await waitFor(() => expect(playerMocks.props.playing).toBe(true))
    expect(audio.pause).toHaveBeenCalled()
    expect(screen.getByText('Đã đọc xong')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('đang đọc lời nhắn mà bấm bài tiếp theo thì ngắt giọng và phát thẳng bài mới', async () => {
    const audio = { play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), load: vi.fn() }
    vi.stubGlobal('Audio', vi.fn(() => audio))
    apiMocks.getCurrentSong.mockResolvedValue({ data: { currentSong: { ...currentSong, message: 'Dài lê thê' } } })
    apiMocks.generateTTS.mockResolvedValue({ data: { audioUrl: '/loi-nhan.wav' } })

    render(<Player />)
    await screen.findByText('Sẽ đọc lên loa trước khi phát')
    fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
    await screen.findByText('Đang đọc lên loa')
    fireEvent.click(screen.getByRole('button', { name: 'Bài tiếp theo' }))

    expect(await screen.findByRole('heading', { name: 'Bài tiếp theo' })).toBeInTheDocument()
    await waitFor(() => expect(playerMocks.props.playing).toBe(true))
    expect(audio.pause).toHaveBeenCalled()
    expect(apiMocks.advanceSong).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('đóng phiên thì dừng và bỏ bài cũ, mở phiên sau không phát lại', async () => {
    const { rerender } = render(<Player />)
    fireEvent.click(await screen.findByRole('button', { name: 'Phát' }))
    await screen.findByRole('button', { name: 'Tạm dừng' })

    rerender(<Player session={null} />)
    rerender(<Player session={{ _id: 'session-2' }} />)
    expect(screen.queryByRole('heading', { name: 'Bài hiện tại' })).not.toBeInTheDocument()
    expect(screen.getByText('Chưa có bài nào để phát')).toBeInTheDocument()
  })

  it('"Phát ngay" lúc bàn phát trống vẫn lên bài', async () => {
    const socket = createSocket()
    apiMocks.getCurrentSong.mockResolvedValue({ data: { currentSong: null } })
    render(<Player socket={socket} />)
    await screen.findByText('Chưa có bài nào để phát')

    socket.fire('song_playback_advanced', { previousSongId: null, currentSong: nextSong })
    expect(await screen.findByRole('heading', { name: 'Bài tiếp theo' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument()
  })

  it('thu gọn rồi mở lớn không gắn lại trình phát', async () => {
    const { rerender } = render(<Player />)
    const before = await screen.findByTestId('mock-player-ended')
    rerender(<Player mini />)
    expect(screen.getByTestId('mock-player-ended')).toBe(before)
  })
})
