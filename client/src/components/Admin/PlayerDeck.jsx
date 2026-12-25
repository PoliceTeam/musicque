import React, { useLayoutEffect, useRef, useState } from 'react'
import { Tooltip } from 'antd'
import Glyph from '../Brand/Glyph'
import UserAvatar from '../Avatar/UserAvatar'
import { formatDuration } from '../../utils/queue'
import { cleanTitle } from '../../utils/youtubeLink'

const VOICE_TEXT = {
  preparing: 'Đang tạo giọng đọc…',
  ready: 'Sẽ đọc lên loa trước khi phát',
  speaking: 'Đang đọc lên loa',
  done: 'Đã đọc xong',
  error: 'Giọng AI lỗi, không đọc được',
}

/** Lời nhắn dài hơn khung thì mờ dần ở đáy để admin biết là còn nữa trước khi quyết định bỏ qua. */
const MessageText = ({ children }) => {
  const ref = useRef(null)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    setLong(ref.current.scrollHeight > ref.current.clientHeight + 2)
  }, [children])
  return <q ref={ref} className={long ? 'is-long' : ''} tabIndex={long ? 0 : undefined}>{children}</q>
}

/** Thanh tua: kéo chỉ đổi con số, thả tay mới tua để YouTube không phải tải lại liên tục. */
const SeekBar = ({ position, duration, onSeek }) => {
  const [draft, setDraft] = useState(null)
  const draftRef = useRef(null)
  const value = Math.min(draft ?? position, duration || 0)

  const commit = () => {
    if (draftRef.current === null) return
    onSeek(draftRef.current)
    draftRef.current = null
    setDraft(null)
  }

  return (
    <div className='ad-seek'>
      <span className='ad-seek__time'>{formatDuration(value)}</span>
      <input
        type='range'
        className='ad-range'
        min={0}
        max={Math.max(1, Math.floor(duration))}
        step={1}
        value={Math.floor(value)}
        disabled={!duration}
        style={{ '--fill': `${duration ? (value / duration) * 100 : 0}%` }}
        aria-label='Tua bài hát'
        aria-valuetext={`${formatDuration(value)} trên ${formatDuration(duration)}`}
        onChange={(event) => {
          draftRef.current = Number(event.target.value)
          setDraft(draftRef.current)
        }}
        onPointerDown={() => window.addEventListener('pointerup', commit, { once: true })}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className='ad-seek__time'>{duration ? formatDuration(duration) : '--:--'}</span>
    </div>
  )
}

/**
 * Phần hiển thị của bàn phát. Bản lớn và bản thu gọn dùng chung một cây DOM, chỉ khác CSS,
 * để iframe YouTube (nguồn âm thanh) không bao giờ bị gắn lại khi admin đổi khu.
 */
const PlayerDeck = ({
  mini, song, video, playing, speaking, voice, position, duration, nextLoading, volume, style,
  onToggle, onNext, onSkipMessage, onSeek,
}) => {
  const name = song.addedBy?.displayName || song.addedBy?.username || 'Ẩn danh'
  const preparing = voice === 'preparing'
  const active = playing || speaking
  const state = speaking
    ? (preparing ? 'Đang tạo giọng đọc' : 'Đang đọc lời nhắn')
    : playing ? 'Đang phát' : preparing ? 'Đang tạo giọng đọc' : 'Đang dừng'
  const playLabel = speaking ? 'Dừng đọc lời nhắn' : playing ? 'Tạm dừng' : preparing ? 'Đang tạo giọng đọc, chờ một chút' : 'Phát'

  return (
    <section className={`ad-deck${mini ? ' is-mini' : ''}${active ? ' is-active' : ''}`} style={style} aria-label='Bàn phát'>
      <div className='ad-deck__video'>
        {video}
        {/* Chặn bấm thẳng vào YouTube để trạng thái phát luôn do bàn phát quản. */}
        <div className='ad-deck__shield' aria-hidden='true' onClick={() => { if (!preparing) onToggle() }} />
      </div>

      <div className='ad-deck__info'>
        <p className='ad-deck__state' role='status'>
          <span className='ad-deck__dot' aria-hidden='true' />
          {state}
        </p>
        <h2 className='ad-deck__title' title={song.title} aria-label={song.title}>{cleanTitle(song.title)}</h2>
        <p className='ad-deck__by'>
          <UserAvatar user={song.addedBy} name={name} size={26} />
          <span>{name}</span>
        </p>
        {song.message ? (
          <div className={`ad-deck__message is-${voice}`}>
            <span className='ad-deck__voice'>
              <Glyph name={voice === 'done' ? 'check' : 'voice'} size={14} weight={14} />
              {VOICE_TEXT[voice]}
            </span>
            <MessageText>{song.message}</MessageText>
          </div>
        ) : (
          <p className='ad-deck__nomsg'>
            {voice === 'error' ? 'Bài này không có lời nhắn. Giọng AI đang mất kết nối.' : 'Bài này không có lời nhắn.'}
          </p>
        )}
      </div>

      <SeekBar position={position} duration={duration} onSeek={onSeek} />

      <div className='ad-deck__bar'>
        <div className='ad-deck__controls'>
          <button
            type='button'
            className={`ad-play${preparing ? ' is-busy' : ''}`}
            onClick={onToggle}
            disabled={preparing && !speaking && !playing}
            aria-label={playLabel}
            aria-keyshortcuts='Space'
          >
            <Glyph name={active ? 'pause' : 'play'} size={mini ? 20 : 30} weight={active ? 17 : 12} />
          </button>
          <button type='button' className='ad-deckbtn' onClick={onNext} disabled={nextLoading} aria-keyshortcuts='N'>
            <Glyph name='next' size={17} weight={13} />
            {nextLoading ? 'Đang chuyển…' : 'Bài tiếp theo'}
          </button>
          {speaking && (
            <button type='button' className='ad-deckbtn ad-deckbtn--solid' onClick={onSkipMessage} aria-keyshortcuts='S'>
              <Glyph name='mute' size={17} weight={11} />
              Bỏ qua lời nhắn
            </button>
          )}
        </div>
        <div className='ad-volume'>
          <Tooltip title={volume.muted ? 'Bật tiếng' : 'Tắt tiếng'}>
            <button type='button' className='ad-deckicon' onClick={volume.toggleMute} aria-label={volume.muted ? 'Bật tiếng' : 'Tắt tiếng'} aria-keyshortcuts='M'>
              <Glyph name={volume.muted ? 'mute' : 'volume'} size={21} weight={10} />
            </button>
          </Tooltip>
          <input
            type='range'
            className='ad-range'
            min={0}
            max={100}
            step={5}
            value={volume.muted ? 0 : Math.round(volume.level * 100)}
            style={{ '--fill': `${volume.muted ? 0 : volume.level * 100}%` }}
            aria-label='Âm lượng'
            onChange={(event) => volume.setLevel(Number(event.target.value) / 100)}
          />
        </div>
      </div>
    </section>
  )
}

export default PlayerDeck
