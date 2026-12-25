import React, { useContext, useMemo, useState } from 'react'
import { Popconfirm, Tooltip, message } from 'antd'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { playSongNow, removeSongFromPlaylist } from '../../services/api'
import Glyph from '../Brand/Glyph'
import PoliteMark from '../Brand/PoliteMark'
import SongArt from '../Brand/SongArt'
import useFlip from '../../hooks/useFlip'
import { buildSchedule, formatClock, rankOf } from '../../utils/queue'
import { cleanTitle } from '../../utils/youtubeLink'

const Row = ({ song, index, at, playingTitle, busy, onPlay, onRemove }) => {
  const title = cleanTitle(song.title)
  const name = song.addedBy?.displayName || song.addedBy?.username || 'Ẩn danh'
  // bidScore gồm cả điểm Core tặng, phần đó không phải PC người dùng bỏ ra
  const bid = Math.max(0, (song.bidScore || 0) - (song.coreBoost || 0))

  return (
    <li className='ad-row' data-flip={song._id} aria-busy={busy}>
      <span className='ad-row__rank'>{index + 1}</span>
      <SongArt youtubeId={song.youtubeId} className='ad-row__art' />
      <div className='ad-row__text'>
        <strong title={song.title}>{title}</strong>
        <span className='ad-row__meta'>
          <time dateTime={new Date(at).toISOString()} title='Giờ phát dự kiến'>{formatClock(at)}</time>
          <span className='ad-row__by' title={name}>{name}</span>
          {song.message && (
            <Tooltip title={`Lời nhắn: ${song.message}`}>
              <span className='ad-row__msg' tabIndex={0} aria-label={`Lời nhắn: ${song.message}`}><Glyph name='quote' size={13} weight={12} /></span>
            </Tooltip>
          )}
        </span>
      </div>
      <Tooltip title={bid > 0 ? `Vote ${song.voteScore || 0}, bid ${bid} PC` : `Vote ${song.voteScore || 0}`}>
        <span className={`ad-row__score${bid > 0 ? ' has-bid' : ''}`} aria-label={`${rankOf(song)} điểm`}>{rankOf(song)}</span>
      </Tooltip>
      <div className='ad-row__actions'>
        <Popconfirm
          title='Phát ngay bài này?'
          description={playingTitle ? `“${playingTitle}” sẽ dừng giữa chừng và không quay lại hàng chờ.` : 'Bài này lên bàn phát ngay, không chờ tới lượt.'}
          okText='Phát ngay'
          cancelText='Thôi'
          onConfirm={() => onPlay(song)}
          placement='left'
          overlayClassName='ad-pop'
        >
          <button type='button' className='ad-rowbtn ad-rowbtn--go' disabled={busy} title='Phát ngay' aria-label={`Phát ngay ${title}`}>
            <Glyph name='play' size={16} weight={12} />
          </button>
        </Popconfirm>
        <Popconfirm
          title='Xoá bài này khỏi hàng chờ?'
          description={bid > 0
            ? <>Không lấy lại được bài. <b>{bid} PC đã bid sẽ mất, không hoàn cho người bid.</b></>
            : 'Không lấy lại được, người order phải thêm lại từ đầu.'}
          okText='Xoá bài'
          cancelText='Giữ lại'
          okButtonProps={{ danger: true }}
          onConfirm={() => onRemove(song)}
          placement='left'
          overlayClassName='ad-pop'
        >
          <button type='button' className='ad-rowbtn ad-rowbtn--stop' disabled={busy} title='Xoá khỏi hàng chờ' aria-label={`Xoá ${title}`}>
            <Glyph name='trash' size={16} weight={11} />
          </button>
        </Popconfirm>
      </div>
    </li>
  )
}

/** Hàng chờ có quyền điều khiển. currentRemaining: số giây còn lại của bài đang phát, để tính giờ phát. */
const AdminQueue = ({ now, currentRemaining = 0 }) => {
  const { playlist = [], currentSession, currentSong } = useContext(PlaylistContext)
  const [busyId, setBusyId] = useState(null)
  const orderKey = playlist.map((song) => song._id).join()
  const listRef = useFlip(orderKey)
  const schedule = useMemo(
    () => buildSchedule(playlist, { now, currentRemaining }),
    [playlist, now, currentRemaining],
  )

  const run = async (song, action, done, failed) => {
    setBusyId(song._id)
    try {
      await action(song._id)
      message.success(done)
    } catch (error) {
      message.error(error.response?.data?.message || failed)
    } finally {
      setBusyId(null)
    }
  }

  if (playlist.length === 0) {
    return (
      <div className='mq-empty'>
        <PoliteMark size={44} />
        <strong>{currentSession ? 'Hàng chờ đang trống' : 'Chưa mở phiên'}</strong>
        <span>{currentSession ? 'Bài mới được order sẽ hiện ở đây.' : 'Mở phiên để mọi người bắt đầu order.'}</span>
      </div>
    )
  }

  return (
    <ol className='ad-queue' ref={listRef} aria-label='Hàng chờ'>
      {playlist.map((song, index) => (
        <Row
          key={song._id}
          song={song}
          index={index}
          at={schedule[song._id]}
          playingTitle={currentSong ? cleanTitle(currentSong.title) : ''}
          busy={busyId === song._id}
          onPlay={(item) => run(item, playSongNow, 'Đang chuyển sang bài bạn chọn', 'Không phát ngay được bài này')}
          onRemove={(item) => run(item, removeSongFromPlaylist, 'Đã xoá bài khỏi hàng chờ', 'Không xoá được bài này')}
        />
      ))}
    </ol>
  )
}

export default AdminQueue
