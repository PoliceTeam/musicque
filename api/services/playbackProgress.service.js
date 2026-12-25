// Quá lâu không có tin từ máy phát thì không đoán tiếp vị trí nữa.
const STALE_MS = 20 * 1000
// Tab admin khác đang dừng không được ghi đè tab đang phát trong khoảng này.
const OWNER_MS = 6 * 1000

const isAmount = (value) => Number.isFinite(value) && value >= 0

const parse = (data) => {
  if (typeof data?.songId !== 'string' || !/^[a-f\d]{24}$/i.test(data.songId)) return null
  if (!isAmount(data.position) || !isAmount(data.duration)) return null
  return {
    songId: data.songId,
    position: data.duration ? Math.min(data.position, data.duration) : data.position,
    duration: data.duration,
    playing: data.playing === true,
    speaking: data.speaking === true,
  }
}

const createProgress = () => {
  let latest = null

  /** Trả bản tin cần phát, null nếu bị bỏ qua. */
  const report = (socketId, state, now = Date.now()) => {
    const otherTabPlaying =
      latest && latest.socketId !== socketId && latest.state.playing && now - latest.at < OWNER_MS
    if (otherTabPlaying && !state.playing) return null
    latest = { socketId, state, at: now }
    return state
  }

  const snapshot = (now = Date.now()) => {
    if (!latest) return null
    const { state, at } = latest
    if (!state.playing) return state
    const elapsed = now - at
    if (elapsed > STALE_MS) return { ...state, playing: false }
    const position = state.position + elapsed / 1000
    return { ...state, position: state.duration ? Math.min(position, state.duration) : position }
  }

  const clear = () => {
    latest = null
  }

  /** Máy phát rời đi: trả bản tin dừng để phát cho mọi người. */
  const release = (socketId, now = Date.now()) => {
    if (latest?.socketId !== socketId) return null
    const state = { ...snapshot(now), playing: false, speaking: false }
    clear()
    return state
  }

  return { report, snapshot, clear, release }
}

module.exports = { ...createProgress(), createProgress, parse }
