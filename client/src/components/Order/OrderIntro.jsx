import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Glyph from '../Brand/Glyph'
import './order-tour.css'

const STEPS = [
  { title: 'Gõ tên bài', text: 'Nhấn Enter để tìm trên YouTube.', art: <span className='mq-intro__field'><Glyph name='search' size={13} weight={13} /><i /></span> },
  { title: 'Chọn bài', text: 'Bấm vào đúng bài bạn muốn nghe.', art: <span className='mq-intro__rows'><i /><i /><i /></span> },
  { title: 'Thêm vào hàng chờ', text: 'Kèm lời nhắn đọc lên loa nếu thích.', art: <span className='mq-intro__add'><Glyph name='plus' size={15} weight={16} /></span> },
]
const STEP_MS = 1500
const ROUNDS = 2
const GAP = 16
const EDGE = 12

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Chiếu đèn vào ô order thật ở topbar và chỉ ba bước; chỉ hiện một lần trên mỗi trình duyệt. */
const OrderIntro = ({ targetRef, onTry, onLater }) => {
  const cardRef = useRef(null)
  const tryRef = useRef(null)
  const [rect, setRect] = useState(null)
  const [tick, setTick] = useState(() => (calm() ? STEPS.length * ROUNDS : 0))

  useLayoutEffect(() => {
    const target = targetRef.current
    if (!target) return undefined
    const measure = () => {
      const { top, left, width, height } = target.getBoundingClientRect()
      setRect({ top, left, width, height })
    }
    measure()
    const observer = 'ResizeObserver' in window ? new ResizeObserver(measure) : null
    observer?.observe(target)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [targetRef])

  const ready = Boolean(rect)
  useEffect(() => { if (ready) tryRef.current?.focus({ preventScroll: true }) }, [ready])

  // Ba bước sáng lần lượt hai vòng rồi dừng.
  useEffect(() => {
    if (tick >= STEPS.length * ROUNDS) return undefined
    const timer = setTimeout(() => setTick(tick + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [tick])

  if (!ready) return null

  const viewport = document.documentElement.clientWidth || window.innerWidth
  const width = Math.min(Math.max(rect.width, 480), viewport - EDGE * 2)
  const center = rect.left + rect.width / 2
  const left = Math.max(EDGE, Math.min(center - width / 2, viewport - width - EDGE))
  const top = rect.top + rect.height + GAP
  const lit = tick < STEPS.length * ROUNDS ? tick % STEPS.length : -1

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onLater()
    }
    if (event.key === 'Tab') {
      const buttons = [...cardRef.current.querySelectorAll('button')]
      event.preventDefault()
      const step = event.shiftKey ? -1 : 1
      buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus()
    }
  }

  return createPortal(
    <div className='mq-intro' onKeyDown={onKeyDown}>
      <div className='mq-intro__scrim' onClick={onLater} />
      <div className='mq-intro__hole' data-testid='order-intro-hole' style={rect} onClick={onTry} />
      <section
        ref={cardRef}
        className='mq-intro__card'
        role='dialog'
        aria-modal='true'
        aria-labelledby='mq-intro-title'
        aria-describedby='mq-intro-lead'
        style={{ top, left, width, maxHeight: `calc(100vh - ${top + EDGE}px)` }}
      >
        <h2 id='mq-intro-title'>Order nhạc ở ngay ô này</h2>
        <p id='mq-intro-lead'>Gõ tên bài là tìm được, không cần mở YouTube lấy link nữa.</p>
        <ol className='mq-intro__steps'>
          {STEPS.map((step, index) => (
            <li key={step.title} className={index === lit ? 'is-lit' : undefined}>
              <span className='mq-intro__art' aria-hidden='true'>{step.art}</span>
              <strong>{index + 1}. {step.title}</strong>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
        <div className='mq-intro__foot'>
          <span>Có link sẵn thì dán vào ô này như trước.</span>
          <button type='button' className='mq-btn mq-btn--quiet' onClick={onLater}>Để sau</button>
          <button type='button' className='mq-btn mq-btn--go' ref={tryRef} onClick={onTry}>Thử ngay</button>
        </div>
      </section>
    </div>,
    document.body,
  )
}

export default OrderIntro
