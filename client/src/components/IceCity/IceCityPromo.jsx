import React from 'react'
import PlayTile from '../Play/PlayTile'

// Khách mở bản web ở thẻ mới (playHref); người đã đăng nhập đi qua handoff nên cần nút gọi onPlay.
export default function IceCityPromo({ onPlay, playHref }) {
  return (
    <PlayTile
      color='blue'
      name='ICE City'
      label='Vào chơi ICE City'
      status={{ tone: 'idle', text: 'Cả hội vào phố!' }}
      art={<img className='play-art--ice' src='/play/ice-city.webp' alt='' width='320' height='239' />}
      href={playHref || undefined}
      onClick={onPlay}
    />
  )
}
