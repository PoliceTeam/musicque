import React from 'react'

// Cùng "cây bút" với Brand/Glyph.jsx (khung 100, đầu tròn) cho những hình bộ chung chưa có.
const ICONS = {
  smile: <><circle cx='50' cy='50' r='38' /><path d='M33 60 A20 20 0 0 0 67 60' /><circle cx='37' cy='40' r='6' fill='currentColor' stroke='none' /><circle cx='63' cy='40' r='6' fill='currentColor' stroke='none' /></>,
  image: <><path d='M24 16 H76 A10 10 0 0 1 86 26 V74 A10 10 0 0 1 76 84 H24 A10 10 0 0 1 14 74 V26 A10 10 0 0 1 24 16 Z' /><path d='M16 70 L40 48 L62 70 L72 60 L84 70' /><circle cx='64' cy='36' r='6' fill='currentColor' stroke='none' /></>,
  cloud: <path d='M30 78 H70 A18 18 0 0 0 74 42 A25 25 0 0 0 26 40 A19 19 0 0 0 30 78 Z' />,
  rain: <><path d='M30 60 H70 A17 17 0 0 0 73 27 A24 24 0 0 0 27 25 A18 18 0 0 0 30 60 Z' /><path d='M34 78 L30 88 M54 78 L50 88 M74 78 L70 88' /></>,
}

const PenIcon = ({ name, size = 20, weight = 10 }) => (
  <svg className='mq-glyph' width={size} height={size} viewBox='0 0 100 100' fill='none' stroke='currentColor' strokeWidth={weight} strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
    {ICONS[name] || null}
  </svg>
)

export default PenIcon
