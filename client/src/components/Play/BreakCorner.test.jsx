import React from 'react'
import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import BreakCorner from './BreakCorner'

const renderCorner = (props) => render(<MemoryRouter><BreakCorner {...props} /></MemoryRouter>)

it('dẫn tới Sảnh thiền', () => {
  renderCorner()
  expect(screen.getByRole('link', { name: 'Vào sảnh thiền' })).toHaveAttribute('href', '/hall')
})

it('mở đúng game NES', () => {
  const onPlayNes = vi.fn()
  renderCorner({ onPlayNes })
  fireEvent.click(screen.getByRole('button', { name: 'Chơi Contra' }))
  fireEvent.click(screen.getByRole('button', { name: 'Chơi Super Mario' }))
  expect(onPlayNes.mock.calls).toEqual([['/nes/contra.nes', 'Contra'], ['/nes/super_mario.nes', 'Super Mario']])
})

it('công tắc tuyết báo trạng thái và gọi onToggleSnow', () => {
  const onToggleSnow = vi.fn()
  renderCorner({ snowOn: true, onToggleSnow })
  const toggle = screen.getByRole('button', { name: 'Bật/tắt hiệu ứng tuyết' })
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(toggle)
  expect(onToggleSnow).toHaveBeenCalledTimes(1)
})
