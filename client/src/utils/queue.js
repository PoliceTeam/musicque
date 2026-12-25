// Toán hàng chờ: giờ phát dự kiến, vị trí khi thêm bài, số PC cần bid để vượt hạng.
export const DEFAULT_SONG_SECONDS = 240

export const rankOf = (song) => song?.rankScore ?? song?.voteScore ?? 0

export const formatDuration = (seconds) => {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

export const formatSpan = (seconds) => {
  const minutes = Math.max(1, Math.round((Number(seconds) || 0) / 60))
  if (minutes < 60) return `${minutes} phút`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)} giờ ${rest} phút` : `${Math.floor(minutes / 60)} giờ`
}

export const formatClock = (time) =>
  new Date(time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })

export const totalSeconds = (songs = []) =>
  songs.reduce((sum, song) => sum + (song.duration || DEFAULT_SONG_SECONDS), 0)

/** Giờ phát dự kiến từng bài: { [songId]: epochMs }. currentRemaining = giây còn lại của bài đang phát. */
export const buildSchedule = (songs = [], { now = Date.now(), currentRemaining = 0 } = {}) => {
  let at = now + Math.max(0, currentRemaining) * 1000
  const schedule = {}
  songs.forEach((song) => {
    schedule[song._id] = at
    at += (song.duration || DEFAULT_SONG_SECONDS) * 1000
  })
  return schedule
}

/** Bài mới (điểm = boost) chen vào vị trí nào. Bằng điểm thì bài cũ đứng trước. */
export const positionForNewSong = (songs = [], boost = 0) =>
  songs.filter((song) => rankOf(song) >= boost).length + 1

const amountToPass = (song, target) => {
  const gap = rankOf(target) - rankOf(song)
  const olderWins = new Date(song.addedAt || 0) < new Date(target.addedAt || 0)
  return Math.max(1, gap + (olderWins ? 0 : 1))
}

/** Các mốc bid có nghĩa cho một bài: lên một bậc và lên đầu. Bài đầu bảng trả []. */
export const getBidTargets = (songs = [], songId) => {
  const index = songs.findIndex((song) => song._id === songId)
  if (index <= 0) return []
  const song = songs[index]
  const targets = [{ rank: index, amount: amountToPass(song, songs[index - 1]) }]
  if (index > 1) targets.push({ rank: 1, amount: amountToPass(song, songs[0]) })
  return targets.filter((item, i, list) => i === 0 || item.amount !== list[0].amount || item.rank !== list[0].rank)
}
