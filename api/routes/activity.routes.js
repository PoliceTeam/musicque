const express = require('express')
const activityController = require('../controllers/activity.controller')

const router = express.Router()

router.get('/recent', activityController.getRecent)

module.exports = router
