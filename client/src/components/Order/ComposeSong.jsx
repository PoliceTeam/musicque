import React, { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { useAuth } from '../../contexts/AuthContext'
import { cleanTitle } from '../../utils/youtubeLink'
import { buildSchedule, formatClock, formatDuration, positionForNewSong, totalSeconds } from '../../utils/queue'
import Glyph from '../Brand/Glyph'
import SongArt from '../Brand/SongArt'

const MAX = 200
const CORE_BOOST = 5
const STARTERS = ['Tặng cả team một bài cho tỉnh ngủ', 'Deploy xong rồi, quẩy thôi!', 'Bài này để tập trung làm việc']

/** Bước cuối: xem lại bài, viết lời nhắn, biết trước vị trí trong hàng chờ rồi gửi. */
const ComposeSong = ({ song, hasSession, submitting, onSubmit, onBack }) => {
  const { playlist, currentSong } = useContext(PlaylistContext)
  const { user, isAuthenticated } = useAuth()
  const [text, setText] = useState('')
  const areaRef = useRef(null)

  useEffect(() => { areaRef.current?.focus() }, [song.youtubeId])

  const same = [currentSong, ...(playlist || [])].find((item) => item?.youtubeId === song.youtubeId)
  const queued = Boolean(song.inQueue || same)
  const title = cleanTitle(song.title || same?.title || '')

  const forecast = useMemo(() => {
    const songs = playlist || []
    if (!currentSong && !songs.length) return 'Lên sân khấu ngay'
    const position = positionForNewSong(songs, user?.core?.active ? CORE_BOOST : 0)
    const currentLeft = currentSong?.duration || 240
    const schedule = buildSchedule(songs, { currentRemaining: currentLeft / 2 })
    const at = songs[position - 1] ? schedule[songs[position - 1]._id] : Date.now() + (currentLeft / 2 + totalSeconds(songs)) * 1000
    return `Vào vị trí ${position}, phát khoảng ${formatClock(at)}`
  }, [playlist, currentSong, user?.core?.active])

  const blocked = queued || Boolean(song.error) || song.embeddable === false || !hasSession
  const reason = !hasSession
    ? 'Chưa có phiên nhạc. Admin mở phiên là gửi được bài này.'
    : queued
      ? same && same._id === currentSong?._id ? 'Bài này đang phát trên sân khấu rồi.' : 'Bài này đang ở hàng chờ rồi. Vote cho nó để lên sớm hơn.'
      : song.error || (song.embeddable === false ? 'Video này không cho phát nhúng. Chọn bản khác giúp mình.' : null)

  const send = () => { if (!blocked && !submitting) onSubmit(text.trim()) }

  return (
    <div className='mq-compose'>
      <div className='mq-compose__song'>
        <SongArt youtubeId={song.youtubeId} className='mq-compose__art' />
        <div className='mq-compose__info'>
          {song.loading
            ? <span className='mq-compose__ghost' role='status' aria-label='Đang lấy thông tin bài'><i /><i /></span>
            : <>
                <strong title={title}>{title || 'Bài từ link YouTube'}</strong>
                <span>{[song.channel, song.duration > 0 && formatDuration(song.duration)].filter(Boolean).join(' · ')}</span>
              </>}
        </div>
        <button type='button' className='mq-iconbtn' onClick={onBack} aria-label='Chọn bài khác' title='Chọn bài khác'><Glyph name='close' size={16} weight={13} /></button>
      </div>

      <label className='mq-compose__label' htmlFor='mq-compose-text'>
        <Glyph name='voice' size={17} weight={11} /> Lời nhắn đọc lên loa trước khi phát
        <span>{text.length}/{MAX}</span>
      </label>
      <textarea
        id='mq-compose-text'
        ref={areaRef}
        rows={2}
        maxLength={MAX}
        value={text}
        placeholder='Không bắt buộc. Viết cho ai đó, hoặc cho cả team…'
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            send()
          }
          if (event.key === 'Escape') { event.preventDefault(); onBack() }
        }}
      />
      {!text && (
        <div className='mq-compose__starters'>
          {STARTERS.map((line) => <button key={line} type='button' onClick={() => { setText(line); areaRef.current?.focus() }}>{line}</button>)}
        </div>
      )}

      <div className='mq-compose__foot'>
        <span className={`mq-compose__forecast${reason ? ' is-blocked' : ''}`} role={reason ? 'alert' : undefined}>{reason || forecast}</span>
        <button type='button' className='mq-btn mq-btn--go' onClick={send} disabled={blocked || submitting}>
          {submitting ? 'Đang gửi…' : isAuthenticated ? 'Thêm vào hàng chờ' : 'Đăng nhập để gửi'}
        </button>
      </div>
    </div>
  )
}

export default ComposeSong
