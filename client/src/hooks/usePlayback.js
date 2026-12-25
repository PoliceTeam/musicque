import { useEffect, useState } from 'react'

const EMPTY = { songId: null, position: 0, duration: 0, playing: false, speaking: false, live: false }
const STALE_MS = 20_000

/**
 * Tiến độ bài đang phát trên máy admin, phát qua socket `player_progress`.
 * Giữa hai lần báo, tự cộng thời gian để thanh chạy mượt; quá STALE_MS không có tin thì coi như mất tín hiệu.
 */
const usePlayback = (socket, songId) => {
  const [report, setReport] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!socket) return undefined
    const onProgress = (data) => {
      setReport({ ...data, receivedAt: Date.now() })
      setNow(Date.now())
    }
    const sync = () => socket.emit('player:sync')
    socket.on('player_progress', onProgress)
    socket.on('connect', sync)
    sync()
    return () => {
      socket.off('player_progress', onProgress)
      socket.off('connect', sync)
    }
  }, [socket])

  const matches = Boolean(report && songId && report.songId === String(songId))
  const running = matches && report.playing

  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [running, report?.receivedAt])

  if (!matches) return EMPTY
  const elapsed = Math.max(0, now - report.receivedAt)
  const live = elapsed < STALE_MS || !report.playing
  const position = Math.min(report.duration || Infinity, report.position + (report.playing && live ? elapsed / 1000 : 0))
  return { songId: report.songId, position, duration: report.duration || 0, playing: report.playing && live, speaking: Boolean(report.speaking), live }
}

export default usePlayback
