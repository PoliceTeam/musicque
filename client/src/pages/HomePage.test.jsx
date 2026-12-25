import React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import HomePage from './HomePage'
import { renderWithProviders } from '../test/testUtils'

// HomePage chỉ ghép các mảng lại; mỗi mảng có test riêng nên ở đây thay bằng vỏ lộ ra props cần kiểm tra.
vi.mock('../services/api', () => ({ warmupTTS: vi.fn(() => Promise.resolve()), fetchSsoStatus: vi.fn(() => Promise.resolve({ data: { enabled: true, handoffTargets: ['musicque-farm'] } })), handoff: vi.fn() }))
vi.mock('../components/Order/OrderBox', async () => {
  const { forwardRef } = await vi.importActual('react')
  return { default: forwardRef(() => <div data-block='order' />) }
})
vi.mock('../components/Stage/Stage', async () => {
  const { forwardRef } = await vi.importActual('react')
  return { default: forwardRef((props, ref) => <div data-block='stage' ref={ref} />) }
})
vi.mock('../components/Home/EventsRow', () => ({ default: () => <div data-block='events' /> }))
vi.mock('../components/Playlist/PlaylistView', () => ({ default: () => <div data-block='queue' /> }))
vi.mock('../components/Play/PlayArea', () => ({
  default: ({ iceCity, wordChain, redLight }) => (
    <div data-block='play'>
      <a href={iceCity.href || '#'}>ICE City</a>
      <span>{wordChain.open ? 'nối từ mở' : 'nối từ khoá'}</span>
      <button type='button' onClick={wordChain.onClick}>Nối từ</button>
      <button type='button' onClick={redLight.onClick}>Đèn đỏ</button>
    </div>
  ),
}))
vi.mock('../components/Play/BetCorner', () => ({ default: () => <div data-block='bets' /> }))
vi.mock('../components/Play/BreakCorner', () => ({
  default: ({ snowOn, onToggleSnow }) => <button type='button' data-block='break' aria-pressed={snowOn} onClick={onToggleSnow}>Tuyết</button>,
}))
vi.mock('../components/Social/ChatCard', () => ({ default: () => <div data-block='chat' /> }))
vi.mock('../components/Social/ActivityPanel', () => ({ default: () => <div data-block='activity' /> }))
vi.mock('../components/Chibi/ChibiOverlay', () => ({ default: () => null }))
vi.mock('../components/Home/NowPlayingBar', () => ({ default: () => null }))
vi.mock('../components/Weather/WeatherHeader', () => ({ default: () => null }))
vi.mock('../components/Auth/UserMenu', () => ({ default: () => null }))
vi.mock('../components/Season/SnowFall', () => ({ default: () => <div data-testid='snow' /> }))
vi.mock('../components/WordChain/WordChainOverlay', () => ({ default: ({ open }) => (open ? <div>Đang chơi nối từ</div> : null) }))
vi.mock('../components/RedLight/RedLightOverlay', () => ({ default: ({ open }) => (open ? <div>Đang chơi đèn đỏ</div> : null) }))

const renderHome = (options) => renderWithProviders(<MemoryRouter><HomePage /></MemoryRouter>, options)

it('xếp order nhạc lên trước, trò chơi sau; góc cược, giải lao và trò chuyện ở sidebar, hoạt động ở cột phải', () => {
  const { container } = renderHome()
  const blocks = (selector) => [...container.querySelectorAll(`${selector} [data-block]`)].map((node) => node.dataset.block)
  expect(blocks('.mq-topbar')).toEqual(['order'])
  expect(blocks('.mq-main')).toEqual(['stage', 'events', 'queue', 'play'])
  expect(blocks('.mq-side')).toEqual(['bets', 'break', 'chat'])
  expect(blocks('.mq-panel')).toEqual(['activity'])
})

it('khách mở ICE City bằng link /farm, người đã đăng nhập đi qua SSO', () => {
  const guest = renderHome()
  expect(screen.getByRole('link', { name: 'ICE City' })).toHaveAttribute('href', '/farm')
  guest.unmount()
  renderHome({ authValue: { user: { _id: 'u1' }, isAuthenticated: true } })
  expect(screen.getByRole('link', { name: 'ICE City' })).toHaveAttribute('href', '#')
})

it('mở được nối từ (cần phiên) và đèn xanh đèn đỏ', async () => {
  const user = userEvent.setup()
  renderHome({ playlistValue: { currentSession: { _id: 's1' } } })
  expect(screen.getByText('nối từ mở')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Nối từ' }))
  expect(screen.getByText('Đang chơi nối từ')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Đèn đỏ' }))
  expect(screen.getByText('Đang chơi đèn đỏ')).toBeInTheDocument()
})

it('mùa Giáng sinh tuyết bật sẵn, tắt được từ sidebar', async () => {
  const user = userEvent.setup()
  renderHome({ themeValue: { isDark: false, toggleTheme: () => {}, season: 'christmas' } })
  expect(screen.getByTestId('snow')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Tuyết' }))
  expect(screen.queryByTestId('snow')).not.toBeInTheDocument()
})
