import React, { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import viVN from 'antd/lib/locale/vi_VN'
import { AuthProvider } from './contexts/AuthContext'
import { PlaylistProvider } from './contexts/PlaylistContext'
import { ChohanProvider } from './contexts/ChohanContext'
import { WordChainProvider } from './contexts/WordChainContext'
import { RedLightProvider } from './contexts/RedLightContext'
import { LotteryProvider } from './contexts/LotteryContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { LuckyRainProvider } from './contexts/LuckyRainContext'
import LuckyRain from './components/LuckyRain/LuckyRain'
import ProtectedRoute from './components/ProtectedRoute'
import RouteFallback from './components/RouteFallback'
import ErrorBoundary from './components/ErrorBoundary'
import PageCrash from './components/PageCrash'
import NotFoundPage from './pages/NotFoundPage'
import AuthModal from './components/Auth/AuthModal'
import IceCityIntroProvider from './components/IceCity/IceCityIntroProvider'
import ThirteenRedirect from './components/Thirteen/ThirteenRedirect'
import { useTheme } from './contexts/ThemeContext'

const HomePage = lazy(() => import('./pages/HomePage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const CardGamesPage = lazy(() => import('./pages/CardGamesPage'))
const ThirteenPage = lazy(() => import('./pages/ThirteenPage'))
const XiangqiPage = lazy(() => import('./pages/XiangqiPage'))
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'))
const WerewolfPage = lazy(() => import('./pages/WerewolfPage'))
const JunglePage = lazy(() => import('./pages/JunglePage'))
const HallPage = lazy(() => import('./pages/HallPage'))
const DanceLabPage = lazy(() => import('./pages/DanceLabPage'))
const AuditionPage = lazy(() => import('./pages/AuditionPage'))
const TornadoKissEvent = lazy(() => import('./components/TornadoKissEvent'))
const LuckyRainPreview = import.meta.env.DEV ? lazy(() => import('./components/LuckyRain/LuckyRainPreview')) : null

const TORNADO_EVENT_START = Date.parse('2026-06-09T00:00:00Z')
const TORNADO_EVENT_END = Date.parse('2026-06-23T23:59:59Z')

// Expose socket URL globally so micro-frontends có thể dùng chung
if (typeof window !== 'undefined') {
  window.__SOCKET_URL__ = import.meta.env.VITE_SOCKET_URL
}

/** Một trang lỗi (hoặc tải file hỏng) thì hiện màn cứu hộ thay vì trắng trang; chuyển trang là tự thử lại. */
const PageGuard = ({ children }) => (
  <ErrorBoundary label='Trang' resetKey={useLocation().pathname} fallback={(props) => <PageCrash {...props} />}>
    {children}
  </ErrorBoundary>
)

function AppContent() {
  const { antdTheme } = useTheme()

  return (
    <ConfigProvider locale={viVN} theme={antdTheme}>
      <AuthProvider>
        <PlaylistProvider>
          <LuckyRainProvider>
          <ChohanProvider>
            <WordChainProvider>
              <RedLightProvider>
                <LotteryProvider>
                <Router>
                  <IceCityIntroProvider>
                  <PageGuard>
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      {import.meta.env.DEV && <Route path='/dev/lucky-rain' element={<LuckyRainPreview />} />}
                      <Route path='/' element={<HomePage />} />
                      <Route path='/card-games' element={<CardGamesPage />} />
                      <Route path='/card-games/thirteen' element={<ThirteenPage />} />
                      <Route path='/thirteen' element={<ThirteenRedirect />} />
                      <Route path='/login' element={<LoginPage initialMode='login' />} />
                      <Route path='/register' element={<LoginPage initialMode='register' />} />
                      <Route
                        path='/workspace'
                        element={
                          <ProtectedRoute>
                            <WorkspacePage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path='/xiangqi'
                        element={
                          <ProtectedRoute>
                            <XiangqiPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route path='/werewolf' element={<WerewolfPage />} />
                      {/* Ca trực bí mật đã tắt; file nguồn còn trong repo, link cũ đưa về trang chủ */}
                      <Route path='/secret-shift' element={<Navigate to='/' replace />} />
                      <Route path='/jungle' element={<JunglePage />} />
                      <Route path='/jungle/:gameId' element={<JunglePage />} />
                      <Route path='/hall' element={<HallPage />} />
                      <Route path='/dance-lab' element={<DanceLabPage />} />
                      <Route path='/audition' element={<AuditionPage />} />
                      <Route path='/audition/:roomId' element={<AuditionPage />} />
                      <Route
                        path='/admin'
                        element={
                          <ProtectedRoute adminOnly={true}>
                            <AdminPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route path='*' element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                  </PageGuard>
                  {/* Modal đăng nhập nhanh — cần nằm trong Router vì UserMenu dùng navigate */}
                  <AuthModal />
                  <ErrorBoundary label='Mưa lì xì'><LuckyRain /></ErrorBoundary>
                  </IceCityIntroProvider>
                </Router>
                </LotteryProvider>
              </RedLightProvider>
            </WordChainProvider>
          </ChohanProvider>
          </LuckyRainProvider>
        </PlaylistProvider>
      </AuthProvider>
    </ConfigProvider>
  )
}

function App() {
  const now = Date.now()
  const tornadoEventActive = now >= TORNADO_EVENT_START && now <= TORNADO_EVENT_END

  return (
    <ThemeProvider>
      <AppContent />
      {tornadoEventActive && (
        <Suspense fallback={null}>
          <TornadoKissEvent />
        </Suspense>
      )}
    </ThemeProvider>
  )
}

export default App
