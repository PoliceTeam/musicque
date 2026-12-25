import React from 'react'
import { getWerewolfSummary } from '../../services/api'
import PlayTile from '../Play/PlayTile'
import usePoll from '../Play/usePoll'

const POLL_MS = 15_000

const PHASE_TEXT = { night: 'Đêm', day: 'Ngày', vote: 'Bỏ phiếu · ngày', hunter: 'Thợ săn · ngày' }

const statusOf = (summary) => {
  if (!summary) return { tone: 'idle', text: 'Rủ cả team vào làng' }
  if (summary.status === 'playing') {
    return { tone: 'live', text: `Đang chơi · ${PHASE_TEXT[summary.phase] || 'Đêm'} ${summary.day}` }
  }
  if (summary.status === 'lobby' && summary.players > 0) {
    const missing = Math.max(0, summary.minPlayers - summary.players)
    return { tone: 'waiting', text: missing ? `${summary.players} người chờ · thiếu ${missing}` : `${summary.players} người chờ · sắp chơi!` }
  }
  return { tone: 'idle', text: 'Làng trống · mở sảnh ngay' }
}

const WerewolfLauncher = () => (
  <PlayTile
    color='red'
    name='Ma Sói'
    label='Vào chơi Ma Sói'
    status={statusOf(usePoll(getWerewolfSummary, POLL_MS))}
    art={<img className='play-art--wolf' src='/play/wolf.webp' alt='' width='314' height='320' />}
    to='/werewolf'
  />
)

export default WerewolfLauncher
