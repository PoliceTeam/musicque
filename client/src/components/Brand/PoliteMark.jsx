import React from 'react'
import './brand.css'

// Một phần tư dấu hiệu Politetech (politetech-mark.svg): khuỷu quay vào tâm, chấm ở góc ngoài.
const Quarter = ({ index }) => (
  <svg className={`mq-mark__q mq-mark__q--${index}`} viewBox='0 0 44 44' aria-hidden='true'>
    <path d='M36 8 L36 36 L8 36' fill='none' stroke='currentColor' strokeWidth='16' strokeLinecap='round' strokeLinejoin='round' />
    <circle cx='8' cy='8' r='8' fill='currentColor' />
  </svg>
)

/**
 * Dấu hiệu Politetech tách được làm bốn mảnh.
 * - Không có children: vẽ logo đứng yên.
 * - Có children (ảnh bài hát): `open` bung bốn ngoặc ra bốn góc ảnh, `open=false` chụm lại thành logo.
 */
const PoliteMark = ({ size = 28, open = false, beating = false, className = '', children }) => {
  if (!children) {
    return (
      <span className={`mq-mark ${className}`.trim()} style={{ '--mark': `${size}px` }} aria-hidden='true'>
        {[0, 1, 2, 3].map((i) => <Quarter key={i} index={i} />)}
      </span>
    )
  }

  return (
    <div
      className={`mq-frame${open ? ' is-open' : ''}${beating ? ' is-beating' : ''} ${className}`.trim()}
      style={{ '--art': `${size}px` }}
    >
      <div className='mq-frame__art'>{children}</div>
      {[0, 1, 2, 3].map((i) => <Quarter key={i} index={i} />)}
    </div>
  )
}

export default PoliteMark
