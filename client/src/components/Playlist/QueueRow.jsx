import React, { memo } from 'react'
import { cleanTitle } from '../../utils/youtubeLink'
import { formatDuration } from '../../utils/queue'
import SongArt from '../Brand/SongArt'
import CoreName from '../Core/CoreName'
import UserAvatar from '../Avatar/UserAvatar'
import VoteControl from './VoteControl'
import BidButton from './BidButton'

const QueueRow = memo(function QueueRow({ song, rank, eta, mine, fresh, userVote, targetsKey, onVote }) {
  const addedBy = song.addedBy?.displayName || song.addedBy?.username || 'Ẩn danh'
  const targets = targetsKey ? targetsKey.split('|').map((part) => { const [r, a] = part.split(':').map(Number); return { rank: r, amount: a } }) : []

  return (
    <li className={`mq-row${rank === 1 ? ' is-next' : ''}${mine ? ' is-mine' : ''}${fresh ? ' is-fresh' : ''}`} data-flip={song._id} data-youtube={song.youtubeId}>
      <span className='mq-row__rank'>{rank}</span>
      <SongArt youtubeId={song.youtubeId} className='mq-row__art' />
      <span className='mq-row__meta'>
        <span className='mq-row__title' title={song.title}>{cleanTitle(song.title)}</span>
        <span className='mq-row__sub'>
          <UserAvatar user={song.addedBy} name={addedBy} size={18} />
          <CoreName user={song.addedBy} name={addedBy} showBadge={false} className='mq-row__by' />
          {mine && <span className='mq-row__tag'>Bài của bạn</span>}
          {song.message && <span className='mq-row__note' title={song.message}>{song.message}</span>}
        </span>
      </span>
      {song.message && <span className='mq-row__message' title={song.message}>{song.message}</span>}
      <span className='mq-row__time' title={song.duration > 0 ? `Dài ${formatDuration(song.duration)}, phát khoảng ${eta}` : `Phát khoảng ${eta}`}>
        <strong>{eta}</strong>
        {rank === 1 && <span>Tiếp theo</span>}
      </span>
      <VoteControl song={song} userVote={userVote} onVote={onVote} />
      <BidButton songId={song._id} targets={targets} />
    </li>
  )
})

export default QueueRow
