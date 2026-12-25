import { useEffect, useRef, useState } from 'react'
import { getSessionOverview, getTTSHealth } from '../../services/api'

const OVERVIEW_MS = 10_000
const HEALTH_MS = 60_000

export const useNow = (intervalMs = 15_000) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Số liệu phiên: tải lại mỗi 10 giây và ngay khi hàng chờ đổi. Lỗi thì giữ số cũ. */
export const useSessionOverview = (sessionId, changeKey) => {
  const [overview, setOverview] = useState(null)
  const loadRef = useRef(null)

  useEffect(() => {
    setOverview(null)
    if (!sessionId) return undefined
    const controller = new AbortController()
    loadRef.current = () =>
      getSessionOverview({ signal: controller.signal })
        .then(({ data }) => setOverview(data))
        .catch(() => {})
    loadRef.current()
    const timer = setInterval(() => loadRef.current(), OVERVIEW_MS)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) return undefined
    const timer = setTimeout(() => loadRef.current?.(), 400)
    return () => clearTimeout(timer)
  }, [sessionId, changeKey])

  return overview
}

/** Máy chủ giọng đọc AI có đang mất kết nối không. */
export const useVoiceDown = () => {
  const [down, setDown] = useState(false)
  useEffect(() => {
    let alive = true
    const check = () =>
      getTTSHealth()
        .then(({ data }) => { if (alive) setDown(!data?.available) })
        .catch(() => { if (alive) setDown(true) })
    check()
    const timer = setInterval(check, HEALTH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  return down
}
