import React, { useContext, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AppShell from '../components/Layout/AppShell'
import SidebarNav from '../components/Layout/SidebarNav'
import Glyph from '../components/Brand/Glyph'
import AdminQueue from '../components/Admin/AdminQueue'
import CoinEconomyPanel from '../components/Admin/CoinEconomyPanel'
import IdiomManager from '../components/Admin/IdiomManager'
import SessionManager, { SessionStart } from '../components/Admin/SessionManager'
import SessionStats from '../components/Admin/SessionStats'
import WerewolfSettings from '../components/Admin/WerewolfSettings'
import { useNow, useSessionOverview, useVoiceDown } from '../components/Admin/adminHooks'
import { SHORTCUTS } from '../components/Admin/playerSettings'
import SectionGuard from '../components/SectionGuard'
import ChatCard from '../components/Social/ChatCard'
import LiveActivityFeed from '../components/Home/LiveActivityFeed'
import MusicPlayer from '../components/Player/MusicPlayer'
import { PlaylistContext } from '../contexts/PlaylistContext'
import { DEFAULT_SONG_SECONDS, formatSpan, totalSeconds } from '../utils/queue'
import '../styles/admin.css'

const AREAS = [
  { key: 'play', label: 'Phát nhạc', glyph: 'music' },
  { key: 'economy', label: 'Kinh tế PC', glyph: 'activity' },
  { key: 'content', label: 'Nội dung', glyph: 'quote' },
  { key: 'games', label: 'Trò chơi', glyph: 'gamepad' },
]

/** Thanh tab dùng được bằng phím mũi tên, Home, End. */
const Tabs = ({ items, value, onChange, label, className, idPrefix }) => {
  const listRef = useRef(null)

  const onKeyDown = (event) => {
    const index = items.findIndex((item) => item.key === value)
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const next = (target + items.length) % items.length
    onChange(items[next].key)
    listRef.current.children[next].focus()
  }

  return (
    <div ref={listRef} className={className} role='tablist' aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item) => (
        <button
          key={item.key}
          type='button'
          role='tab'
          id={`${idPrefix}-tab-${item.key}`}
          aria-selected={item.key === value}
          aria-controls={`${idPrefix}-panel-${item.key}`}
          tabIndex={item.key === value ? 0 : -1}
          onClick={() => onChange(item.key)}
        >
          {item.glyph && <Glyph name={item.glyph} size={17} weight={11} />}
          {item.label}
          {item.count > 0 && <span className='ad-count'>{item.count}</span>}
        </button>
      ))}
    </div>
  )
}

const Shortcuts = () => (
  <section className='mq-card ad-keys' aria-label='Phím tắt'>
    <h2>Phím tắt</h2>
    <dl>
      {SHORTCUTS.map(([key, text]) => (
        <div key={key}><dt><kbd>{key}</kbd></dt><dd>{text}</dd></div>
      ))}
    </dl>
  </section>
)

const AdminPage = () => {
  const { playlist = [], currentSession, currentSong, loading } = useContext(PlaylistContext)
  const [params, setParams] = useSearchParams()
  const [rail, setRail] = useState('queue')
  const [report, setReport] = useState(null)
  useNow() // vẽ lại định kỳ để đồng hồ phiên và giờ dự kiến không đứng im khi nhạc dừng
  const now = Date.now()
  const voiceDown = useVoiceDown()

  const area = AREAS.some((item) => item.key === params.get('tab')) ? params.get('tab') : 'play'
  const setArea = (key) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (key === 'play') next.delete('tab')
      else next.set('tab', key)
      return next
    }, { replace: true })

  const sessionId = currentSession?._id || null
  const overview = useSessionOverview(sessionId, `${currentSong?._id}|${playlist.map((song) => `${song._id}:${song.rankScore}`).join()}`)

  const seconds = totalSeconds(playlist)
  const playing = report && report.songId === currentSong?._id ? report : null
  const songSeconds = playing?.duration || currentSong?.duration || DEFAULT_SONG_SECONDS
  const currentRemaining = currentSong ? Math.max(0, songSeconds - (playing?.position || 0)) : 0
  const queueEndsAt = playlist.length ? now + (currentRemaining + seconds) * 1000 : null

  return (
    <AppShell
      layoutKey='admin'
      className='ad-shell'
      subtitle='Bảng điều khiển'
      center={<Tabs items={AREAS} value={area} onChange={setArea} label='Khu quản trị' className='ad-tabs' idPrefix='area' />}
      sidebar={(
        <>
          <SidebarNav />
          {(currentSession || !loading) && (
            <SectionGuard name='Khối phiên'>
              <SessionManager
                now={now}
                autoEndAt={overview?.autoEndAt}
                queueCount={playlist.length}
                queueEndsAt={queueEndsAt}
                showStart={area !== 'play'}
              />
            </SectionGuard>
          )}
          {currentSession && <Shortcuts />}
          <SectionGuard name='Trò chuyện'><ChatCard /></SectionGuard>
        </>
      )}
      panelLabel='Hàng chờ'
      panelGlyph='music'
      panel={(
        <section className='mq-card ad-rail'>
          <Tabs
            items={[
              { key: 'queue', label: 'Hàng chờ', count: playlist.length },
              { key: 'activity', label: 'Hoạt động' },
            ]}
            value={rail}
            onChange={setRail}
            label='Cột phải'
            className='ad-rail__tabs'
            idPrefix='rail'
          />
          <div role='tabpanel' id='rail-panel-queue' aria-labelledby='rail-tab-queue' className='ad-rail__body' hidden={rail !== 'queue'}>
            {playlist.length > 0 && <p className='ad-rail__sum'>{formatSpan(seconds)} nhạc, giờ bên dưới là giờ phát dự kiến</p>}
            <SectionGuard name='Hàng chờ'><AdminQueue now={now} currentRemaining={currentRemaining} /></SectionGuard>
          </div>
          {/* Giữ mount: hoạt động chỉ đến qua socket, gỡ ra là mất lịch sử. */}
          <div role='tabpanel' id='rail-panel-activity' aria-labelledby='rail-tab-activity' className='ad-rail__body' hidden={rail !== 'activity'}>
            <SectionGuard name='Hoạt động'><LiveActivityFeed embedded /></SectionGuard>
          </div>
        </section>
      )}
      // Nằm ở ô player của khung nên đổi khu chỉ là đổi ô lưới, iframe YouTube không bị gắn lại.
      player={<SectionGuard name='Bàn phát nhạc'><MusicPlayer mini={area !== 'play'} voiceDown={voiceDown} onReport={setReport} /></SectionGuard>}
    >
      <div role='tabpanel' id={`area-panel-${area}`} aria-labelledby={`area-tab-${area}`} className={`ad-area ad-area--${area}`}>
        <SectionGuard key={area} name='Khu này'>
          {area === 'play' && (currentSession
            ? <SessionStats overview={overview} playlist={playlist} queueEndsAt={queueEndsAt} />
            : !loading && <SessionStart />)}
          {area === 'economy' && <CoinEconomyPanel />}
          {area === 'content' && <IdiomManager />}
          {area === 'games' && <WerewolfSettings />}
        </SectionGuard>
      </div>
    </AppShell>
  )
}

export default AdminPage
