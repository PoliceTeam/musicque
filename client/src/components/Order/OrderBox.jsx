import React, { forwardRef, useCallback, useContext, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { useAuth } from '../../contexts/AuthContext'
import { getSongLibrary, previewSong, searchYouTube } from '../../services/api'
import { cleanTitle, parseYouTubeId, watchUrl } from '../../utils/youtubeLink'
import { formatDuration } from '../../utils/queue'
import Glyph from '../Brand/Glyph'
import PoliteMark from '../Brand/PoliteMark'
import SongArt from '../Brand/SongArt'
import { guideFor } from '../../utils/orderTour'
import ComposeSong from './ComposeSong'
import OrderGuide from './OrderGuide'
import OrderIntro from './OrderIntro'
import useOrderTour from './useOrderTour'
import './order.css'

const isTyping = (target) => Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'))
const isCanceled = (error) => error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError'

const songMeta = (item) => [
  item.channel,
  item.playCount > 1 ? `đã order ${item.playCount} lần` : null,
].filter(Boolean).join(' · ')

const ResultRow = ({ item, id, active, onPick, onHover }) => (
  <li
    id={id}
    role='option'
    aria-selected={active}
    className={`mq-result${active ? ' is-active' : ''}${item.inQueue ? ' is-queued' : ''}`}
    onMouseMove={onHover}
    onMouseDown={(event) => event.preventDefault()}
    onClick={() => onPick(item)}
  >
    <SongArt youtubeId={item.youtubeId} className='mq-result__art' />
    <span className='mq-result__meta'>
      <span className='mq-result__title' title={item.title}>{cleanTitle(item.title)}</span>
      <span className='mq-result__sub'>{item.inQueue ? 'Đang ở hàng chờ' : songMeta(item)}</span>
    </span>
    {item.duration > 0 && <span className='mq-result__time'>{formatDuration(item.duration)}</span>}
    <span className='mq-result__add' aria-hidden='true'><Glyph name={item.inQueue ? 'check' : 'plus'} size={15} weight={15} /></span>
  </li>
)

/**
 * Ô order nhạc ở giữa topbar: dán link (ở bất cứ đâu trên trang) hoặc gõ tên bài.
 * `tour`: bật hướng dẫn cho người mới (đèn chiếu một lần, rồi chỉ dẫn từng bước tới bài đầu tiên).
 * Gõ → lọc thư viện bài team từng order (tức thì). Enter → tìm trên YouTube (tốn quota nên không gọi theo từng phím).
 */
const OrderBox = forwardRef(function OrderBox({ onAdded, tour: tourEnabled = false }, ref) {
  const { addSong, currentSession, currentSong, playlist } = useContext(PlaylistContext)
  const { isAuthenticated, requireAuth } = useAuth()
  const listId = useId()
  const rootRef = useRef(null)
  const fieldRef = useRef(null)
  const inputRef = useRef(null)
  const previewRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [library, setLibrary] = useState(null)
  const [youtube, setYoutube] = useState(null) // { query, items, loading, error }
  const [active, setActive] = useState(-1)
  const [song, setSong] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const tour = useOrderTour(tourEnabled, open)

  const trimmed = query.trim()
  const showYouTube = youtube && youtube.query === trimmed

  const items = useMemo(() => {
    const local = library?.items || []
    if (!showYouTube) return local
    const known = new Set(local.map((item) => item.youtubeId))
    return [...local, ...(youtube.items || []).filter((item) => !known.has(item.youtubeId))]
  }, [library, showYouTube, youtube])
  const localCount = library?.items?.length || 0

  const focus = useCallback(() => {
    setOpen(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [])
  useImperativeHandle(ref, () => ({ focus }), [focus])

  const close = useCallback(() => {
    setOpen(false)
    setActive(-1)
    inputRef.current?.blur()
  }, [])

  const reset = useCallback(() => {
    previewRef.current?.abort()
    setSong(null)
    setQuery('')
    setYoutube(null)
    setActive(-1)
  }, [])

  const pick = useCallback((item) => {
    setSong({ ...item })
    setOpen(true)
  }, [])

  // Link: hiện ảnh ngay từ id, tên và thời lượng về sau.
  const pickLink = useCallback((youtubeId) => {
    previewRef.current?.abort()
    setOpen(true)
    setSong({ youtubeId, title: '', loading: isAuthenticated })
    if (!isAuthenticated) return
    const controller = new AbortController()
    previewRef.current = controller
    previewSong(watchUrl(youtubeId), { signal: controller.signal })
      .then(({ data }) => setSong({ ...data, youtubeId }))
      .catch((error) => {
        if (isCanceled(error)) return
        setSong({ youtubeId, title: '', error: error.response?.status === 400 ? error.response.data?.message : null })
      })
  }, [isAuthenticated])

  const changeQuery = (value) => {
    setQuery(value)
    setActive(-1)
    const youtubeId = parseYouTubeId(value)
    if (youtubeId) pickLink(youtubeId)
  }

  useEffect(() => {
    if (!open || song) return undefined
    const controller = new AbortController()
    const timer = setTimeout(() => {
      getSongLibrary(trimmed, trimmed ? 6 : 20, { signal: controller.signal })
        .then(({ data }) => {
          const found = data.items || []
          // Gợi ý khi chưa gõ gì: bài đang ở hàng chờ không order thêm được nên bỏ ra.
          setLibrary({ query: trimmed, items: trimmed ? found : found.filter((item) => !item.inQueue).slice(0, 8) })
        })
        .catch((error) => { if (!isCanceled(error)) setLibrary({ query: trimmed, items: [] }) })
    }, trimmed ? 160 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, song, trimmed])

  const runSearch = async () => {
    if (trimmed.length < 2) return
    if (!requireAuth('Đăng nhập để tìm bài trên YouTube.')) return
    setYoutube({ query: trimmed, items: [], loading: true })
    try {
      const { data } = await searchYouTube(trimmed)
      setYoutube({ query: trimmed, items: data.items || [] })
    } catch (error) {
      setYoutube({ query: trimmed, items: [], error: error.response?.data?.message || 'Chưa tìm được trên YouTube. Dán thẳng link bài hát vẫn order được.' })
    }
  }

  // Phím tắt "/" và Ctrl/⌘ K; dán link YouTube ở bất cứ đâu ngoài ô nhập là vào thẳng bước gửi.
  useEffect(() => {
    const onKey = (event) => {
      const combo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      if (combo || (event.key === '/' && !isTyping(event.target))) {
        event.preventDefault()
        focus()
      }
    }
    const onPaste = (event) => {
      if (isTyping(event.target)) return
      const youtubeId = parseYouTubeId(event.clipboardData?.getData('text'))
      if (youtubeId) {
        event.preventDefault()
        pickLink(youtubeId)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('paste', onPaste)
    }
  }, [focus, pickLink])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => { if (!rootRef.current?.contains(event.target) && !event.target.closest?.('.ant-modal-root')) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (query) reset()
      else close()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!items.length) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => (current + step + items.length + (current < 0 && step < 0 ? 1 : 0)) % items.length)
      return
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (active >= 0 && items[active]) pick(items[active])
      else if (trimmed) runSearch()
    }
  }

  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, listId])

  const submit = async (text) => {
    if (!requireAuth('Đăng nhập để gửi bài này vào hàng chờ.')) return
    setSubmitting(true)
    const added = await addSong(watchUrl(song.youtubeId), text)
    setSubmitting(false)
    if (!added) return
    const { youtubeId } = song
    reset()
    close()
    if (tour.guiding) tour.finish()
    onAdded?.(youtubeId)
  }

  const guide = tour.guiding && guideFor({
    song,
    blocked: Boolean(song && (song.inQueue || song.error || song.embeddable === false || [currentSong, ...(playlist || [])].some((item) => item?.youtubeId === song.youtubeId))),
    hasSession: Boolean(currentSession),
    query: trimmed,
    localCount,
    youtube: showYouTube ? youtube : null,
  })

  const row = (item, index) => (
    <ResultRow key={item.youtubeId} id={`${listId}-${index}`} item={item} active={index === active} onPick={pick} onHover={() => setActive(index)} />
  )

  return (
    <div className={`mq-order${open ? ' is-open' : ''}`} ref={rootRef}>
      <div className='mq-order__field' ref={fieldRef}>
        <Glyph name='search' size={20} weight={11} />
        <input
          ref={inputRef}
          type='text'
          role='combobox'
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label='Order nhạc: dán link YouTube hoặc gõ tên bài'
          placeholder='Dán link YouTube hoặc gõ tên bài để order'
          value={query}
          maxLength={300}
          autoComplete='off'
          spellCheck={false}
          onFocus={() => setOpen(true)}
          onChange={(event) => { if (song) setSong(null); changeQuery(event.target.value) }}
          onKeyDown={onKeyDown}
        />
        {query
          ? <button type='button' className='mq-order__clear' aria-label='Xoá nội dung' onClick={() => { reset(); focus() }}><Glyph name='close' size={14} weight={14} /></button>
          : <kbd className='mq-order__key'>/</kbd>}
      </div>

      {tour.introOpen && <OrderIntro targetRef={fieldRef} onTry={focus} onLater={tour.toGuide} />}

      {open && (
        <div className='mq-order__panel'>
          {guide && <OrderGuide {...guide} onHide={tour.finish} />}
          {song ? (
            <ComposeSong song={song} hasSession={Boolean(currentSession)} submitting={submitting} onSubmit={submit} onBack={() => { setSong(null); if (parseYouTubeId(query)) setQuery(''); focus() }} />
          ) : (
            <>
              <div className='mq-order__scroll'>
                {localCount > 0 && <p className='mq-order__group'>{trimmed ? 'Team đã từng order' : 'Team hay nghe'}</p>}
                <ul id={listId} role='listbox' aria-label='Kết quả'>
                  {items.slice(0, localCount).map(row)}
                  {showYouTube && items.length > localCount && <li className='mq-order__group' role='presentation'>Trên YouTube</li>}
                  {items.slice(localCount).map((item, i) => row(item, localCount + i))}
                </ul>
                {showYouTube && youtube.loading && <p className='mq-order__note' role='status'><PoliteMark size={18} className='is-spinning' /> Đang tìm trên YouTube…</p>}
                {showYouTube && youtube.error && <p className='mq-order__note is-error' role='alert'>{youtube.error}</p>}
                {showYouTube && !youtube.loading && !youtube.error && !youtube.items.length && <p className='mq-order__note'>YouTube không có kết quả cho “{trimmed}”.</p>}
                {!trimmed && library && !localCount && (
                  <div className='mq-empty'><PoliteMark size={44} /><strong>Dán link YouTube vào đây</strong><span>Hoặc gõ tên bài rồi nhấn Enter để tìm.</span></div>
                )}
              </div>
              {trimmed.length >= 2 && !showYouTube && (
                <button type='button' className='mq-order__search' onMouseDown={(event) => event.preventDefault()} onClick={runSearch}>
                  <Glyph name='search' size={17} weight={12} />
                  <span>Tìm “{trimmed}” trên YouTube</span>
                  <kbd>Enter</kbd>
                </button>
              )}
              {!trimmed && localCount > 0 && (
                <div className='mq-order__tip'>
                  <span>Có link sẵn? Nhấn Ctrl V ở bất cứ đâu trên trang này.</span>
                  {tour.canReplay && <button type='button' onMouseDown={(event) => event.preventDefault()} onClick={tour.toGuide}>Xem hướng dẫn</button>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
})

export default OrderBox
