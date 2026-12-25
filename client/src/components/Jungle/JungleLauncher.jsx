import React from 'react'
import { getJungleLobby } from '../../services/api'
import PlayTile from '../Play/PlayTile'
import usePoll from '../Play/usePoll'

const POLL_MS = 20_000

const statusOf = (lobby) => {
  if (!lobby) return { tone: 'idle', text: 'Tập với máy hoặc mở bàn đấu' }
  if (lobby.waiting.length) return { tone: 'waiting', text: `${lobby.waiting.length} bàn đang chờ đối thủ` }
  if (lobby.playing.length) return { tone: 'live', text: `${lobby.playing.length} ván đang diễn ra` }
  return { tone: 'idle', text: 'Tập với máy hoặc mở bàn đấu' }
}

const JungleLauncher = () => (
  <PlayTile
    color='green'
    name='Cờ thú'
    label='Vào chơi Cờ thú'
    status={statusOf(usePoll(getJungleLobby, POLL_MS))}
    art={(
      <span className='play-pets'>
        <img src='/play/elephant.webp' alt='' width='320' height='227' />
        <img src='/play/lion.webp' alt='' width='320' height='283' />
      </span>
    )}
    to='/jungle'
  />
)

export default JungleLauncher
