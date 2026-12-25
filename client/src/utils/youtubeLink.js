const ID = /^[\w-]{11}$/

/** Lấy id video từ mọi kiểu link YouTube hay gặp; trả null nếu không phải link YouTube. */
export const parseYouTubeId = (input) => {
  const text = String(input || '').trim()
  if (!/youtu\.?be/i.test(text)) return null
  let url
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '').toLowerCase()
  let id = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]+)/)?.[1]
  }
  return ID.test(id || '') ? id : null
}

export const watchUrl = (youtubeId) => `https://www.youtube.com/watch?v=${youtubeId}`

/** size: 'row' 320×180, 'stage' 1280×720 (không phải video nào cũng có — xem SongArt). */
export const thumbUrl = (youtubeId, size = 'row') =>
  youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/${size === 'stage' ? 'maxresdefault' : 'mqdefault'}.jpg` : null

const NOISE = /\s*[([]\s*(official\s*)?(music\s*|lyrics?\s*|audio\s*|performance\s*)?(video|mv|m\/v|audio|visualizer|lyrics?|4k|hd|hq)(\s*(4k|hd|hq|remaster(ed)?))?\s*[)\]]/gi

/** Bỏ đuôi "(Official Music Video)", "| OFFICIAL MV"… để tên bài đọc được; rỗng thì giữ nguyên. */
export const cleanTitle = (title = '') => {
  const cleaned = String(title)
    .replace(NOISE, '')
    .replace(/\s*[|｜]\s*(official\s*)?(music\s*video|m\/?v|audio|lyrics?(\s*video)?)(\s*official)?\s*(?=$|[|｜])/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s|｜-]+$/, '')
    .trim()
  return cleaned || String(title)
}
