const lookback = require('../services/lookback.service')

const fail = (res, error) => {
  if (error.status) return res.status(error.status).json({ message: error.message })
  console.error('[Lookback] Lỗi:', error.message)
  return res.status(500).json({ message: 'Lỗi server', error: error.message })
}

// GET /api/lookback/system — story của cả văn phòng (công khai)
exports.getSystem = async (req, res) => {
  try {
    res.status(200).json(await lookback.getSystem())
  } catch (error) {
    fail(res, error)
  }
}

// GET /api/lookback/me — story riêng của user đang đăng nhập
exports.getMine = async (req, res) => {
  try {
    res.status(200).json(await lookback.getMine(req.user._id))
  } catch (error) {
    fail(res, error)
  }
}

// POST /api/lookback/share { cardKey } — chia sẻ một thẻ cá nhân lên feed
exports.share = async (req, res) => {
  try {
    const cardKey = String(req.body?.cardKey || '')
    const share = await lookback.shareCard(req.user, cardKey, req.app.get('io'))
    res.status(201).json({ share })
  } catch (error) {
    fail(res, error)
  }
}

// DELETE /api/lookback/share/:cardKey — gỡ thẻ của chính mình khỏi feed
exports.unshare = async (req, res) => {
  try {
    await lookback.unshareCard(req.user, req.params.cardKey, req.app.get('io'))
    res.status(200).json({ ok: true })
  } catch (error) {
    fail(res, error)
  }
}

// GET /api/lookback/shares?limit= — các thẻ đã được chia sẻ gần đây (công khai)
exports.listShares = async (req, res) => {
  try {
    res.status(200).json({ shares: await lookback.listShares(req.query.limit) })
  } catch (error) {
    fail(res, error)
  }
}
