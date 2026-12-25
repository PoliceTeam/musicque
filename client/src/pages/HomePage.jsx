import React, { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { PlaylistContext } from '../contexts/PlaylistContext'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { warmupTTS } from '../services/api'
import { defaultSnowOn, readSnowPref, snowPalette, writeSnowPref } from '../utils/season'
import useAmbientColor from '../hooks/useAmbientColor'
import AppShell from '../components/Layout/AppShell'
import SidebarNav from '../components/Layout/SidebarNav'
import OrderBox from '../components/Order/OrderBox'
import Stage from '../components/Stage/Stage'
import EventsRow from '../components/Home/EventsRow'
import NowPlayingBar from '../components/Home/NowPlayingBar'
import PlaylistView from '../components/Playlist/PlaylistView'
import PlayArea from '../components/Play/PlayArea'
import BetCorner from '../components/Play/BetCorner'
import BreakCorner from '../components/Play/BreakCorner'
import ActivityPanel from '../components/Social/ActivityPanel'
import ChatCard from '../components/Social/ChatCard'
import SectionGuard from '../components/SectionGuard'
import SnowFall from '../components/Season/SnowFall'
import PetalFall from '../components/Season/PetalFall'
import WordChainOverlay from '../components/WordChain/WordChainOverlay'
import RedLightOverlay from '../components/RedLight/RedLightOverlay'
import { useHandoffEntry } from '../components/Auth/useHandoffEntry'
import '../styles/home.css'

const ChibiOverlay = lazy(() => import('../components/Chibi/ChibiOverlay'))
const NesGame = lazy(() => import('../components/NesGame/NesGame'))
const WealthLeaderboardModal = lazy(() => import('../components/WealthLeaderboard/WealthLeaderboardModal'))
const NewsReaderModal = lazy(() => import('../components/News/NewsReaderModal'))

const FRESH_MS = 6000

const useIdleFlag = () => {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const show = () => setReady(true)
    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(show, { timeout: 4000 })
      return () => window.cancelIdleCallback(idleId)
    }
    const timeoutId = window.setTimeout(show, 2500)
    return () => window.clearTimeout(timeoutId)
  }, [])
  return ready
}

const useTtsWarmup = () => {
  useEffect(() => {
    if (sessionStorage.getItem('vieneuTTSWarmupStarted') === 'true') return undefined

    const controller = new AbortController()
    let retryTimeoutId

    const requestWarmup = (attempt = 0) => {
      warmupTTS({ signal: controller.signal })
        .then(() => sessionStorage.setItem('vieneuTTSWarmupStarted', 'true'))
        .catch((error) => {
          if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') return
          if (attempt < 1) {
            retryTimeoutId = window.setTimeout(() => requestWarmup(attempt + 1), 5000)
            return
          }
          console.warn('[TTS] warmup request failed:', error.message)
        })
    }

    const timeoutId = window.setTimeout(() => requestWarmup(), 800)
    return () => {
      window.clearTimeout(timeoutId)
      window.clearTimeout(retryTimeoutId)
      controller.abort()
    }
  }, [])
}

/** true khi phần tử còn nằm trong khung nhìn (trình duyệt không hỗ trợ thì coi như còn). */
const useOnScreen = () => {
  const [node, setNode] = useState(null)
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    if (!node || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.12 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])
  return [setNode, node, onScreen]
}

