import React from 'react'
import LotteryPanel from '../Lottery/LotteryPanel'
import ChohanPanel from '../Chohan/ChohanPanel'
import BilliardsPanel from '../Billiards/BilliardsPanel'
import '../../styles/play.css'

/** Góc cược ở sidebar: ba trò đặt Polite Coins, mỗi trò một hàng mở lớp phủ của chính nó. */
const BetCorner = () => (
  <section className='mq-card side-block' aria-labelledby='bet-corner-title'>
    <header className='side-block__head'>
      <h2 className='side-block__title' id='bet-corner-title'>Góc cược</h2>
    </header>
    <LotteryPanel />
    <ChohanPanel />
    <BilliardsPanel />
  </section>
)

export default BetCorner
