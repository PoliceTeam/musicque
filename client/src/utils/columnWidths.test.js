import { beforeEach, describe, expect, it } from 'vitest'
import { COLUMN_LIMITS, COLUMN_STORAGE_KEY, columnRange, fitColumns, readColumns, writeColumns } from './columnWidths'

const limits = COLUMN_LIMITS.home
const defaults = { side: 248, panel: 336 }

describe('columnWidths', () => {
  beforeEach(() => localStorage.clear())

  it('nhớ riêng trang chủ và quản trị', () => {
    writeColumns('home', { side: 300 })
    writeColumns('admin', { panel: 500 })
    expect(readColumns('home')).toEqual({ side: 300 })
    expect(readColumns('admin')).toEqual({ panel: 500 })
  })

  it('bỏ qua dữ liệu lưu bị hỏng', () => {
    for (const bad of ['{oops', 'null', '5', '{"home":{"side":"rộng","panel":-3}}', '{"home":null}']) {
      localStorage.setItem(COLUMN_STORAGE_KEY, bad)
      expect(readColumns('home')).toEqual({})
    }
  })

  it('cột chưa chỉnh giữ mặc định, cột đã chỉnh bị kẹp trong giới hạn', () => {
    expect(fitColumns({ saved: { side: 9999 }, defaults, room: 1800, limits })).toEqual({ side: 420, panel: 336 })
    expect(fitColumns({ saved: { panel: 10 }, defaults, room: 1800, limits })).toEqual({ side: 248, panel: 260 })
  })

  it('màn hẹp lại thì hai cột bên co, cột giữa luôn còn đủ chỗ', () => {
    for (let room = 1220; room <= 1900; room += 20) {
      const { side, panel } = fitColumns({ saved: { side: 420, panel: 560 }, defaults, room, limits })
      expect(room - side - panel).toBeGreaterThanOrEqual(limits.main - 1)
      expect(side).toBeGreaterThanOrEqual(limits.side[0])
      expect(panel).toBeGreaterThanOrEqual(limits.panel[0])
    }
  })

  it('cột phải đã thành ngăn kéo thì chỉ tính cột trái', () => {
    expect(fitColumns({ saved: { side: 420 }, defaults, room: 850, limits, hasPanel: false })).toEqual({ side: 310, panel: null })
  })

  it('khoảng kéo dừng lại khi cột giữa chạm mức tối thiểu', () => {
    expect(columnRange({ column: 'side', other: 336, room: 1248, limits })).toEqual([212, 372])
    expect(columnRange({ column: 'panel', other: 420, room: 1000, limits })).toEqual([260, 260])
  })
})
