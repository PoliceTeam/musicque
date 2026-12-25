import React, { useEffect, useRef, useState } from 'react'
import { Tooltip } from 'antd'

const STEP = 16
const LABEL = { side: 'Độ rộng cột trái', panel: 'Độ rộng cột phải' }

/** Tay nắm nằm trong khe giữa hai cột: kéo chuột, hoặc phím mũi tên khi đang được chọn. */
const ColumnResizer = ({ column, width, min, max, onResize, onCommit, onReset }) => {
  const [dragging, setDragging] = useState(false)
  const start = useRef(null)
  // Cột trái rộng ra khi kéo sang phải, cột phải thì ngược lại.
  const direction = column === 'side' ? 1 : -1
  const clamp = (value) => Math.round(Math.min(Math.max(value, min), max))

  // Giữ con trỏ kéo trên cả trang, và không để iframe YouTube hay khung 3D nuốt mất chuột.
  useEffect(() => {
    if (!dragging) return undefined
    document.documentElement.classList.add('is-resizing-columns')
    return () => document.documentElement.classList.remove('is-resizing-columns')
  }, [dragging])

  const onPointerDown = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    start.current = { x: event.clientX, width, moved: false }
    setDragging(true)
  }
  const onPointerMove = (event) => {
    if (!start.current) return
    const delta = event.clientX - start.current.x
    if (!start.current.moved && Math.abs(delta) < 3) return
    start.current.moved = true
    onResize(column, clamp(start.current.width + delta * direction))
  }
  const stop = () => {
    if (!start.current) return
    if (start.current.moved) onCommit()
    start.current = null
    setDragging(false)
  }

  const onKeyDown = (event) => {
    const step = event.shiftKey ? STEP * 4 : STEP
    const next = {
      ArrowRight: width + step * direction,
      ArrowLeft: width - step * direction,
      Home: min,
      End: max,
    }[event.key]
    if (next === undefined && event.key !== 'Enter') return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Enter') {
      onReset(column)
      return
    }
    onResize(column, clamp(next))
    onCommit()
  }

  return (
    <Tooltip title='Kéo để chỉnh độ rộng. Bấm đúp để về mặc định.' placement={column === 'side' ? 'right' : 'left'} mouseEnterDelay={0.35} {...(dragging && { open: false })}>
      <div
        role='separator'
        tabIndex={0}
        aria-orientation='vertical'
        aria-label={LABEL[column]}
        aria-valuenow={width}
        aria-valuemin={min}
        aria-valuemax={max}
        className={`mq-resizer mq-resizer--${column}${dragging ? ' is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onDoubleClick={() => onReset(column)}
        onKeyDown={onKeyDown}
      />
    </Tooltip>
  )
}

export default ColumnResizer
