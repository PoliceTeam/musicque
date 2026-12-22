const express = require('express')
const lookbackController = require('../controllers/lookback.controller')
const { authenticate } = require('../middlewares/auth.middleware')

const router = express.Router()

router.get('/system', lookbackController.getSystem)
router.get('/shares', lookbackController.listShares)
router.get('/me', authenticate, lookbackController.getMine)
router.post('/share', authenticate, lookbackController.share)
router.delete('/share/:cardKey', authenticate, lookbackController.unshare)

module.exports = router
