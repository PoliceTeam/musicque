import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { COLUMN_LIMITS, columnRange, fitColumns, readColumns, writeColumns } from '../utils/columnWidths'

const FALLBACK = { side: 248, panel: 336 }

/** Mặc định nằm trong CSS (đổi theo cỡ màn), nên đọc từ đó thay vì chép lại một bảng số ở đây. */
const measure = (shell, hasPanel) => {
  const css = window.getComputedStyle(shell)
  const px = (name, fallback) => parseFloat(css.getPropertyValue(name)) || fallback
  // Màn hẹp thì cột phải thành ngăn kéo (position: fixed), không còn chiếm chỗ trong khung.
  const panelNode = hasPanel ? shell.querySelector(':scope > .mq-panel') : null
  const docked = Boolean(panelNode) && window.getComputedStyle(panelNode).position !== 'fixed'
  const gap = px('column-gap', 8) * (docked ? 2 : 1)
  const width = shell.clientWidth || window.innerWidth
  return {
    defaults: { side: px('--mq-side-w', FALLBACK.side), panel: px('--mq-panel-w', FALLBACK.panel) },
    room: width - px('padding-left', 0) - px('padding-right', 0) - gap,
    docked,
  }
}

/**
 * Hai cột bên kéo được. Trả về `style` (biến CSS cho .mq-shell) và `columns.side` / `columns.panel`
 * để gắn vào <ColumnResizer>.
 */
const useColumnWidths = (scope, hasPanel) => {
  const limits = COLUMN_LIMITS[scope] || COLUMN_LIMITS.home
  const shellRef = useRef(null)
  const [saved, setSaved] = useState(() => readColumns(scope))
  const [frame, setFrame] = useState({ defaults: FALLBACK, room: 1424, docked: hasPanel })

  useLayoutEffect(() => {
    const update = () => {
      if (!shellRef.current) return
      const next = measure(shellRef.current, hasPanel)
      setFrame((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [hasPanel])

  const width = fitColumns({ saved, defaults: frame.defaults, room: frame.room, limits, hasPanel: frame.docked })
  const latest = useRef(saved)

  const resize = useCallback((column, value) => {
    latest.current = { ...latest.current, [column]: value }
    setSaved(latest.current)
  }, [])
  const commit = useCallback(() => writeColumns(scope, latest.current), [scope])
  const reset = useCallback((column) => {
    const { [column]: _dropped, ...rest } = latest.current
    latest.current = rest
    setSaved(rest)
    writeColumns(scope, rest)
  }, [scope])

  const columnOf = (column) => {
    const other = column === 'side' ? width.panel : width.side
    const [min, max] = columnRange({ column, other: other ?? 0, room: frame.room, limits })
    return {
      column,
      width: width[column],
      min,
      max: Math.max(max, width[column] ?? 0),
      onResize: resize,
      onCommit: commit,
      onReset: reset,
    }
  }

  // Chưa chỉnh gì thì không ghi đè, để CSS tự lo theo cỡ màn.
  const touched = saved.side !== undefined || saved.panel !== undefined
  const style = touched
    ? { '--mq-side-user': `${width.side}px`, ...(width.panel !== null && { '--mq-panel-user': `${width.panel}px` }) }
    : null

  return { shellRef, style, side: columnOf('side'), panel: frame.docked ? columnOf('panel') : null }
}

export default useColumnWidths
