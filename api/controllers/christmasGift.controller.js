const service = require('../services/christmasGift.service')

// GET /api/christmas/state — public; có token thì kèm hộp quà của chính mình
exports.getState = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.status(200).json(await service.getState(req.user))
  } catch (error) {
    console.error('[Christmas] Không tải được trạng thái hộp quà:', error)
    res.status(500).json({ message: 'Không tải được hộp quà Giáng sinh' })
  }
}

// POST /api/christmas/open — mở hộp quà hôm nay (1 lần/ngày)
exports.openGift = async (req, res) => {
  try {
    res.status(200).json(await service.openGift(req.user, req.app.get('io')))
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message, code: error.code })
    console.error('[Christmas] Lỗi mở hộp quà:', error)
    res.status(500).json({ message: 'Không mở được hộp quà, thử lại nhé' })
  }
}

// POST /api/christmas/gifts/:id/react { emoji } — thả cảm xúc cho lượt mở quà của người khác
exports.react = async (req, res) => {
  try {
    res.status(200).json(await service.react(req.user, req.params.id, req.body?.emoji, req.app.get('io')))
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message, code: error.code })
    console.error('[Christmas] Lỗi thả cảm xúc:', error)
    res.status(500).json({ message: 'Không thả được cảm xúc, thử lại nhé' })
  }
}
