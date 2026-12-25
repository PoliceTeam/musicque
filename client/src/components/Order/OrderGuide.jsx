import React from 'react'
import Glyph from '../Brand/Glyph'
import './order-tour.css'

const STEPS = ['Tìm bài', 'Chọn bài', 'Gửi']

/** Thanh chỉ dẫn trên đầu bảng order, đi theo đúng việc người dùng đang làm. */
const OrderGuide = ({ step, text, onHide }) => (
  <div className='mq-guide'>
    <ol className='mq-guide__steps' aria-label='Ba bước order'>
      {STEPS.map((label, index) => {
        const number = index + 1
        return (
          <li key={label} className={number === step ? 'is-now' : number < step ? 'is-past' : undefined} aria-current={number === step ? 'step' : undefined}>
            <i aria-hidden='true'>{number < step ? <Glyph name='check' size={11} weight={18} /> : number}</i>{label}
          </li>
        )
      })}
    </ol>
    <button type='button' className='mq-guide__hide' onMouseDown={(event) => event.preventDefault()} onClick={onHide}>Ẩn hướng dẫn</button>
    <p role='status'>{text}</p>
  </div>
)

export default OrderGuide
