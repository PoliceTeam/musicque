import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Nostalgist } from 'nostalgist'
import Glyph from '../Brand/Glyph'
import PoliteMark from '../Brand/PoliteMark'
import './nes-game.css'

const KEYS = [['← ↑ ↓ →', 'di chuyển'], ['X', 'nhảy'], ['Z', 'bắn, chạy'], ['Enter', 'bắt đầu']]

/**
 * Máy NES toàn màn hình. Tự tạo canvas trong khung của mình: để mặc định thì Nostalgist gắn canvas thẳng vào
 * <body> với z-index 1, thanh trên của trang sẽ đè lên game.
 */
const NesGame = ({ gameFile, gameName = 'NES', onClose }) => {
  const rootRef = useRef(null)
  const screenRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Huỷ signal là Nostalgist tự dừng máy và gỡ listener, kể cả khi đóng lúc đang nạp.
    const controller = new AbortController()
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', `Màn hình game ${gameName}`)
    screenRef.current.append(canvas)
    setStatus('loading')

    const start = async () => {
      const response = await fetch(gameFile, { signal: controller.signal })
      if (!response.ok) throw new Error(`Không tải được game (${response.status})`)
      const rom = new Blob([await response.arrayBuffer()])
      await Nostalgist.nes({
        rom: { fileName: gameFile.split('/').pop(), fileContent: rom },
        element: canvas,
        // Chỉ nghe phím khi canvas đang được chọn, không tranh phím với phần còn lại của trang.
        respondToGlobalEvents: false,
        signal: controller.signal,
      })
      if (!controller.signal.aborted) setStatus('playing')
    }
    start().catch((error) => {
      if (controller.signal.aborted) return
      console.error('[NES] Không mở được game:', error)
      setStatus('error')
    })

    return () => {
      controller.abort()
      canvas.remove()
    }
  }, [gameFile, gameName, attempt])

  // Phím bấm trong game dừng ở đây, không lọt xuống phím tắt của trang ("/", Ctrl K, dán link).
  useEffect(() => {
    const root = rootRef.current
    const onKey = (event) => {
      event.stopPropagation()
      if (event.type === 'keydown' && event.key === 'Escape') closeRef.current?.()
    }
    const onWindowKey = (event) => { if (event.key === 'Escape') closeRef.current?.() }
    root.addEventListener('keydown', onKey)
    root.addEventListener('keyup', onKey)
    window.addEventListener('keydown', onWindowKey)
    return () => {
      root.removeEventListener('keydown', onKey)
      root.removeEventListener('keyup', onKey)
      window.removeEventListener('keydown', onWindowKey)
    }
  }, [])

  const focusGame = (event) => {
    if (event.target.closest('button')) return
    event.preventDefault()
    screenRef.current?.querySelector('canvas')?.focus()
  }

  return createPortal(
    <div className='nes' ref={rootRef} role='dialog' aria-modal='true' aria-label={`Chơi ${gameName}`} onMouseDown={focusGame}>
      <header className='nes__bar'>
        <h2>{gameName}</h2>
        <ul className='nes__keys' aria-label='Phím điều khiển'>
          {KEYS.map(([key, action]) => <li key={key}><kbd>{key}</kbd>{action}</li>)}
        </ul>
        <button type='button' className='nes__close' onClick={onClose}><Glyph name='close' size={15} weight={14} /> Thoát</button>
      </header>
      <div className='nes__screen' ref={screenRef}>
        {status === 'loading' && <div className='nes__note' role='status'><PoliteMark size={52} /><span>Đang nạp băng {gameName}…</span></div>}
        {status === 'error' && (
          <div className='nes__note' role='alert'>
            <strong>Không mở được {gameName}</strong>
            <span>Trình giả lập tải từ mạng ngoài. Kiểm tra kết nối rồi thử lại.</span>
            <button type='button' className='nes__close' onClick={() => setAttempt((n) => n + 1)}>Thử lại</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default NesGame
