import { useLayoutEffect, useRef } from 'react'

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Danh sách đổi thứ hạng thì trượt mượt tới chỗ mới thay vì nhảy cóc.
 * Gắn ref trả về vào khung cha; mỗi hàng cần data-flip="<id>".
 */
const useFlip = (orderKey) => {
  const containerRef = useRef(null)
  const tops = useRef(new Map())

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const base = container.getBoundingClientRect().top
    const next = new Map()
    container.querySelectorAll('[data-flip]').forEach((el) => {
      const id = el.dataset.flip
      const top = el.getBoundingClientRect().top - base
      next.set(id, top)
      const before = tops.current.get(id)
      if (!el.animate || reduced() || tops.current.size === 0) return
      if (before === undefined) {
        el.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      } else if (Math.abs(before - top) > 1) {
        el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      }
    })
    tops.current = next
  }, [orderKey])

  return containerRef
}

export default useFlip
