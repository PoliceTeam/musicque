import { useSyncExternalStore } from 'react'

/**
 * Chỗ trên topbar của AppShell dành cho nút lì xì. LuckyRain nằm ngoài các trang (giữ trạng thái khi đổi trang)
 * nên trang nào có khung thì đăng ký chỗ ở đây; trang không có khung vẫn dùng thẻ nổi.
 */
let slot = null
const listeners = new Set()

export const setLuckyRainSlot = (node) => {
  slot = node
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useLuckyRainSlot = () => useSyncExternalStore(subscribe, () => slot)
