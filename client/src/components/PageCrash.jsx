import React from 'react'
import PoliteMark from './Brand/PoliteMark'
import '../styles/auth.css'
import '../styles/shell.css'

// Sau một lần deploy, tab đang mở có thể xin file cũ không còn trên máy chủ: chỉ cần tải lại là xong.
const isStaleChunk = (error) => /dynamically imported module|module script failed|Loading chunk/i.test(error?.message || '')

/** Lưới đỡ cuối cùng khi cả một trang lỗi: nói rõ chuyện gì xảy ra và đưa hai lối thoát. */
const PageCrash = ({ error, retry }) => (
  <div className='mq-crash' role='alert'>
    <PoliteMark size={72} />
    <h1>{isStaleChunk(error) ? 'Musicque vừa có bản mới' : 'Trang này vừa vấp nhịp'}</h1>
    <p>{isStaleChunk(error) ? 'Tải lại trang để dùng bản mới nhất.' : 'Nhạc và hàng chờ của cả phòng không bị ảnh hưởng. Tải lại trang hoặc về trang chủ để tiếp tục.'}</p>
    <div className='mq-crash__actions'>
      <button type='button' className='mq-btn mq-btn--go' onClick={() => window.location.reload()}>Tải lại trang</button>
      {window.location.pathname === '/'
        ? <button type='button' className='mq-btn' onClick={retry}>Thử lại</button>
        : <button type='button' className='mq-btn' onClick={() => window.location.assign('/')}>Về trang chủ</button>}
    </div>
  </div>
)

export default PageCrash
