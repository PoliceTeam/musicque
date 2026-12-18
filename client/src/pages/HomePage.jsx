import React, { lazy, Suspense, useContext, useState, useEffect, useMemo } from 'react';
import { Tooltip } from 'antd';
import { MoonOutlined, SunOutlined, TrophyOutlined } from '@ant-design/icons';
import AddSongForm from '../components/Playlist/AddSongForm';
import PlaylistView from '../components/Playlist/PlaylistView';
import NowPlayingBar from '../components/Home/NowPlayingBar';
import LiveActivityFeed from '../components/Home/LiveActivityFeed';
import HallPromo from '../components/Home/HallPromo';
import WeatherHeader from '../components/Weather/WeatherHeader';
import UserMenu from '../components/Auth/UserMenu';
import { useHandoffEntry } from '../components/Auth/useHandoffEntry';
import { useIceCityIntroStatus } from '../components/IceCity/intro-context';
import CoreLaunchPopup from '../components/Core/CoreLaunchPopup';
import { useCoreLaunchQueue } from '../components/Core/useCoreLaunchQueue';
import CoreMembershipModal from '../components/Core/CoreMembershipModal';
import SidebarNav from '../components/Layout/SidebarNav';
import ChohanPanel from '../components/Chohan/ChohanPanel';
import BilliardsPanel from '../components/Billiards/BilliardsPanel';
import LotteryPanel from '../components/Lottery/LotteryPanel';
import IceCityPromo from '../components/IceCity/IceCityPromo';
import WordChainOverlay from '../components/WordChain/WordChainOverlay';
import RedLightOverlay from '../components/RedLight/RedLightOverlay';
import WerewolfLauncher from '../components/Werewolf/WerewolfLauncher';
import JungleLauncher from '../components/Jungle/JungleLauncher';
import AuditionLauncher from '../components/Audition/AuditionLauncher';
import ChatBox from '../components/Chat/ChatBox';
import TetCountdown from '../components/TetCountdown/TetCountdown';
import NationalDayBanner from '../components/NationalDay/NationalDayBanner';
import SeasonBanner from '../components/Season/SeasonBanner';
import SnowFall from '../components/Season/SnowFall';
import DailyIdiom from '../components/DailyIdiom/DailyIdiom';
import { PlaylistContext } from '../contexts/PlaylistContext';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { warmupTTS } from '../services/api';
import { defaultSnowOn, readSnowPref, snowPalette, writeSnowPref } from '../utils/season';
import '../components/WealthLeaderboard/wealth-leaderboard.css';

const ChibiOverlay = lazy(() => import('../components/Chibi/ChibiOverlay'))
const NesGame = lazy(() => import('../components/NesGame/NesGame'))
const WealthLeaderboardModal = lazy(
  () => import('../components/WealthLeaderboard/WealthLeaderboardModal'),
)
const NewsReaderModal = lazy(() => import('../components/News/NewsReaderModal'))
const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 14) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

