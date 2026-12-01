const express = require('express')
const router = express.Router()
const service = require('../services/emergency-contact.service')
const { ok, BusinessError } = require('../utils/response')
const { PARAM_ERROR } = require('../utils/errorCode')

router.get('/', (req, res) => {
  res.json(ok(service.list(req.userId)))
})

router.put('/', (req, res, next) => {
  const contacts = req.body && req.body.contacts
  if (!Array.isArray(contacts)) {
    return next(new BusinessError(PARAM_ERROR, '紧急联系人格式不正确'))
  }
  res.json(ok(service.replace(req.userId, contacts)))
})

module.exports = router
