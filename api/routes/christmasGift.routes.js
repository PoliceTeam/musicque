const router = require('express').Router()
const controller = require('../controllers/christmasGift.controller')
const { authenticate, optionalAuthenticate } = require('../middlewares/auth.middleware')

router.get('/state', optionalAuthenticate, controller.getState)
router.post('/open', authenticate, controller.openGift)
router.post('/gifts/:id/react', authenticate, controller.react)
module.exports = router
