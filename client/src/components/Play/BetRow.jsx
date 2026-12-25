import React from 'react'
import { Tooltip } from 'antd'
import Glyph from '../Brand/Glyph'
import '../../styles/play.css'

/**
 * Một trò cược ở sidebar: ô biểu tượng · tên + dòng phụ · trạng thái trực tiếp.
 * hot = đang nhận cược, hàng sáng lên. tip = các dòng chi tiết trong Tooltip.
 */
const BetRow = ({ glyph, color, name, status, note, tip = [], hot = false, onClick }) => (
  <Tooltip
    placement='right'
    mouseEnterDelay={0.4}
    title={<div className='bet-tip'>{tip.filter(Boolean).map((line) => <span key={line}>{line}</span>)}</div>}
  >
    <button type='button' className={`bet-row bet-row--${color}${hot ? ' is-hot' : ''}`} onClick={onClick}>
      <span className='bet-row__icon'><Glyph name={glyph} size={18} weight={11} /></span>
      <span className='bet-row__name'>{name}</span>
      <span className='bet-row__status'>{status}</span>
      <span className='bet-row__note'>{note}</span>
    </button>
  </Tooltip>
)

export default BetRow
