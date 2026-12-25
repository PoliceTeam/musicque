import React from 'react'
import { Link } from 'react-router-dom'
import './hall-promo.css'

/** Lối vào Sảnh thiền, một hàng 52px trong góc Giải lao. */
export default function HallPromo() {
  return (
    <Link to='/hall' className='hall-promo' aria-label='Vào sảnh thiền'>
      <img className='hall-promo__art' src='/models/hall/home-banner-sm.webp' alt='' width={560} height={187} loading='lazy' decoding='async' />
      <strong className='hall-promo__title'>Sảnh thiền</strong>
      <span className='hall-promo__description'>Bình yên giữa ngày</span>
    </Link>
  )
}
