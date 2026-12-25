/**
 * Server chỉ trả về một câu lỗi, không kèm tên ô. Đoán ô liên quan để báo ngay dưới ô đó;
 * trả null khi là lỗi chung (mất mạng, lỗi server) — lúc đó báo sát nút gửi.
 */
export const authErrorField = (message, mode) => {
  const text = String(message || '')
  if (mode === 'login') return /mật khẩu/i.test(text) ? 'password' : null
  if (/^thông tin không hợp lệ/i.test(text)) return null
  if (/^tên đăng nhập/i.test(text)) return 'username'
  if (/^email/i.test(text)) return 'email'
  if (/^mật khẩu hiện tại/i.test(text)) return 'currentPassword'
  return /^mật khẩu/i.test(text) ? 'password' : null
}

export const readableError = (message) =>
  /network error|timeout|status code/i.test(message || '') ? 'Không kết nối được máy chủ. Thử lại sau ít phút.' : message

const PREFIX = /^đăng nhập để\s+/i

/**
 * Tiêu đề modal lấy thẳng lý do người dùng đang làm dở: "Đăng nhập để vote cho bài hát".
 * Sang đăng ký thì đổi vế đầu. Lý do là câu trọn vẹn khác mẫu thì giữ nguyên.
 */
export const authTitle = (mode, reason) => {
  const verb = mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập'
  const text = String(reason || '').trim().replace(/\.$/, '')
  if (!text) return verb
  const goal = text.replace(PREFIX, '')
  const isGoal = goal !== text || text[0] === text[0].toLowerCase()
  return isGoal ? `${verb} để ${goal}` : text
}
