import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Nostalgist } from 'nostalgist'
import NesGame from './NesGame'

vi.mock('nostalgist', () => ({ Nostalgist: { nes: vi.fn() } }))

beforeEach(() => {
  Nostalgist.nes.mockReset().mockResolvedValue({})
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })))
})
afterEach(() => vi.unstubAllGlobals())

const open = (props) => render(<NesGame gameFile='/nes/contra.nes' gameName='Contra' {...props} />)

it('chạy game trong khung riêng, không để thư viện gắn canvas vào body', async () => {
  open()
  await waitFor(() => expect(Nostalgist.nes).toHaveBeenCalled())
  const { element, respondToGlobalEvents } = Nostalgist.nes.mock.calls[0][0]
  expect(element.closest('.nes')).toBeInTheDocument()
  expect(respondToGlobalEvents).toBe(false)
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
})

it('thoát bằng nút và bằng Esc; đóng là huỷ máy giả lập và gỡ canvas', async () => {
  const onClose = vi.fn()
  const view = open({ onClose })
  await waitFor(() => expect(Nostalgist.nes).toHaveBeenCalled())
  fireEvent.click(screen.getByRole('button', { name: 'Thoát' }))
  fireEvent.keyDown(document.querySelector('.nes canvas'), { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(2)
  const { signal } = Nostalgist.nes.mock.calls[0][0]
  view.unmount()
  expect(signal.aborted).toBe(true)
  expect(document.querySelector('canvas')).not.toBeInTheDocument()
})

it('phím trong game không lọt ra phím tắt của trang', async () => {
  const pageShortcut = vi.fn()
  window.addEventListener('keydown', pageShortcut)
  open()
  fireEvent.keyDown(document.querySelector('.nes canvas'), { key: '/' })
  expect(pageShortcut).not.toHaveBeenCalled()
  window.removeEventListener('keydown', pageShortcut)
})

it('tải hỏng thì báo lỗi và cho thử lại', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Nostalgist.nes.mockRejectedValueOnce(new Error('CDN hỏng'))
  open()
  expect(await screen.findByRole('alert')).toHaveTextContent('Không mở được Contra')
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  await waitFor(() => expect(Nostalgist.nes).toHaveBeenCalledTimes(2))
})
