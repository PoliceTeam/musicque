const progress = require('../services/playbackProgress.service')
const { resolveUserFromToken } = require('../services/auth.service')

const AUTH_TTL_MS = 60 * 1000
const WINDOW_MS = 10 * 1000
// Bình thường 5 tin mỗi 10 giây (2 giây một lần), phần dư dành cho tua, dừng, đổi bài.
const MAX_REPORTS_PER_WINDOW = 40

module.exports = (socket) => {
  let auth = null
  let windowStart = -Infinity
  let reports = 0

  // Nhớ kết quả theo token để không truy DB mỗi 2 giây; hết hạn sớm để kịp thấy bị hạ quyền hay đăng xuất.
  const isAdmin = (token, now) => {
    if (!auth || auth.token !== token || now - auth.at > AUTH_TTL_MS) {
      auth = {
        token,
        at: now,
        admin: resolveUserFromToken(token, socket.handshake?.headers?.cookie).then(
          (user) => user?.role === 'admin',
          () => {
            auth = null
            return false
          },
        ),
      }
    }
    return auth.admin
  }

  socket.on('player:progress', async (data) => {
    const now = Date.now()
    if (now - windowStart >= WINDOW_MS) {
      windowStart = now
      reports = 0
    }
    reports += 1
    if (reports > MAX_REPORTS_PER_WINDOW) return

    const state = progress.parse(data)
    if (!state || !(await isAdmin(data.token, now)) || !socket.connected) return
    const accepted = progress.report(socket.id, state)
    if (accepted) socket.nsp.emit('player_progress', accepted)
  })

  socket.on('player:sync', () => {
    const state = progress.snapshot()
    if (state) socket.emit('player_progress', state)
  })

  socket.on('disconnect', () => {
    const state = progress.release(socket.id)
    if (state) socket.nsp.emit('player_progress', state)
  })
}
