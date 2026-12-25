import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useChohan } from '../../contexts/ChohanContext'
import { getPhaseInfo, SIDE_LABEL } from '../../utils/chohan'
import BetRow from '../Play/BetRow'
import ChohanOverlay from './ChohanOverlay'

const ChohanPanel = () => {
  const { active, round, history } = useChohan()
  const [open, setOpen] = useState(false)
  const [, setTick] = useState(0)

  // Nhịp để badge countdown cập nhật
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 500)
    return () => clearInterval(id)
  }, [])

  const { phase, remaining } = getPhaseInfo(round)
  const betting = active && phase === 'betting'
  let status = 'Đang đóng'
  if (betting) status = `Cược ${remaining}s`
  else if (active && phase === 'shaking') status = 'Đang lắc'
  else if (active && phase === 'revealed') status = 'Mở bát!'
  else if (active) status = 'Đang mở'

  return (
    <>
      <BetRow
        glyph='dice'
        color='yellow'
        name='Cho-Han'
        status={status}
        hot={betting}
        note={history.length > 0 ? (
          <span className='bet-streak'>
            {history.slice(0, 8).map((h) => (
              <b key={h.roundNumber} className={`is-${h.result}`}>{h.result === 'cho' ? 'C' : 'L'}</b>
            ))}
          </span>
        ) : 'Chẵn/Lẻ, thắng ×2'}
        tip={[
          'Cược Chẵn/Lẻ · thắng ×2 PC',
          ...history.slice(0, 5).map((h) => `Vòng ${h.roundNumber}: ${h.die1} + ${h.die2} = ${h.die1 + h.die2} · ${SIDE_LABEL[h.result]}`),
        ]}
        onClick={() => setOpen(true)}
      />
      {/* Sidebar cuộn riêng nên lớp phủ phải nằm ngoài nó */}
      {createPortal(<ChohanOverlay open={open} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

export default ChohanPanel
