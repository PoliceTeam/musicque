import React, { useRef, useState } from 'react'
import { rankOf } from '../../utils/queue'
import Glyph from '../Brand/Glyph'

const CHEERS = ['🔥', '👏', '❤️']
const BOOS = ['👎']

/** Một phiếu mỗi người: bấm lại đúng nút đang chọn là rút phiếu (server tự hiểu). */
const VoteControl = ({ song, userVote, onVote }) => {
  const [bursts, setBursts] = useState([])
  const seq = useRef(0)
  const score = rankOf(song)

  const cast = (type) => {
    if (userVote !== type) {
      const pool = type === 'up' ? CHEERS : BOOS
      const batch = pool.map((emoji, i) => ({ id: (seq.current += 1), emoji, side: type, i }))
      setBursts((prev) => [...prev, ...batch])
      setTimeout(() => setBursts((prev) => prev.filter((item) => !batch.includes(item))), 900)
    }
    onVote(song._id, type)
  }

  const bid = Math.max(0, (song.bidScore || 0) - (song.coreBoost || 0))
  const detail = [`${song.voteScore ?? 0} vote`, bid > 0 && `${bid} PC`, song.coreBoost > 0 && `${song.coreBoost} Core`].filter(Boolean).join(' + ')

  return (
    <span className={`mq-vote${userVote ? ` is-${userVote}` : ''}`} data-testid='vote-control'>
      <button type='button' className='mq-vote__up' aria-pressed={userVote === 'up'} aria-label={userVote === 'up' ? 'Bỏ vote' : 'Vote lên'} onClick={() => cast('up')}>
        <Glyph name='up' size={17} weight={14} />
      </button>
      <span className='mq-vote__score' title={detail} aria-label={`${score} điểm: ${detail}`}>{score}</span>
      <button type='button' className='mq-vote__down' aria-pressed={userVote === 'down'} aria-label={userVote === 'down' ? 'Bỏ vote xuống' : 'Vote xuống'} onClick={() => cast('down')}>
        <Glyph name='down' size={17} weight={14} />
      </button>
      {bursts.map((burst) => <span key={burst.id} className={`mq-vote__burst is-${burst.side}`} style={{ '--i': burst.i }} aria-hidden='true'>{burst.emoji}</span>)}
    </span>
  )
}

export default VoteControl
