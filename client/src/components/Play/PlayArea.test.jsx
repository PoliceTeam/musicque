import React from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PlayArea from './PlayArea'
import { RedLightContext } from '../../contexts/RedLightContext'
import { WordChainContext } from '../../contexts/WordChainContext'
import { getAuditionRooms, getJungleLobby, getWerewolfSummary } from '../../services/api'

vi.mock('../../services/api', () => ({ getAuditionRooms: vi.fn(), getJungleLobby: vi.fn(), getWerewolfSummary: vi.fn() }))

const ORDER = ['Vào chơi ICE City', 'Vào chơi Au đi sần', 'Vào chơi Ma Sói', 'Vào chơi Cờ thú', 'Mở game nối từ', 'Mở Đèn xanh Đèn đỏ']

const Path = () => <output data-testid='path'>{useLocation().pathname}</output>
const renderArea = (props, { redLight = null, wordChain = null } = {}) => render(
  <MemoryRouter>
    <RedLightContext.Provider value={redLight}>
      <WordChainContext.Provider value={wordChain}>
        <Routes><Route path='*' element={<><PlayArea {...props} /><Path /></>} /></Routes>
      </WordChainContext.Provider>
    </RedLightContext.Provider>
  </MemoryRouter>,
)

const tile = (label) => screen.getByLabelText(label)

beforeEach(() => {
  getAuditionRooms.mockResolvedValue({ data: [] })
  getJungleLobby.mockResolvedValue({ data: { waiting: [], playing: [] } })
  getWerewolfSummary.mockResolvedValue({ data: { status: 'lobby', players: 0, minPlayers: 5 } })
})

describe('PlayArea', () => {
  it('xếp thẻ theo thứ tự: ICE City, Au đi sần, Ma Sói, Cờ thú, Nối từ, Đèn xanh Đèn đỏ', async () => {
    const { container } = renderArea({})
    await screen.findByText('Làng trống · mở sảnh ngay')
    expect([...container.querySelectorAll('.play-tile')].map((node) => node.getAttribute('aria-label'))).toEqual(ORDER)
  })

  it.each([
    ['Vào chơi Au đi sần', '/audition'],
    ['Vào chơi Ma Sói', '/werewolf'],
    ['Vào chơi Cờ thú', '/jungle'],
  ])('%s chuyển tới %s', async (label, path) => {
    renderArea({})
    fireEvent.click(tile(label))
    expect(screen.getByTestId('path')).toHaveTextContent(path)
    await screen.findByText('Làng trống · mở sảnh ngay')
  })

  it('ICE City là link thẻ mới khi có href, là nút khi không có', async () => {
    const onPlay = vi.fn()
    const { unmount } = renderArea({ iceCity: { onPlay, href: '/farm' } })
    const link = screen.getByRole('link', { name: 'Vào chơi ICE City' })
    expect(link).toHaveAttribute('href', '/farm')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    unmount()

    renderArea({ iceCity: { onPlay } })
    fireEvent.click(screen.getByRole('button', { name: 'Vào chơi ICE City' }))
    expect(onPlay).toHaveBeenCalledTimes(1)
    await screen.findByText('Làng trống · mở sảnh ngay')
  })

  it('khoá Nối từ và nói rõ lý do khi chưa có phiên nhạc', async () => {
    const onClick = vi.fn()
    renderArea({ wordChain: { open: false, onClick } })
    const button = tile('Mở game nối từ')
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Mở khi có phiên nhạc')
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    await screen.findByText('Làng trống · mở sảnh ngay')
  })

  it('mở Nối từ khi có phiên và hiện cụm từ đang nối', async () => {
    const onClick = vi.fn()
    renderArea({ wordChain: { open: true, onClick } }, { wordChain: { round: { status: 'playing', currentPhrase: 'âm nhạc' } } })
    expect(tile('Mở game nối từ')).toHaveAccessibleDescription('Đang nối: âm nhạc')
    fireEvent.click(tile('Mở game nối từ'))
    expect(onClick).toHaveBeenCalledTimes(1)
    await screen.findByText('Làng trống · mở sảnh ngay')
  })

  it('chuyển nguyên sự kiện bấm cho Đèn xanh Đèn đỏ (trang chủ đọc phím Shift)', async () => {
    const onClick = vi.fn()
    renderArea({ redLight: { onClick } }, { redLight: { state: { active: true, status: 'lobby', lobbyCount: 2, config: { minPlayers: 4 } } } })
    expect(tile('Mở Đèn xanh Đèn đỏ')).toHaveAccessibleDescription('2 người chờ · thiếu 2')
    fireEvent.click(tile('Mở Đèn xanh Đèn đỏ'), { shiftKey: true })
    expect(onClick.mock.calls[0][0].shiftKey).toBe(true)
    await screen.findByText('Làng trống · mở sảnh ngay')
  })

  it('báo trạng thái trực tiếp của phòng chơi và gắn chấm nhấp nháy', async () => {
    getAuditionRooms.mockResolvedValue({ data: [{ status: 'waiting' }, { status: 'playing' }] })
    getJungleLobby.mockResolvedValue({ data: { waiting: [], playing: [{}] } })
    getWerewolfSummary.mockResolvedValue({ data: { status: 'playing', phase: 'night', day: 2 } })
    renderArea({})
    await screen.findByText('1 phòng đang chờ người')
    expect(tile('Vào chơi Au đi sần')).toHaveClass('is-waiting')
    expect(tile('Vào chơi Ma Sói')).toHaveAccessibleDescription('Đang chơi · Đêm 2')
    expect(tile('Vào chơi Ma Sói')).toHaveClass('is-live')
    expect(tile('Vào chơi Cờ thú')).toHaveAccessibleDescription('1 ván đang diễn ra')
    expect(tile('Vào chơi ICE City')).toHaveClass('is-idle')
  })
})
