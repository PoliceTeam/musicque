const express = require('express')
const Session = require('../models/session.model')
const { requireAdmin } = require('../middlewares/auth.middleware')
const sessionController = require('../controllers/session.controller')

const router = express.Router()

// Bắt đầu phiên mới (chỉ admin)
router.post('/start', requireAdmin, sessionController.startSession)

// Kết thúc phiên hiện tại (chỉ admin)
router.post('/end', requireAdmin, sessionController.endSession)

// Lấy thông tin phiên hiện tại
router.get('/current', sessionController.getCurrentSession)

// Tổng quan phiên cho màn hình điều khiển (chỉ admin)
router.get('/overview', requireAdmin, sessionController.getSessionOverview)

// Lấy playlist của phiên
router.get('/:sessionId/playlist', sessionController.getSessionPlaylist)

module.exports = router
