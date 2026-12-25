import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { renderWithProviders } from '../../test/testUtils'
import AppShell from './AppShell'

vi.mock('../Weather/WeatherHeader', () => ({ default: () => null }))
vi.mock('../Auth/UserMenu', () => ({ default: () => null }))

const mount = () => renderWithProviders(<MemoryRouter><AppShell sidebar='trái' panel='phải'>giữa</AppShell></MemoryRouter>)
const shell = () => document.querySelector('.mq-shell')
const saved = () => JSON.parse(localStorage.getItem('musicque_columns'))
const drag = (handle, from, to) => {
  fireEvent.pointerDown(handle, { button: 0, clientX: from, pointerId: 1 })
  fireEvent.pointerMove(handle, { clientX: to, pointerId: 1 })
  fireEvent.pointerUp(handle, { clientX: to, pointerId: 1 })
}

// jsdom cũ không có PointerEvent nên clientX bị bỏ; dùng MouseEvent thay thế.
if (!window.PointerEvent) window.PointerEvent = class extends MouseEvent {}

describe('ColumnResizer', () => {
  beforeEach(() => {
    localStorage.clear()
    window.innerWidth = 1600
  })

  it('chưa chỉnh thì để CSS tự lo', () => {
    mount()
    expect(shell().style.getPropertyValue('--mq-side-user')).toBe('')
    expect(localStorage.getItem('musicque_columns')).toBeNull()
  })

  it('kéo hai tay nắm ngược chiều nhau, lưu lại và mở lại vẫn như cũ', () => {
    const { unmount } = mount()
    drag(screen.getByRole('separator', { name: 'Độ rộng cột trái' }), 256, 316)
    drag(screen.getByRole('separator', { name: 'Độ rộng cột phải' }), 1250, 1200)
    expect(saved()).toEqual({ home: { side: 308, panel: 386 } })
    unmount()
    mount()
    expect(shell().style.getPropertyValue('--mq-side-user')).toBe('308px')
    expect(shell().style.getPropertyValue('--mq-panel-user')).toBe('386px')
  })

  it('bấm mà không kéo thì không lưu gì', () => {
    mount()
    drag(screen.getByRole('separator', { name: 'Độ rộng cột trái' }), 256, 257)
    expect(localStorage.getItem('musicque_columns')).toBeNull()
  })

  it('phím mũi tên chỉnh từng nấc, bấm đúp trả về mặc định', () => {
    mount()
    const handle = screen.getByRole('separator', { name: 'Độ rộng cột trái' })
    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(handle).toHaveAttribute('aria-valuenow', '264')
    fireEvent.doubleClick(handle)
    expect(handle).toHaveAttribute('aria-valuenow', '248')
    expect(shell().style.getPropertyValue('--mq-side-user')).toBe('')
    expect(saved()).toEqual({ home: {} })
  })
})
