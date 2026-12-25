import React, { forwardRef, useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { useAuth } from '../../contexts/AuthContext'
import usePlayback from '../../hooks/usePlayback'
import { cleanTitle } from '../../utils/youtubeLink'
import { formatDuration } from '../../utils/queue'
import PoliteMark from '../Brand/PoliteMark'
import SongArt from '../Brand/SongArt'
import Glyph from '../Brand/Glyph'
import UserAvatar from '../Avatar/UserAvatar'
import CoreName from '../Core/CoreName'
import SkipNextButton from '../Home/SkipNextButton'
import './stage.css'

const SWAP_MS = 560

const statusOf = (playback) => {
  if (!playback.songId) return { key: 'live', text: 'Đang phát' }
  if (playback.speaking) return { key: 'voice', text: 'Đang đọc lời nhắn' }
  if (playback.playing) return { key: 'live', text: 'Đang phát' }
  return { key: 'paused', text: 'Đang tạm dừng' }
}

// Bài mới: chụm bốn ngoặc lại thành logo, đổi ảnh khi ảnh cũ đã khuất, rồi bung ra.
const useSongSwap = (song) => {
  const [shown, setShown] = useState(song)
  const [open, setOpen] = useState(false)
  const first = useRef(true)

  useEffect(() => {
    if (song?._id === shown?._id) {
      setShown(song)
      const timer = setTimeout(() => setOpen(Boolean(song)), first.current ? 220 : 0)
      first.current = false
      return () => clearTimeout(timer)
    }
    first.current = false
    setOpen(false)
    const timer = setTimeout(() => setShown(song), shown ? SWAP_MS : 0)
    return () => clearTimeout(timer)
  }, [song, shown?._id]) // eslint-disable-line react-hooks/exhaustive-deps

  return { shown, open }
}

const Backdrop = () => (
  <svg className='mq-stage__backdrop' viewBox='0 0 100 100' aria-hidden='true'>
    <g fill='none' stroke='currentColor' strokeWidth='16' strokeLinecap='round' strokeLinejoin='round'>
      {[0, 90, 180, 270].map((deg) => <path key={deg} d='M36 8 L36 36 L8 36' transform={`rotate(${deg} 50 50)`} />)}
    </g>
    {[0, 90, 180, 270].map((deg) => <circle key={deg} cx='8' cy='8' r='8' fill='currentColor' transform={`rotate(${deg} 50 50)`} />)}
  </svg>
)

const Stage = forwardRef(function Stage({ onOrder }, ref) {
  const { currentSession, currentSong, socket, skipState, contributeToSkip, loading } = useContext(PlaylistContext)
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const { shown, open } = useSongSwap(currentSession ? currentSong : null)
  const playback = usePlayback(socket, shown?._id)

  if (loading && !currentSession) return <section ref={ref} className='mq-stage mq-stage--idle' aria-busy='true' />

  if (!shown) {
    return (
      <section ref={ref} className='mq-stage mq-stage--idle' data-testid='stage'>
        <Backdrop />
        <PoliteMark size={104} />
        <div className='mq-stage__copy'>
          <h1 className='mq-stage__title'>{currentSession ? 'Sân khấu đang trống' : 'Chưa có phiên nhạc'}</h1>
          <p className='mq-stage__lead'>
            {currentSession
              ? 'Bài đầu tiên được order sẽ lên sân khấu ngay.'
              : isAdmin
                ? 'Mở phiên để cả team bắt đầu order.'
                : 'Admin mở phiên là cả team order được ngay.'}
          </p>
          <div className='mq-stage__actions'>
            {currentSession ? (
              <button type='button' className='mq-btn mq-btn--lg mq-stage__cta' onClick={onOrder}><Glyph name='plus' size={17} weight={15} /> Order bài đầu tiên</button>
            ) : isAdmin && (
              <button type='button' className='mq-btn mq-btn--lg mq-stage__cta' onClick={() => navigate('/admin')}><Glyph name='admin' size={18} /> Tới bảng điều khiển</button>
            )}
          </div>
        </div>
      </section>
    )
  }

  const addedBy = shown.addedBy?.displayName || shown.addedBy?.username || 'Ẩn danh'
  const status = statusOf(playback)
  const hasProgress = playback.duration > 0
  const percent = hasProgress ? Math.min(100, (playback.position / playback.duration) * 100) : 0

  return (
    <section ref={ref} className={`mq-stage is-${status.key}`} data-testid='stage' aria-label='Bài đang phát'>
      <Backdrop />
      <PoliteMark size={176} open={open} beating={status.key === 'live' && open} className='mq-stage__frame'>
        <SongArt youtubeId={shown.youtubeId} size='stage' />
      </PoliteMark>

      <div className={`mq-stage__copy${open ? ' is-in' : ''}`} key={shown._id}>
        <div className='mq-stage__status'>
          <span className='mq-stage__state'><i aria-hidden='true' />{status.text}</span>
          <span className='mq-stage__by'>
            <UserAvatar user={shown.addedBy} name={addedBy} size={22} />
            <CoreName user={shown.addedBy} name={addedBy} showBadge={false} />
          </span>
        </div>

        <h1 className='mq-stage__title' title={shown.title}>{cleanTitle(shown.title)}</h1>

        {shown.message && (
          <p className='mq-stage__message' title={shown.message}>
            {status.key === 'voice' ? <span className='mq-voicebars' aria-hidden='true'><i /><i /><i /><i /></span> : <Glyph name='quote' size={18} weight={14} />}
            <span>{shown.message}</span>
          </p>
        )}

        <div className='mq-stage__foot'>
          {hasProgress && (
            <div className='mq-stage__progress'>
              <span>{formatDuration(playback.position)}</span>
              <span className='mq-stage__bar'><span style={{ transform: `scaleX(${percent / 100})` }} /></span>
              <span>{formatDuration(playback.duration)}</span>
            </div>
          )}
          <SkipNextButton songId={shown._id} skipState={skipState} onContribute={contributeToSkip} />
        </div>
      </div>
    </section>
  )
})

export default Stage
