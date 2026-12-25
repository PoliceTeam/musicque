import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Modal } from 'antd'
import { useAuth } from '../../contexts/AuthContext'
import { getCoinLeaderboard } from '../../services/api'
import UserAvatar from '../Avatar/UserAvatar'
import PoliteMark from '../Brand/PoliteMark'
import './wealth-leaderboard.css'

const PODIUM_ORDER = [2, 1, 3]
const formatCoins = (value) => new Intl.NumberFormat('vi-VN').format(value)
const sameUser = (player, userId) => String(player.userId) === String(userId || '')

const Coins = ({ balance }) => (
  <span className='wealth-coins'>
    <strong>{formatCoins(balance)}</strong> PC
  </span>
)

// Bục cao thấp theo đúng tỉ lệ ví so với hạng 1, sàn 46% để chữ luôn đủ chỗ.
const blockScale = (balance, top) => Math.max(0.46, top > 0 ? balance / top : 0)

const PodiumPlayer = ({ player, top, isMe }) => (
  <article className={`wealth-podium wealth-podium--${player.rank}`} style={{ '--h': blockScale(player.balance, top) }}>
    <UserAvatar user={player} name={player.displayName || player.username} size={player.rank === 1 ? 84 : 64} className='wealth-podium__avatar' />
    <span className='wealth-podium__name' title={`@${player.username}`}>{player.displayName}{isMe && ' (bạn)'}</span>
    <div className='wealth-podium__block'>
      <span className='wealth-podium__rank' aria-label={`Hạng ${player.rank}`}>{player.rank}</span>
      <Coins balance={player.balance} />
    </div>
  </article>
)

const RankingRow = ({ player, isMe }) => (
  <article className={`wealth-row${isMe ? ' is-me' : ''}`}>
    <span className='wealth-row__rank' aria-label={`Hạng ${player.rank}`}>{player.rank}</span>
    <UserAvatar user={player} name={player.displayName || player.username} size={40} />
    <span className='wealth-row__name' title={`@${player.username}`}>{player.displayName}{isMe && ' (bạn)'}</span>
    <Coins balance={player.balance} />
  </article>
)

/** Câu cho người đang xem: còn thiếu bao nhiêu để lên một bậc (hoặc vào bảng). */
const chaseText = (leaders, user, balance) => {
  if (!user || !leaders.length) return null
  const mine = leaders.find((player) => sameUser(player, user._id))
  if (mine?.rank === 1) return 'Bạn đang là đại phú số một.'
  const target = mine ? leaders.find((player) => player.rank === mine.rank - 1) : leaders.at(-1)
  if (!target) return null
  const missing = target.balance - (mine ? mine.balance : balance) + 1
  if (missing <= 0) return null
  return `Bạn cần thêm ${formatCoins(missing)} PC để vượt ${target.displayName}.`
}

const WealthLeaderboardModal = ({ open, onClose }) => {
  const { user, balance } = useAuth()
  const [leaders, setLeaders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadLeaderboard = useCallback(async (signal) => {
    setLoading(true)
    setError('')

    try {
      const { data } = await getCoinLeaderboard({ signal })
      setLeaders(Array.isArray(data.leaderboard) ? data.leaderboard : [])
    } catch (requestError) {
      if (requestError.code !== 'ERR_CANCELED') {
        setError(requestError.response?.data?.message || 'Không tải được bảng xếp hạng')
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined

    const controller = new AbortController()
    loadLeaderboard(controller.signal)
    return () => controller.abort()
  }, [loadLeaderboard, open])

  const podium = useMemo(
    () =>
      PODIUM_ORDER.map((rank) => leaders.find((player) => player.rank === rank)).filter(Boolean),
    [leaders],
  )
  const remaining = useMemo(() => leaders.filter((player) => player.rank > 3), [leaders])

  const top = leaders.find((player) => player.rank === 1)?.balance || 0
  const chase = chaseText(leaders, user, balance)

  return (
    <Modal open={open} onCancel={onClose} footer={null} title={null} width={680} centered className='wealth-modal' destroyOnHidden={false}>
      <h2 className='wealth-title'>Top đại phú</h2>
      <p className='wealth-lead'>{chase || 'Năm ví Polite Coins dày nhất văn phòng.'}</p>

      {loading && leaders.length === 0 ? (
        <div className='mq-empty' role='status'><PoliteMark size={44} /><span>Đang đếm xu…</span></div>
      ) : error ? (
        <div className='mq-empty' role='alert'>
          <strong>{error}</strong>
          <button type='button' className='mq-btn mq-btn--sm' style={{ marginTop: 12 }} onClick={() => loadLeaderboard()}>Thử lại</button>
        </div>
      ) : leaders.length === 0 ? (
        <div className='mq-empty'><PoliteMark size={44} /><strong>Chưa có đại phú nào</strong></div>
      ) : (
        <>
          <section className='wealth-podiums' aria-label='Ba người dẫn đầu'>
            {podium.map((player) => <PodiumPlayer key={player.userId} player={player} top={top} isMe={sameUser(player, user?._id)} />)}
          </section>
          {remaining.length > 0 && (
            <section className='wealth-ranking' aria-label='Hạng tư và hạng năm'>
              {remaining.map((player) => <RankingRow key={player.userId} player={player} isMe={sameUser(player, user?._id)} />)}
            </section>
          )}
        </>
      )}
    </Modal>
  )
}

export default WealthLeaderboardModal
