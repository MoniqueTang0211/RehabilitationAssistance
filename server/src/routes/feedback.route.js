const express = require('express')
const feedbackService = require('../services/feedback.service')
const { ok } = require('../utils/response')

const router = express.Router()

router.post('/', (req, res) => {
  res.json(ok(feedbackService.submitFeedback(req.userId, req.body)))
})

module.exports = router
