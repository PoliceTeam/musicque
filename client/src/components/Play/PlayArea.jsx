import React, { useContext } from 'react'
import IceCityPromo from '../IceCity/IceCityPromo'
import AuditionLauncher from '../Audition/AuditionLauncher'
import WerewolfLauncher from '../Werewolf/WerewolfLauncher'
import JungleLauncher from '../Jungle/JungleLauncher'
import { WordChainContext } from '../../contexts/WordChainContext'
import { RedLightContext } from '../../contexts/RedLightContext'
import { STATUS } from '../../utils/redLight'
import PlayTile from './PlayTile'
import '../../styles/play.css'

const NEEDS_SESSION = { tone: 'idle', text: 'Mở khi có phiên nhạc' }

const wordChainStatus = (open, round) => {
  if (!open) return NEEDS_SESSION
  if (round?.status === 'playing' && round.currentPhrase) return { tone: 'live', text: `Đang nối: ${round.currentPhrase}` }
  return { tone: 'idle', text: 'Nối tiếng cuối, giành PC' }
}

const redLightStatus = (state) => {
  if (state && !state.active) return NEEDS_SESSION
  if ([STATUS.COUNTDOWN, STATUS.PLAYING].includes(state?.status)) return { tone: 'live', text: `Đang chạy · ${state.round?.players?.length || state.lobbyCount} người` }
  if (state?.lobbyCount > 0) {
    const missing = Math.max(0, (state.config?.minPlayers || 0) - state.lobbyCount)
    return { tone: 'waiting', text: missing ? `${state.lobbyCount} người chờ · thiếu ${missing}` : `${state.lobbyCount} người chờ · sắp chơi!` }
  }
  return { tone: 'idle', text: 'Chạy khi xanh, đứng khi đỏ' }
}

const WordChips = () => (
  <span className='play-words'>
    <span>âm nhạc</span>
    <span>nhạc sĩ</span>
  </span>
)

const TrafficLight = () => (
  <svg className='play-traffic' viewBox='0 0 60 140'>
    <rect width='60' height='140' rx='18' fill='var(--box)' />
    <circle cx='30' cy='28' r='17' fill='var(--pt-red)' />
    <circle cx='30' cy='70' r='17' fill='var(--pt-yellow)' />
    <circle cx='30' cy='112' r='17' fill='var(--pt-green)' />
  </svg>
)

/** Khu vui chơi ở cột giữa trang chủ: bốn thẻ lớn vào trang riêng, hai thẻ nhỏ mở lớp phủ ngay tại chỗ. */
const PlayArea = ({ iceCity = {}, wordChain = {}, redLight = {} }) => {
  // Đọc thẳng context (có thể null) để khu này vẫn vẽ được ở nơi không bọc provider của hai trò.
  const wordChainRound = useContext(WordChainContext)?.round
  const redLightState = useContext(RedLightContext)?.state

  return (
    <section className='mq-card play-area' aria-labelledby='play-area-title'>
      <header className='mq-head'>
        <h2 className='mq-head__title' id='play-area-title'>Khu vui chơi</h2>
      </header>
      <div className='play-grid'>
        <IceCityPromo onPlay={iceCity.onPlay} playHref={iceCity.href} />
        <AuditionLauncher />
        <WerewolfLauncher />
        <JungleLauncher />
        <div className='play-grid__small'>
          <PlayTile
            small
            color='sky'
            name='Nối từ'
            label='Mở game nối từ'
            status={wordChainStatus(wordChain.open, wordChainRound)}
            art={<WordChips />}
            disabled={!wordChain.open}
            onClick={wordChain.onClick}
          />
          <PlayTile
            small
            color='sun'
            name='Đèn xanh, Đèn đỏ'
            label='Mở Đèn xanh Đèn đỏ'
            status={redLightStatus(redLightState)}
            art={<TrafficLight />}
            onClick={redLight.onClick}
          />
        </div>
      </div>
    </section>
  )
}

export default PlayArea
