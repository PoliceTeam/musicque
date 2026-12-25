import React from 'react'
import { Tooltip } from 'antd'
import UserAvatar from '../Avatar/UserAvatar'
import Glyph from '../Brand/Glyph'
import { formatClock, formatSpan, totalSeconds } from '../../utils/queue'

const number = (value) => (Number.isFinite(value) ? value.toLocaleString('vi-VN') : '–')

const Votes = ({ up, down }) => {
  // Chưa có số liệu thì để '–', đừng hiện 0 như thể chưa ai vote.
  const total = up === undefined ? undefined : up + down
  return (
    <div className='ad-stat ad-stat--votes'>
      <span className='ad-stat__label'>Vote hàng chờ</span>
      <strong className='ad-stat__value'>{number(total)}</strong>
      <div className='ad-split' aria-hidden='true'>
        {up > 0 && <span className='ad-split__up' style={{ flexGrow: up }} />}
        {down > 0 && <span className='ad-split__down' style={{ flexGrow: down }} />}
      </div>
      <span className='ad-stat__note ad-stat__votes'>
        <span><Glyph name='up' size={12} weight={16} /> {number(up)} thích</span>
        <span><Glyph name='down' size={12} weight={16} /> {number(down)} không</span>
      </span>
    </div>
  )
}

/** Số liệu phiên. Ba ô màu khối là ba thứ admin liếc từ xa: còn bao nhiêu nhạc, bao nhiêu người, bao nhiêu PC. */
const SessionStats = ({ overview, playlist = [], queueEndsAt }) => {
  const count = playlist.length
  const contributors = (overview?.contributors || []).slice(0, 3)
  const most = contributors[0]?.count || 1

  return (
    <section className='ad-stats' aria-label='Số liệu phiên'>
      <div className='ad-stat ad-stat--queue'>
        <span className='ad-stat__label'>Nhạc còn trong hàng chờ</span>
        <strong className='ad-stat__value'>{count ? formatSpan(totalSeconds(playlist)) : 'Hết bài'}</strong>
        <span className='ad-stat__note'>
          {count ? `${count} bài, dự kiến hết lúc ${formatClock(queueEndsAt)}` : 'Nhắc mọi người order thêm để nhạc không ngắt'}
        </span>
      </div>

      <div className='ad-stat ad-stat--online'>
        <span className='ad-stat__label'>Đang online</span>
        {/* Server chỉ đếm được số người khi kết nối có đăng nhập; không thì trả null. */}
        <strong className='ad-stat__value'>{number(overview?.online?.users ?? overview?.online?.connections)}</strong>
        <span className='ad-stat__note'>{Number.isFinite(overview?.online?.users) ? 'người đang mở Musicque' : 'tab đang mở Musicque'}</span>
      </div>

      <div className='ad-stat ad-stat--coin'>
        <span className='ad-stat__label'>PC đã bid</span>
        <strong className='ad-stat__value'>{number(overview?.bidTotal)}</strong>
        <span className='ad-stat__note'>cho các bài đang chờ</span>
      </div>

      <div className='ad-stat ad-stat--top'>
        <span className='ad-stat__label'>Đang có nhiều bài nhất</span>
        {contributors.length === 0 ? (
          <span className='ad-stat__note'>{overview ? 'Hàng chờ chưa có bài của ai.' : 'Đang tải…'}</span>
        ) : (
          <ol className='ad-top'>
            {contributors.map((person) => {
              const name = person.displayName || person.username
              return (
                <li key={person.userId}>
                  <UserAvatar user={person} name={name} size={30} />
                  <span className='ad-top__name' title={name}>{name}</span>
                  <Tooltip title={`${name}: ${person.count} bài`}>
                    <span className='ad-top__track'><span style={{ width: `${(person.count / most) * 100}%` }} /></span>
                  </Tooltip>
                  <span className='ad-top__count'>{person.count} bài</span>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <Votes up={overview?.votes?.up} down={overview?.votes?.down} />

      <div className='ad-stat'>
        <span className='ad-stat__label'>Đã phát</span>
        <strong className='ad-stat__value'>{number(overview?.playedCount)}</strong>
        <span className='ad-stat__note'>bài trong phiên này</span>
      </div>
    </section>
  )
}

export default SessionStats
