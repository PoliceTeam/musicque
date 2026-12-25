import React, { useState } from 'react'
import { Popover, InputNumber, message } from 'antd'
import { useAuth } from '../../contexts/AuthContext'
import { bidSong } from '../../services/api'

/**
 * Bid Polite Coins để đẩy điểm một bài (1 PC = +1 điểm, tối đa = số dư).
 * targets: các mốc có nghĩa tính sẵn từ hàng chờ — [{ rank, amount }].
 */
const BidButton = ({ songId, targets = [] }) => {
  const { requireAuth, balance, setBalance } = useAuth()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(5)
  const [loading, setLoading] = useState(false)

  const submit = async (value) => {
    const amt = Math.floor(value)
    if (!amt || amt < 1) {
      message.error('Số PC không hợp lệ')
      return
    }
    if (amt > balance) {
      message.error('Số dư Polite Coins không đủ')
      return
    }
    setLoading(true)
    try {
      const { data } = await bidSong(songId, amt)
      setBalance(data.balance)
      message.success(`Đã bid ${amt} PC, bài hát +${amt} điểm`)
      setOpen(false)
    } catch (error) {
      message.error(error.response?.data?.message || 'Bid thất bại')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (next) => {
    if (next && !requireAuth('Đăng nhập để bid bài hát bằng PC.')) return
    setOpen(next)
  }

  const content = (
    <div className='mq-bid'>
      {targets.map((target) => (
        <button key={target.rank} type='button' className='mq-bid__target' disabled={loading || target.amount > balance} onClick={() => submit(target.amount)}>
          <span>{target.rank === 1 ? 'Lên đầu hàng chờ' : `Vượt lên vị trí ${target.rank}`}</span>
          <strong>{target.amount > balance ? `thiếu ${target.amount - balance} PC` : `${target.amount} PC`}</strong>
        </button>
      ))}
      <div className='mq-bid__custom'>
        <InputNumber min={1} max={Math.max(1, balance)} value={amount} onChange={(v) => setAmount(v || 1)} onPressEnter={() => submit(amount)} aria-label='Số PC muốn bid' />
        <button type='button' className='mq-btn mq-btn--coin mq-btn--sm' onClick={() => submit(amount)} disabled={loading || balance < 1}>Bid</button>
      </div>
      <p className='mq-bid__note'>1 PC = 1 điểm. Bạn còn {balance} PC.</p>
    </div>
  )

  return (
    <Popover content={content} title='Đẩy bài này lên' trigger='click' placement='bottomRight' open={open} onOpenChange={handleOpenChange}>
      <button type='button' className={`mq-bidbtn${open ? ' is-open' : ''}`} aria-label='Bid PC đẩy bài lên'>
        <img src='/dice/coin.png' alt='' width='18' height='18' /> Bid
      </button>
    </Popover>
  )
}

export default BidButton
