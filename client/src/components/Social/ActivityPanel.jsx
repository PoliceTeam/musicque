import React, { useContext, useEffect, useRef } from 'react'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { formatActivityItem } from '../../utils/activityFeed'
import LiveActivityFeed from '../Home/LiveActivityFeed'

/**
 * Cột phải: Hoạt động trực tiếp, luôn hiện trọn chiều cao.
 * Màn hẹp cột này nằm trong ngăn kéo: onNews(true) khi có việc mới lúc ngăn đang đóng, onNews(false) khi mở ra xem.
 */
const ActivityPanel = ({ onNews }) => {
  const { socket } = useContext(PlaylistContext)
  const rootRef = useRef(null)
  const visibleRef = useRef(true)

  useEffect(() => {
    if (!rootRef.current || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting
      if (entry.isIntersecting) onNews?.(false)
    })
    observer.observe(rootRef.current)
    return () => observer.disconnect()
  }, [onNews])

  useEffect(() => {
    if (!socket) return undefined
    const onActivity = (event) => {
      if (!visibleRef.current && formatActivityItem(event)) onNews?.(true)
    }
    socket.on('activity_event', onActivity)
    return () => socket.off('activity_event', onActivity)
  }, [socket, onNews])

  return <div ref={rootRef} className='activity-panel'><LiveActivityFeed /></div>
}

export default ActivityPanel
