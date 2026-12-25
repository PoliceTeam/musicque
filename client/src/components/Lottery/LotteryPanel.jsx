import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLottery } from '../../contexts/LotteryContext'
import BetRow from '../Play/BetRow'
import LotteryOverlay from './LotteryOverlay'
import { getCountdown, summarizeBets } from '../../utils/lottery'

// "Còn 3h32" thay vì "03:32": đồng hồ trần dễ bị đọc nhầm thành giờ chốt.
const shortCountdown = ({ hh, mm, ss }) => {
  if (Number(hh)) return `Còn ${Number(hh)}h${mm}`
  return Number(mm) ? `Còn ${Number(mm)} phút` : `Còn ${Number(ss)}s`
}

const dayMonth = (dateKey) => dateKey.slice(5).split('-').reverse().join('/')

const LotteryPanel = () => {
  const { draw, results, todayBets } = useLottery()
  const [open, setOpen] = useState(false)
  const [, setTick] = useState(0)

  // Nhịp để đếm ngược cập nhật mỗi giây
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const betting = Boolean(draw?.bettingOpen)
  let status = 'Đang đóng'
  if (betting) status = shortCountdown(getCountdown(draw.cutoffAt))
  else if (draw?.status === 'closed') status = 'Chờ kết quả'
  else if (draw?.status === 'settled') status = 'Đã trả thưởng'

  const latest = results[0]
  const today = summarizeBets(todayBets)

  return (
    <>
      <BetRow
        glyph='lottery'
        color='red'
        name='Lê Đồ'
        status={status}
        hot={betting}
        note={latest ? <>KQ {dayMonth(latest.dateKey)}: <b>{latest.special2}</b></> : 'Đề ×70 · Lê ×4'}
        tip={[
          'Mang PCs đi Lê Đồ · Đề ×70 · Lê ×4',
          today.count > 0 && `Hôm nay: ${today.count} vé · ${today.users} người`,
          latest && `KQ ${dayMonth(latest.dateKey)}: đề ${latest.special2}${latest.prize7?.length ? ` · giải bảy ${latest.prize7.join(' ')}` : ''}`,
        ]}
        onClick={() => setOpen(true)}
      />
      {/* Sidebar cuộn riêng nên lớp phủ phải nằm ngoài nó */}
      {createPortal(<LotteryOverlay open={open} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

export default LotteryPanel
