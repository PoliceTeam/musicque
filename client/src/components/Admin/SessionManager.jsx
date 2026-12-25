import React, { useContext, useState } from 'react'
import { Popconfirm } from 'antd'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import Glyph from '../Brand/Glyph'
import PoliteMark from '../Brand/PoliteMark'
import { formatClock, formatSpan } from '../../utils/queue'

const useSessionAction = (action) => {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }
  return [run, busy]
}

/** Màn chờ khi chưa có phiên: nút mở phiên nằm giữa bốn ngoặc Politetech, là thứ duy nhất cần bấm. */
export const SessionStart = () => {
  const { startSession } = useContext(PlaylistContext)
  const [start, busy] = useSessionAction(startSession)

  return (
    <section className='mq-card ad-start'>
      <PoliteMark size={236} open>
        <button type='button' className='ad-start__btn' onClick={start} disabled={busy}>
          <Glyph name='play' size={72} weight={10} />
          <span>{busy ? 'Đang mở…' : 'Mở phiên'}</span>
        </button>
      </PoliteMark>
      <h1>Chưa có phiên nhạc nào đang mở</h1>
      <p>Mở phiên thì cả văn phòng mới order, vote và bid được. Các trò chơi trong phiên cũng bắt đầu theo.</p>
    </section>
  )
}

/**
 * Trạng thái phiên ở sidebar.
 * - queueEndsAt: giờ hết nhạc dự kiến, null khi hàng chờ trống.
 * - showStart: hiện nút mở phiên tại đây (khi màn chờ lớn không có trên trang).
 */
const SessionManager = ({ now, autoEndAt, queueCount = 0, queueEndsAt, showStart = false }) => {
  const { currentSession, startSession, endSession } = useContext(PlaylistContext)
  const [start, starting] = useSessionAction(startSession)
  const [end, ending] = useSessionAction(endSession)

  if (!currentSession) {
    return (
      <section className='mq-card ad-session' aria-label='Phiên phát nhạc'>
        <p className='ad-session__status'><span className='ad-session__dot' aria-hidden='true' />Chưa mở phiên</p>
        <p className='ad-session__note'>Chưa ai order được bài.</p>
        {showStart && (
          <button type='button' className='mq-btn mq-btn--go' onClick={start} disabled={starting}>
            {starting ? 'Đang mở…' : 'Mở phiên'}
          </button>
        )}
      </section>
    )
  }

  const startedAt = new Date(currentSession.startTime).getTime()
  const milestones = [
    { key: 'start', at: startedAt, label: 'Mở phiên', past: true },
    queueEndsAt && { key: 'queue', at: queueEndsAt, label: 'Hết nhạc chờ' },
    autoEndAt && { key: 'end', at: new Date(autoEndAt).getTime(), label: 'Tự kết thúc' },
  ].filter(Boolean).sort((a, b) => a.at - b.at)

  return (
    <section className='ad-session is-live' aria-label='Phiên phát nhạc'>
      <p className='ad-session__status'><span className='ad-session__dot' aria-hidden='true' />Đang phát trực tiếp</p>
      <p className='ad-session__elapsed'>{formatSpan((now - startedAt) / 1000)}</p>
      <ol className='ad-session__line'>
        {milestones.map((item) => (
          <li key={item.key} className={item.past ? 'is-past' : ''}>
            <time dateTime={new Date(item.at).toISOString()}>{formatClock(item.at)}</time>
            <span>{item.label}</span>
          </li>
        ))}
      </ol>
      <Popconfirm
        title='Kết thúc phiên nhạc?'
        description={queueCount > 0
          ? `Nhạc dừng ngay và hàng chờ đóng lại. ${queueCount} bài chưa phát sẽ không được phát nữa.`
          : 'Nhạc dừng ngay và không ai order được nữa.'}
        okText='Kết thúc phiên'
        cancelText='Để nhạc chạy tiếp'
        okButtonProps={{ danger: true }}
        onConfirm={end}
        placement='rightBottom'
        overlayClassName='ad-pop'
      >
        <button type='button' className='mq-btn ad-session__end' disabled={ending}>
          {ending ? 'Đang kết thúc…' : 'Kết thúc phiên'}
        </button>
      </Popconfirm>
    </section>
  )
}

export default SessionManager
