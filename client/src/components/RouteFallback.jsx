import React from 'react'
import PoliteMark from './Brand/PoliteMark'
import '../styles/auth.css'

/** Màn chờ khi tải trang: dấu hiệu Politetech, chấm bốn góc nảy lần lượt theo nhịp 4 phách. */
const RouteFallback = () => (
  <div className='mq-loading' role='status'>
    <PoliteMark size={56} />
    <span className='mq-sr'>Đang tải trang</span>
  </div>
)

export default RouteFallback