const HomePage = () => {
  const farm = useHandoffEntry()
  const { currentSession, currentSong } = useContext(PlaylistContext)
  const { user } = useAuth()
  const { isDark, season } = useTheme()
  const ambient = useAmbientColor(currentSession ? currentSong?.youtubeId : null)
  const orderRef = useRef(null)
  const [stageRef, stageNode, stageOnScreen] = useOnScreen()
  const [freshId, setFreshId] = useState(null)
  const [hasNews, setHasNews] = useState(false)
  const [nesGame, setNesGame] = useState(null)
  const [snowOn, setSnowOn] = useState(() => defaultSnowOn(season, readSnowPref()))
  const [overlay, setOverlay] = useState(null) // 'news' | 'wealth' | 'wordchain' | 'redlight'
  const [redLightPreview, setRedLightPreview] = useState(false)
  const showChibi = useIdleFlag()
  const snowColors = useMemo(() => snowPalette(season, isDark), [season, isDark])
  useTtsWarmup()

  const closeOverlay = useCallback(() => {
    setOverlay(null)
    setRedLightPreview(false)
  }, [])

  // DEV: ?rlMock mở thẳng bản xem trước Đèn xanh đèn đỏ; Shift+bấm thẻ game cũng vậy.
  useEffect(() => {
    if (!import.meta.env.DEV || !new URLSearchParams(window.location.search).has('rlMock')) return
    setRedLightPreview(true)
    setOverlay('redlight')
  }, [])
  const openRedLight = (event) => {
    setRedLightPreview(Boolean(import.meta.env.DEV && event?.shiftKey))
    setOverlay('redlight')
  }

  useEffect(() => {
    if (!freshId) return undefined
    const timer = setTimeout(() => setFreshId(null), FRESH_MS)
    return () => clearTimeout(timer)
  }, [freshId])

  const toggleSnow = () => {
    const next = !snowOn
    if (defaultSnowOn(season, null)) writeSnowPref(next)
    setSnowOn(next)
  }

  const focusOrder = () => orderRef.current?.focus()

  return (
    <>
      {snowOn && (
        <SectionGuard name='Tuyết' quiet>
          {season === 'tet'
            ? <PetalFall isDark={isDark} />
            : <SnowFall isDark={isDark} festive={season === 'christmas'} palette={season === 'christmas' ? null : snowColors} />}
        </SectionGuard>
      )}

      <AppShell
        className='mq-home'
        style={ambient}
        center={<SectionGuard name='Ô order'><OrderBox ref={orderRef} onAdded={setFreshId} tour /></SectionGuard>}
        sidebar={(
          <>
            <SidebarNav
              actions={[
                { key: 'news', glyph: 'news', label: 'Thế giới có gì mới?', onClick: () => setOverlay('news'), active: overlay === 'news' },
                { key: 'wealth', glyph: 'trophy', label: 'Top đại phú', onClick: () => setOverlay('wealth'), active: overlay === 'wealth' },
              ]}
            />
            <SectionGuard name='Góc cược'><BetCorner /></SectionGuard>
            <SectionGuard name='Góc giải lao'>
              <BreakCorner onPlayNes={(file, name) => setNesGame({ file, name })} snowOn={snowOn} onToggleSnow={toggleSnow} petals={season === 'tet'} />
            </SectionGuard>
            <SectionGuard name='Trò chuyện'><ChatCard /></SectionGuard>
          </>
        )}
        panel={<SectionGuard name='Hoạt động'><ActivityPanel onNews={setHasNews} /></SectionGuard>}
        panelLabel='Hoạt động'
        panelBadge={hasNews ? 1 : 0}
        player={(
          <SectionGuard name='Thanh phát' quiet>
            <NowPlayingBar visible={!stageOnScreen} onBackToStage={() => stageNode?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
          </SectionGuard>
        )}
      >
        <div className='mq-stack'>
          <div className='mq-home__stage'>
            <SectionGuard name='Sân khấu'><Stage ref={stageRef} onOrder={focusOrder} /></SectionGuard>
            {/* Đôi linh vật nhảy ngay trên sân khấu; để ngoài Stage nên đổi bài không phải dựng lại khung 3D. */}
            {showChibi && <Suspense fallback={null}><ChibiOverlay /></Suspense>}
          </div>
          <SectionGuard name='Dải sự kiện'><EventsRow /></SectionGuard>
          <div className='mq-home__floor'>
            <div className='mq-home__queue'><SectionGuard name='Hàng chờ'><PlaylistView freshId={freshId} onOrder={focusOrder} /></SectionGuard></div>
            <div className='mq-home__play'>
              <SectionGuard name='Khu vui chơi'>
                <PlayArea
                  iceCity={{ onPlay: () => farm.enter('musicque-farm'), href: user ? undefined : '/farm' }}
                  wordChain={{ open: Boolean(currentSession), onClick: () => setOverlay('wordchain') }}
                  redLight={{ onClick: openRedLight }}
                />
              </SectionGuard>
            </div>
          </div>
        </div>
      </AppShell>

      <SectionGuard name='Nối từ'><WordChainOverlay open={overlay === 'wordchain'} onClose={closeOverlay} /></SectionGuard>
      <SectionGuard name='Đèn xanh đèn đỏ'><RedLightOverlay open={overlay === 'redlight'} preview={redLightPreview} onClose={closeOverlay} /></SectionGuard>
      <SectionGuard key={overlay || nesGame?.file || 'none'} name='Cửa sổ' quiet>
        {nesGame && <Suspense fallback={null}><NesGame gameFile={nesGame.file} gameName={nesGame.name} onClose={() => setNesGame(null)} /></Suspense>}
        {overlay === 'wealth' && <Suspense fallback={null}><WealthLeaderboardModal open onClose={closeOverlay} /></Suspense>}
        {overlay === 'news' && <Suspense fallback={null}><NewsReaderModal open onClose={closeOverlay} defaultTab='1' /></Suspense>}
      </SectionGuard>
    </>
  )
}

export default HomePage
