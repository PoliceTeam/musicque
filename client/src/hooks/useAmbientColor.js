import { useEffect, useState } from 'react'
import { ambientVars, pickAmbient } from '../utils/ambient'
import { thumbUrl } from '../utils/youtubeLink'

const cache = new Map()
const FALLBACK = { h: 262, c: 0.09 }

/** Biến CSS --amb/--amb-hi/--amb-lo theo ảnh bài hát (i.ytimg.com cho phép CORS). */
const useAmbientColor = (youtubeId) => {
  const [color, setColor] = useState(() => cache.get(youtubeId) || FALLBACK)

  useEffect(() => {
    if (!youtubeId) {
      setColor(FALLBACK)
      return undefined
    }
    if (cache.has(youtubeId)) {
      setColor(cache.get(youtubeId))
      return undefined
    }
    let alive = true
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 40
        canvas.height = 22
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(image, 0, 0, 40, 22)
        const picked = pickAmbient(ctx.getImageData(0, 0, 40, 22).data)
        cache.set(youtubeId, picked)
        if (alive) setColor(picked)
      } catch {
        /* canvas bị chặn: giữ màu mặc định */
      }
    }
    image.src = thumbUrl(youtubeId)
    return () => {
      alive = false
    }
  }, [youtubeId])

  return ambientVars(color)
}

export default useAmbientColor
