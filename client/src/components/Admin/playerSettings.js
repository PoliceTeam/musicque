import { useEffect, useRef, useState } from 'react'

const VOLUME_KEY = 'musicque_player_volume'

const readVolume = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUME_KEY))
    const level = Number(saved?.level)
    if (Number.isFinite(level)) return { level: Math.min(1, Math.max(0, level)), muted: Boolean(saved.muted) }
  } catch {
    /* dữ liệu cũ hỏng thì dùng mặc định */
  }
  return { level: 1, muted: false }
}

/** Âm lượng loa văn phòng, nhớ theo máy. Kéo thanh khi đang tắt tiếng thì tự bật tiếng lại. */
export const usePlayerVolume = () => {
  const [volume, setVolume] = useState(readVolume)

  useEffect(() => {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(volume))
  }, [volume])

  return {
    ...volume,
    setLevel: (level) => setVolume({ level, muted: level === 0 }),
    toggleMute: () => setVolume((prev) => (prev.muted ? { level: prev.level || 0.5, muted: false } : { ...prev, muted: true })),
  }
}

const TYPING = 'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]:not([contenteditable="false"])'
const OVERLAYS = '[aria-modal="true"], .ant-popover:not(.ant-popover-hidden), .ant-dropdown:not(.ant-dropdown-hidden)'
const NATIVE_SPACE = 'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="menuitem"]'

const isOverlayOpen = () =>
  [...document.querySelectorAll(OVERLAYS)].some((el) => !el.closest('[style*="display: none"]'))

/**
 * Phím tắt bàn phát: Space phát/dừng, N bài tiếp theo, M tắt tiếng, S bỏ qua lời nhắn.
 * Bỏ qua khi đang gõ, đang mở lớp phủ hoặc giữ phím bổ trợ.
 */
export const usePlayerShortcuts = (actions) => {
  const actionsRef = useRef(actions)
  actionsRef.current = actions

  useEffect(() => {
    // Nút vừa bấm bằng chuột vẫn giữ focus: Space lúc đó phải là phát/dừng, không được bấm lại nút cũ.
    let byPointer = false
    const onPointer = () => { byPointer = true }

    const onKey = (event) => {
      if (event.key === 'Tab') byPointer = false
      if (event.defaultPrevented || event.repeat || event.isComposing) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target instanceof Element ? event.target : document.body
      if (target.closest(TYPING) || isOverlayOpen()) return

      const { toggle, next, mute, skip } = actionsRef.current
      const key = event.key.toLowerCase()
      if (key === ' ') {
        const control = target.closest(NATIVE_SPACE)
        if (control && !byPointer) return
        event.preventDefault()
        // Firefox vẫn bấm nút ở keyup dù keydown đã bị chặn
        window.addEventListener('keyup', (up) => up.preventDefault(), { once: true, capture: true })
        toggle?.()
      } else if (key === 'n') next?.()
      else if (key === 'm') mute?.()
      else if (key === 's') skip?.()
    }

    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [])
}

export const SHORTCUTS = [
  ['Space', 'Phát / dừng'],
  ['N', 'Bài tiếp theo'],
  ['S', 'Bỏ qua lời nhắn'],
  ['M', 'Tắt / bật tiếng'],
]
