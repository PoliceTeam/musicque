const songLibrary = require('../services/songLibrary.service')
const youtube = require('../services/youtube.service')

const sendError = (res, error) => {
  if (!error.status) console.error('[Thư viện nhạc] Lỗi:', error)
  res.status(error.status || 500).json({ message: error.status ? error.message : 'Lỗi server' })
}

exports.getLibrary = async (req, res) => {
  try {
    res.status(200).json({ items: await songLibrary.list({ q: req.query.q, limit: req.query.limit }) })
  } catch (error) {
    sendError(res, error)
  }
}

exports.search = async (req, res) => {
  try {
    const result = await youtube.search(req.query.q, req.user._id)
    res.status(200).json({ ...result, items: await songLibrary.withQueueState(result.items) })
  } catch (error) {
    sendError(res, error)
  }
}

exports.preview = async (req, res) => {
  try {
    const youtubeId = youtube.parseVideoId(req.query.url)
    if (!youtubeId) return res.status(400).json({ message: 'URL YouTube không hợp lệ' })

    const video = await youtube.getVideo(youtubeId)
    if (!video) {
      return res.status(404).json({
        message: 'Không tìm thấy video hoặc video không ở trạng thái công khai',
      })
    }
    const [item] = await songLibrary.withQueueState([video])
    res.status(200).json(item)
  } catch (error) {
    sendError(res, error)
  }
}
