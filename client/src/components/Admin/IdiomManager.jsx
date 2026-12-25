import React, { useCallback, useEffect, useState } from 'react'
import { message } from 'antd'
import { getDailyIdioms, rerollIdioms } from '../../services/api'
import Glyph from '../Brand/Glyph'

const oneLine = (text) => (text || '').replace(/\s+/g, ' ').trim()

/** Bộ câu hiện cho cả văn phòng hôm nay, kèm lượt thích và nút đổi bộ khác. */
const IdiomManager = () => {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [rerolling, setRerolling] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    getDailyIdioms()
      .then(({ data: res }) => setData(res))
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleReroll = () => {
    setRerolling(true)
    rerollIdioms()
      .then(({ data: res }) => {
        setData(res)
        message.success(`Đã đổi bộ câu, còn ${res.remainingRerolls} lượt`)
      })
      .catch((err) => {
        message.warning(err?.response?.data?.message || 'Không đổi được bộ câu')
        // Hết lượt: lấy lại số lượt thật từ server
        if (err?.response?.status === 429) load()
      })
      .finally(() => setRerolling(false))
  }

  const remaining = data?.remainingRerolls ?? 0
  const idioms = data?.idioms || []

  return (
    <section className='mq-card ad-idioms'>
      <header className='mq-head'>
        <div>
          <h2 className='mq-head__title'>Câu hôm nay</h2>
          <span className='mq-head__meta'>Trang chủ hiện ngẫu nhiên một trong {idioms.length || 8} câu này</span>
        </div>
        <div className='mq-head__end'>
          <span className='mq-head__meta'>{remaining > 0 ? `Còn ${remaining} lượt đổi` : 'Hết lượt đổi hôm nay'}</span>
          <button type='button' className='mq-btn' onClick={handleReroll} disabled={!data || rerolling || remaining <= 0}>
            {rerolling ? 'Đang đổi…' : 'Đổi bộ khác'}
          </button>
        </div>
      </header>

      {failed && (
        <div className='mq-empty'>
          <strong>Không tải được bộ câu</strong>
          <button type='button' className='mq-btn mq-btn--sm' onClick={load}>Thử lại</button>
        </div>
      )}
      {!failed && !data && <div className='mq-empty'>Đang tải bộ câu…</div>}

      <ol className='ad-idioms__list'>
        {idioms.map((idiom) => (
          <li key={idiom.id}>
            <p>{oneLine(idiom.text)}</p>
            <span className={idiom.likes > 0 ? 'is-liked' : ''} aria-label={`${idiom.likes} thích`}><Glyph name='up' size={13} weight={15} />{idiom.likes}</span>
            <span className={idiom.dislikes > 0 ? 'is-disliked' : ''} aria-label={`${idiom.dislikes} không thích`}><Glyph name='down' size={13} weight={15} />{idiom.dislikes}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default IdiomManager