const HomePage = () => {
  const farm = useHandoffEntry();
  const iceIntro = useIceCityIntroStatus();
  const { currentSession, currentSong } = useContext(PlaylistContext);
  const { user, displayName, authModal } = useAuth();
  const { isDark, toggleTheme, season } = useTheme();
  const [showNesGame, setShowNesGame] = useState(false);
  const [currentGame, setCurrentGame] = useState({ file: null, name: '' });
  const [showSnowEffect, setShowSnowEffect] = useState(() =>
    defaultSnowOn(season, readSnowPref()),
  );
  const [showChibi, setShowChibi] = useState(false);
  const [showWealthLeaderboard, setShowWealthLeaderboard] = useState(false);
  const [showNewsReader, setShowNewsReader] = useState(false);
  const [wordChainOpen, setWordChainOpen] = useState(false);
  const [redLightOpen, setRedLightOpen] = useState(false);
  const [redLightPreview, setRedLightPreview] = useState(false);
  const { open: coreLaunchOpen, dismiss: dismissCoreLaunch } = useCoreLaunchQueue(user, iceIntro.pending || Boolean(authModal));
  const [coreMembershipOpen, setCoreMembershipOpen] = useState(false);
  const snowColors = useMemo(() => snowPalette(season, isDark), [season, isDark]);

  const exploreCore = () => {
    dismissCoreLaunch()
    setCoreMembershipOpen(true)
  }

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    if (!new URLSearchParams(window.location.search).has('rlMock')) return undefined
    setRedLightPreview(true)
    setRedLightOpen(true)
    return undefined
  }, [])

  const openRedLight = (event) => {
    const useMock = import.meta.env.DEV && event?.shiftKey
    setRedLightPreview(Boolean(useMock))
    setRedLightOpen(true)
  }

  const closeRedLight = () => {
    setRedLightOpen(false)
    setRedLightPreview(false)
  }

  const handlePlayNesGame = (gameFile, gameName) => {
    setCurrentGame({ file: gameFile, name: gameName });
    setShowNesGame(true);
  };

  const handleCloseNesGame = () => {
    setShowNesGame(false);
    setCurrentGame({ file: null, name: '' });
  };

  useEffect(() => {
    const show = () => setShowChibi(true)

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(show, { timeout: 4000 })
      return () => window.cancelIdleCallback(idleId)
    }

    const timeoutId = window.setTimeout(show, 2500)
    return () => window.clearTimeout(timeoutId)
  }, [])

  useEffect(() => {
    if (sessionStorage.getItem('vieneuTTSWarmupStarted') === 'true') {
      return undefined;
    }

    const controller = new AbortController();
    let retryTimeoutId;

    const requestWarmup = (attempt = 0) => {
      warmupTTS({ signal: controller.signal })
        .then(() => {
          sessionStorage.setItem('vieneuTTSWarmupStarted', 'true');
        })
        .catch((error) => {
          if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') return;
          if (attempt < 1) {
            retryTimeoutId = window.setTimeout(() => requestWarmup(attempt + 1), 5000);
            return;
          }
          console.warn('[TTS] warmup request failed:', error.message);
        });
    };

    const timeoutId = window.setTimeout(() => requestWarmup(), 800);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(retryTimeoutId);
      controller.abort();
    };
  }, []);


  const hasPlayer = Boolean(currentSession && currentSong);

  return (
    <>
      {showSnowEffect && (
        <SnowFall isDark={isDark} festive={season === 'christmas'} palette={season === 'christmas' ? null : snowColors} />
      )}

      {showChibi && (
        <Suspense fallback={null}>
          <ChibiOverlay />
        </Suspense>
      )}

      <div className={`sp-shell${hasPlayer ? '' : ' sp-shell--no-player'}`}>
        {/* ── Sidebar ─────────────────────────────────────────────── */}
        <aside className="sp-sidebar">
          <SidebarNav>
            {/* Tin tức không còn chiếm cột phải; mở thẳng trình đọc tin như nút "Xem tất cả" cũ */}
            <div className="sp-nav sp-nav--extra">
              <button
                type="button"
                className={`sp-nav__item${showNewsReader ? ' sp-nav__item--active' : ''}`}
                onClick={() => setShowNewsReader(true)}
              >
                <span className="sp-nav__icon" aria-hidden="true">🌍</span> Thế giới có gì mới?
              </button>
            </div>
            {/* Easter egg gói gọn thành hàng icon để chừa chỗ cho form thêm bài */}
            <div className="sp-quicktoys">
              <Tooltip title="Contra">
                <button
                  type="button"
                  className="sp-quicktoys__btn"
                  aria-label="Chơi Contra"
                  onClick={() => handlePlayNesGame('/nes/contra.nes', 'Contra')}
                >
                  🎮
                </button>
              </Tooltip>
              <Tooltip title="Super Mario">
                <button
                  type="button"
                  className="sp-quicktoys__btn"
                  aria-label="Chơi Super Mario"
                  onClick={() => handlePlayNesGame('/nes/super_mario.nes', 'Super Mario')}
                >
                  🍄
                </button>
              </Tooltip>
              {farm.available('musicque-farm') && (
                <Tooltip title="ICE City">
                  <button
                    type="button"
                    className="sp-quicktoys__btn sp-quicktoys__btn--ice-city"
                    aria-label="Chơi ICE City"
                    onClick={() => farm.enter('musicque-farm')}
                  >
                    <img src="/brand/ice-city.webp" alt="" width={34} height={34} draggable={false} />
                  </button>
                </Tooltip>
              )}
              {currentSession && (
                <Tooltip title="Nối từ giành PCs">
                  <button
                    type="button"
                    className="sp-quicktoys__btn sp-quicktoys__btn--wordchain"
                    aria-label="Mở game nối từ"
                    onClick={() => setWordChainOpen(true)}
                  >
                    🔗
                  </button>
                </Tooltip>
              )}
              <Tooltip title={import.meta.env.DEV ? 'Đèn xanh, Đèn đỏ · Shift+click = mock UI' : 'Đèn xanh, Đèn đỏ'}>
                <button
                  type="button"
                  className={`sp-quicktoys__btn sp-quicktoys__btn--redlight${redLightOpen ? ' is-active' : ''}`}
                  aria-label="Mở Đèn xanh Đèn đỏ"
                  onClick={openRedLight}
                >
                  🚦
                </button>
              </Tooltip>
              <Tooltip title={showSnowEffect ? 'Tắt tuyết' : 'Bật tuyết'}>
                <button
                  type="button"
                  className={`sp-quicktoys__btn${showSnowEffect ? ' is-active' : ''}`}
                  aria-label="Bật/tắt hiệu ứng tuyết"
                  onClick={() => {
                    const next = !showSnowEffect;
                    if (season === 'christmas') writeSnowPref(next);
                    setShowSnowEffect(next);
                  }}
                >
                  ❄️
                </button>
              </Tooltip>
            </div>
          </SidebarNav>

          <HallPromo />
          <ChatBox className="chat-room--sidebar" />
        </aside>

        {/* ── Nội dung chính ──────────────────────────────────────── */}
        <main className="sp-main">
          <header className="sp-topbar">
            <h1 className="sp-topbar__greeting">
              {getGreeting()}
              {displayName ? `, ${displayName}` : ''}
            </h1>
            <div className="sp-topbar__actions">
              <WeatherHeader />
              <button
                type="button"
                className="wealth-trigger"
                onClick={() => setShowWealthLeaderboard(true)}
              >
                <TrophyOutlined />
                <span>Top đại phú</span>
              </button>
              <Tooltip title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}>
                <button
                  type="button"
                  className="sp-btn sp-btn--ghost sp-btn--icon"
                  onClick={toggleTheme}
                  aria-label="Đổi giao diện sáng/tối"
                >
                  {isDark ? <SunOutlined /> : <MoonOutlined />}
                </button>
              </Tooltip>
              <UserMenu />
            </div>
          </header>

          <div className="sp-main__stack">
            <NationalDayBanner />
            <SeasonBanner />
            <TetCountdown />
            <DailyIdiom />
            {/* Form thêm bài gộp vào đầu khung Hàng chờ; danh sách cuộn bên trong để lưới game luôn lộ ra */}
            <PlaylistView className="sp-queue" composer={<AddSongForm variant="inline" />} />
            {/* Thẻ game chuyển từ sidebar sang đây để sidebar còn chỗ cho Phòng chat */}
            <section className="sp-games" aria-label="Trò chơi">
              <IceCityPromo onPlay={() => farm.enter('musicque-farm')} playHref={!user ? '/farm' : undefined} />
              <AuditionLauncher />
              <WerewolfLauncher />
              <JungleLauncher />
            </section>
          </div>
        </main>

        {/* ── Cột phải ────────────────────────────────────────────── */}
        <aside className="sp-rail">
          <LotteryPanel />

          <ChohanPanel />

          <BilliardsPanel />

          <LiveActivityFeed className="sp-rail-activity" />
        </aside>

        <WordChainOverlay open={wordChainOpen} onClose={() => setWordChainOpen(false)} />

        <RedLightOverlay
          open={redLightOpen}
          preview={redLightPreview}
          onClose={closeRedLight}
        />

        {/* ── Thanh phát nhạc ─────────────────────────────────────── */}
        {hasPlayer && (
          <div className="sp-player">
            <NowPlayingBar />
          </div>
        )}
      </div>

      {showNesGame && currentGame.file && (
        <Suspense fallback={null}>
          <NesGame
            gameFile={currentGame.file}
            gameName={currentGame.name}
            onClose={handleCloseNesGame}
          />
        </Suspense>
      )}

      {showWealthLeaderboard && (
        <Suspense fallback={null}>
          <WealthLeaderboardModal
            open={showWealthLeaderboard}
            onClose={() => setShowWealthLeaderboard(false)}
          />
        </Suspense>
      )}

      {showNewsReader && (
        <Suspense fallback={null}>
          <NewsReaderModal
            open={showNewsReader}
            onClose={() => setShowNewsReader(false)}
            defaultTab="1"
          />
        </Suspense>
      )}

      <CoreLaunchPopup
        open={coreLaunchOpen}
        onClose={dismissCoreLaunch}
        onExplore={exploreCore}
      />
      <CoreMembershipModal
        open={coreMembershipOpen}
        onClose={() => setCoreMembershipOpen(false)}
      />
    </>
  );
};

export default HomePage;
