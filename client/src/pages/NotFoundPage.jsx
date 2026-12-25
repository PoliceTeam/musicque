import React from 'react'
import { Link } from 'react-router-dom'
import PoliteMark from '../components/Brand/PoliteMark'
import '../styles/shell.css'

/** Link cũ hoặc gõ nhầm địa chỉ: chỉ đường về thay vì để trang trắng. */
const NotFoundPage = () => (
  <div className='mq-crash'>
    <PoliteMark size={72} />
    <h1>Không có trang này</h1>
    <p>Link có thể đã cũ hoặc bị gõ nhầm. Hàng chờ nhạc vẫn ở trang chủ.</p>
    <div className='mq-crash__actions'>
      <Link to='/' className='mq-btn mq-btn--go'>Về trang chủ</Link>
    </div>
  </div>
)

export default NotFoundPage
