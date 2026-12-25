import React, { useState, useEffect, useRef, useCallback, useContext } from 'react'
import { createPortal } from 'react-dom'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { useAuth } from '../../contexts/AuthContext'
import BetRow from '../Play/BetRow'
import BilliardsOverlay from './BilliardsOverlay'
import { getSummaryLabel } from '../../utils/billiards'
import { getBilliardsSummary } from '../../services/api'

const BilliardsPanel = () => {
  // Dùng chung socket của PlaylistContext, không mở kết nối thứ hai
  const { socket } = useContext(PlaylistContext)
  const { user, refreshBalance } = useAuth()
  const [open, setOpen] = useState(false)
  const [summary, setSummary] = useState(null)
  const [, setTick] = useState(0)
  const loadingRef = useRef(false)

  const loadSummary = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    try {
      const { data } = await getBilliardsSummary()
      setSummary(data.game)
    } catch {
      /* lần tick sau thử lại */
    } finally {
      loadingRef.current = false
    }
  }, [])

  useEffect(() => {
    loadSummary()
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [loadSummary])

  // endsAt bị giấu trong lúc chơi (nó lộ tổng số cơ), nên không canh được lúc
  // hết ván — hỏi lại định kỳ. Chính request này kích hoạt việc dựng ván kế tiếp.
  useEffect(() => {
    const id = setInterval(loadSummary, 15000)
    return () => clearInterval(id)
  }, [loadSummary])

  // Kèo được chốt ở phía server một cách lười (không có timer nền), nên client
  // phải được báo mới biết tiền đã về. Không có chỗ này thì user thắng cược mà
  // pill PC vẫn đứng im cho tới khi refresh trang.
  useEffect(() => {
    if (!socket || !user?._id) return undefined
    const onSettled = ({ userIds }) => {
      if (Array.isArray(userIds) && userIds.includes(String(user._id))) refreshBalance()
    }
    socket.on('billiards_settled', onSettled)
    return () => socket.off('billiards_settled', onSettled)
  }, [socket, user?._id, refreshBalance])

  return (
    <>
      <BetRow
        glyph='billiards'
        color='green'
        name='Bi-a'
        status={getSummaryLabel(summary)}
        note='NPC dọn bàn bi 1 → 9'
        tip={['Bi-a 9 bóng', 'Xem NPC dọn sạch bàn 1 → 9, đoán bi vào lỗ nào ở từng cơ']}
        onClick={() => setOpen(true)}
      />
      {/* Sidebar cuộn riêng nên lớp phủ phải nằm ngoài nó */}
      {createPortal(<BilliardsOverlay open={open} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

export default BilliardsPanel
