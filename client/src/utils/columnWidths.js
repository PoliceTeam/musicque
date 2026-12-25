/**
 * Độ rộng hai cột bên do người dùng tự kéo. Lưu ở localStorage nên mỗi trình duyệt nhớ một kiểu;
 * trang chủ và bảng điều khiển nhớ riêng vì cột phải của hai trang chứa thứ khác nhau.
 */
export const COLUMN_STORAGE_KEY = 'musicque_columns'

/** [nhỏ nhất, lớn nhất] của từng cột; `main` là phần tối thiểu luôn chừa cho cột giữa. */
export const COLUMN_LIMITS = {
  home: { side: [212, 420], panel: [260, 560], main: 540 },
  admin: { side: [212, 380], panel: [340, 640], main: 560 },
}

const clamp = (value, [min, max]) => Math.min(Math.max(value, min), Math.max(min, max))
const isWidth = (value) => Number.isFinite(value) && value > 0

const readAll = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(COLUMN_STORAGE_KEY))
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}

/** Chỉ trả về những cột người dùng đã thật sự chỉnh; cột chưa chỉnh vẫn theo mặc định của từng cỡ màn. */
export const readColumns = (scope) => {
  const { side, panel } = readAll()[scope] || {}
  return { ...(isWidth(side) && { side }), ...(isWidth(panel) && { panel }) }
}

export const writeColumns = (scope, columns) => {
  try {
    // Đọc lại trước khi ghi: tab trang chủ và tab quản trị có thể cùng mở.
    window.localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify({ ...readAll(), [scope]: columns }))
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn kéo được, chỉ là không nhớ cho lần sau.
  }
}

/**
 * Độ rộng thực tế để vẽ. `room` là tổng chỗ cho ba cột (đã trừ khe). Màn hẹp hơn lúc lưu thì hai cột bên
 * cùng co lại để cột giữa còn đủ chỗ; con số đã lưu không đổi nên về lại màn rộng là trở lại như cũ.
 */
export const fitColumns = ({ saved, defaults, room, limits, hasPanel = true }) => {
  const side = clamp(saved.side ?? defaults.side, limits.side)
  if (!hasPanel) return { side: Math.round(clamp(side, [limits.side[0], room - limits.main])), panel: null }

  const panel = clamp(saved.panel ?? defaults.panel, limits.panel)
  const over = side + panel - (room - limits.main)
  if (over <= 0) return { side: Math.round(side), panel: Math.round(panel) }

  const sideSlack = side - limits.side[0]
  const panelSlack = panel - limits.panel[0]
  const ratio = Math.min(1, over / (sideSlack + panelSlack || 1))
  return { side: Math.round(side - sideSlack * ratio), panel: Math.round(panel - panelSlack * ratio) }
}

/** Khoảng được phép kéo của một cột khi cột kia đứng yên. */
export const columnRange = ({ column, other = 0, room, limits }) => {
  const [min, max] = limits[column]
  return [min, Math.max(min, Math.min(max, Math.floor(room - limits.main - other)))]
}
