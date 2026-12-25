import React from 'react'
import { getAuditionRooms } from '../../services/api'
import PlayTile from '../Play/PlayTile'
import usePoll from '../Play/usePoll'

const POLL_MS = 20_000

const statusOf = (rooms) => {
  if (!rooms) return { tone: 'idle', text: 'Mở phòng, rủ cả team nhảy' }
  const waiting = rooms.filter((r) => r.status !== 'playing').length
  const playing = rooms.length - waiting
  if (waiting) return { tone: 'waiting', text: `${waiting} phòng đang chờ người` }
  if (playing) return { tone: 'live', text: `${playing} phòng đang nhảy` }
  return { tone: 'idle', text: 'Mở phòng, rủ cả team nhảy' }
}

// Hình là bốn phím cắt sẵn từ atlas của trò chơi: atlas gốc 760KB, quá nặng cho một thẻ ở trang chủ.
const AuditionLauncher = () => (
  <PlayTile
    color='yellow'
    name='Au đi sần'
    label='Vào chơi Au đi sần'
    status={statusOf(usePoll(getAuditionRooms, POLL_MS))}
    art={<img className='play-art--keys' src='/play/keys.webp' alt='' width='340' height='224' />}
    to='/audition'
  />
)

export default AuditionLauncher
