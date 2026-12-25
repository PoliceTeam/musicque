import React, { useEffect, useMemo, useState } from 'react'
import { InputNumber, Popover, message } from 'antd'
import { useAuth } from '../../contexts/AuthContext'
import Glyph from '../Brand/Glyph'
import './now-playing.css'

const QUICK_AMOUNTS = [10, 25, 50]

const SkipNextButton = ({ songId, skipState, onContribute }) => {
  const { balance, requireAuth } = useAuth()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(10)
  const [loading, setLoading] = useState(false)

  const remaining = Math.max(0, skipState?.remaining ?? 100)
  const maxAmount = Math.max(0, Math.min(balance, remaining))
  const triggered = skipState?.status === 'triggered' || remaining === 0

  useEffect(() => {
    if (maxAmount > 0) setAmount((current) => Math.min(Math.max(1, current), maxAmount))
  }, [maxAmount, songId])

  const quickAmounts = useMemo(
    () => QUICK_AMOUNTS.filter((value) => value < remaining && value <= balance),
    [balance, remaining],
  )

  const submit = async (selectedAmount = amount) => {
    const normalized = Math.floor(Number(selectedAmount))
    if (!normalized || normalized < 1 || normalized > maxAmount) {
      message.error(balance < 1 ? 'Số dư Polite Coins không đủ' : 'Số PCs góp không hợp lệ')
      return
    }

    setLoading(true)
    const result = await onContribute(normalized)
    setLoading(false)
    if (result) setOpen(false)
  }

  const handleOpenChange = (next) => {
    if (next && !requireAuth('Đăng nhập để góp PCs và next bài.')) return
    if (triggered) return
    setOpen(next)
  }

  const content = (
    <div className="mq-skip-pop">
      <div className="mq-skip-pop__balance">
        Số dư <strong>{balance} PC</strong> · còn thiếu <strong>{remaining} PC</strong>
      </div>
      <div className="mq-skip-pop__quick">
        {quickAmounts.map((value) => (
          <button
            key={value}
            type="button"
            className="mq-skip-pop__chip"
            onClick={() => submit(value)}
            disabled={loading}
          >
            {value} PC
          </button>
        ))}
        {maxAmount > 0 && (
          <button
            type="button"
            className="mq-skip-pop__chip mq-skip-pop__chip--accent"
            onClick={() => submit(maxAmount)}
            disabled={loading}
          >
            {maxAmount === remaining ? 'Góp phần còn thiếu' : `Góp hết ${maxAmount} PC`}
          </button>
        )}
      </div>
      <div className="mq-skip-pop__custom">
        <InputNumber
          min={1}
          max={Math.max(1, maxAmount)}
          value={amount}
          onChange={(value) => setAmount(value || 1)}
          disabled={maxAmount < 1 || loading}
          aria-label="Số PCs muốn góp"
        />
        <button
          type="button"
          className="mq-btn mq-btn--coin mq-btn--sm"
          onClick={() => submit()}
          disabled={maxAmount < 1 || loading}
        >
          {loading ? 'Đang góp…' : 'Góp PC'}
        </button>
      </div>
    </div>
  )

  const total = skipState?.total || 0
  const threshold = skipState?.threshold || 100

  return (
    <Popover
      content={content}
      title="Chung PC để next bài"
      trigger="click"
      placement="top"
      open={open}
      onOpenChange={handleOpenChange}
    >
      <button
        type="button"
        className="mq-skip"
        disabled={triggered}
        aria-label={triggered ? 'Đang next bài' : 'Next bài này bằng PCs'}
      >
        <span
          className="mq-skip__fill"
          role="progressbar"
          aria-label="Tiến độ PC để next bài"
          aria-valuemin="0"
          aria-valuemax={threshold}
          aria-valuenow={total}
          style={{ transform: `scaleX(${Math.min(1, total / threshold)})` }}
        />
        <Glyph name="next" size={15} weight={11} />
        <span className="mq-skip__label">{triggered ? 'Đang next…' : 'Next bài này'}</span>
        <span className="mq-skip__count">{total}/{threshold} PC</span>
      </button>
    </Popover>
  )
}

export default SkipNextButton
