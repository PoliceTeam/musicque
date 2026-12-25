import React, { useEffect, useState } from 'react'
import { thumbUrl } from '../../utils/youtubeLink'

/** Ảnh bài hát. size='stage' thử bản 1280px trước; YouTube trả ảnh xám 120px khi không có thì lùi về bản nhỏ. */
const SongArt = ({ youtubeId, size = 'row', className = '', alt = '' }) => {
  const [src, setSrc] = useState(() => thumbUrl(youtubeId, size))

  useEffect(() => setSrc(thumbUrl(youtubeId, size)), [youtubeId, size])

  if (!src) return <span className={`mq-art mq-art--empty ${className}`.trim()} />
  const fallback = () => setSrc(thumbUrl(youtubeId))
  return (
    <img
      className={`mq-art ${className}`.trim()}
      src={src}
      alt={alt}
      loading={size === 'row' ? 'lazy' : 'eager'}
      decoding='async'
      onLoad={(event) => { if (size === 'stage' && event.target.naturalWidth <= 120) fallback() }}
      onError={size === 'stage' ? fallback : undefined}
    />
  )
}

export default SongArt
