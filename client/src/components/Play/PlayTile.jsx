import React, { useId } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/play.css'

/**
 * Thẻ màu khối của Khu vui chơi.
 * - to: chuyển trang trong app · href: mở thẻ mới · không có cả hai: nút bấm gọi onClick(event).
 * - status { tone: 'idle' | 'waiting' | 'live', text }: chấm nhấp nháy khi có người đang chờ / đang chơi.
 * - art: hình minh hoạ ló ra ở góc phải dưới, bị thẻ cắt.
 */
const PlayTile = ({ color = 'blue', name, label, status, art, small = false, disabled = false, to, href, onClick }) => {
  const statusId = useId()
  const tone = status?.tone || 'idle'
  const shared = {
    className: `play-tile play-tile--${color}${small ? ' play-tile--small' : ''} is-${tone}`,
    'aria-label': label,
    'aria-describedby': statusId,
  }
  const body = (
    <>
      <span className='play-tile__art' aria-hidden='true'>{art}</span>
      <strong className='play-tile__name'>{name}</strong>
      <span className='play-tile__status' id={statusId}>
        {tone !== 'idle' && <i aria-hidden='true' />}
        <span>{status?.text}</span>
      </span>
    </>
  )

  if (href) return <a {...shared} href={href} target='_blank' rel='noopener noreferrer'>{body}</a>
  if (to) return <Link {...shared} to={to}>{body}</Link>
  return <button {...shared} type='button' onClick={onClick} disabled={disabled}>{body}</button>
}

export default PlayTile
