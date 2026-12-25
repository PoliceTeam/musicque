import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Skeleton } from 'antd'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { useAuth } from '../../contexts/AuthContext'
import usePlayback from '../../hooks/usePlayback'
import useFlip from '../../hooks/useFlip'
import { buildSchedule, DEFAULT_SONG_SECONDS, formatClock, formatSpan, getBidTargets, totalSeconds } from '../../utils/queue'
import PoliteMark from '../Brand/PoliteMark'
import QueueRow from './QueueRow'
import './queue.css'

// Số hàng vừa đủ lấp màn hình đầu: trừ topbar, sân khấu, dải sự kiện, tiêu đề; mỗi hàng 60px.
const foldFor = () => {
  const above = window.innerWidth >= 1784 ? 650 : 590 // màn rộng: sân khấu cao hơn
  return Math.min(12, Math.max(5, Math.round((window.innerHeight - above) / 60)))
}

/** Hàng chờ ở trang chủ. freshId: youtubeId vừa thêm, được làm nổi và cuộn tới. */
const PlaylistView = ({ title = 'Hàng chờ', freshId = null, onOrder }) => {
  const { playlist: rawPlaylist, voteSong, loading, getUserVoteForSong, currentSong, currentSession, socket } = useContext(PlaylistContext)
  const { user, requireAuth } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const [fold, setFold] = useState(foldFor)
  const playlist = useMemo(() => rawPlaylist || [], [rawPlaylist])
  const playback = usePlayback(socket, currentSong?._id)
  const listRef = useFlip(playlist.map((song) => song._id).join() + expanded)

  // Làm tròn theo phút để giờ dự kiến không nhảy mỗi nửa giây.
  const left = playback.duration ? playback.duration - playback.position : (currentSong?.duration || DEFAULT_SONG_SECONDS) / 2
  const leftRounded = Math.round(left / 60) * 60
  const schedule = useMemo(() => buildSchedule(playlist, { currentRemaining: leftRounded }), [playlist, leftRounded])

  // Giữ callback đứng yên để QueueRow (memo) không vẽ lại theo nhịp thanh tiến độ.
  const voteRef = useRef(voteSong)
  voteRef.current = voteSong
  const authRef = useRef(requireAuth)
  authRef.current = requireAuth
  const handleVote = useCallback((songId, voteType) => {
    if (!authRef.current('Đăng nhập để vote cho bài hát.')) return false
    return voteRef.current(songId, voteType)
  }, [])

  const isMine = useCallback((song) => Boolean(user?._id && song.addedBy?._id === user._id), [user?._id])

  // Thu gọn: mấy bài đầu + bài của chính mình, để ai cũng thấy ngay bài mình đang ở đâu.
  const folded = !expanded && playlist.length > fold + 2
  const rows = playlist.map((song, index) => ({ song, rank: index + 1 }))
  const visible = folded ? rows.filter(({ song, rank }) => rank <= fold || isMine(song) || song.youtubeId === freshId) : rows

  useEffect(() => {
    const onResize = () => setFold(foldFor())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!freshId) return
    const row = [...(listRef.current?.querySelectorAll('[data-youtube]') || [])].find((el) => el.dataset.youtube === freshId)
    row?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [freshId, playlist, listRef])

  return (
    <section className='mq-card mq-queue' data-testid='playlist-view'>
      <div className='mq-head'>
        <h2 className='mq-head__title'>{title}</h2>
        {playlist.length > 0 && <span className='mq-head__meta'>{playlist.length} bài, khoảng {formatSpan(totalSeconds(playlist))}</span>}
      </div>

      {loading ? (
        <Skeleton active title={false} paragraph={{ rows: 5 }} style={{ padding: '4px 18px 18px' }} />
      ) : playlist.length === 0 ? (
        <div className='mq-empty'>
          <PoliteMark size={48} />
          <strong>Hàng chờ đang trống</strong>
          <span>{currentSession ? 'Dán link YouTube hoặc gõ tên bài để chiếm chỗ đầu tiên.' : 'Có phiên nhạc là hàng chờ mở ngay ở đây.'}</span>
          {currentSession && onOrder && <button type='button' className='mq-btn mq-btn--go' style={{ marginTop: 12 }} onClick={onOrder}>Order một bài</button>}
        </div>
      ) : (
        <>
          <ol className='mq-queue__list' ref={listRef}>
            {visible.map(({ song, rank }, i) => (
              <React.Fragment key={song._id}>
                {i > 0 && rank - visible[i - 1].rank > 1 && <li className='mq-queue__gap' aria-hidden='true'><i /><i /><i /></li>}
                <QueueRow
                  song={song}
                  rank={rank}
                  eta={formatClock(schedule[song._id])}
                  mine={isMine(song)}
                  fresh={song.youtubeId === freshId}
                  userVote={getUserVoteForSong(song._id)}
                  targetsKey={getBidTargets(playlist, song._id).map((t) => `${t.rank}:${t.amount}`).join('|')}
                  onVote={handleVote}
                />
              </React.Fragment>
            ))}
          </ol>
          {(folded || expanded) && playlist.length > fold + 2 && (
            <button type='button' className='mq-btn mq-btn--quiet mq-btn--sm mq-queue__more' onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
              {expanded ? 'Thu gọn' : `Xem cả ${playlist.length} bài`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default PlaylistView
