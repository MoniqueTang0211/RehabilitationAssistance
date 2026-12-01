const { randomUUID } = require('crypto')
const repository = require('../repositories/emergency-contact.repository')
const { BusinessError } = require('../utils/response')
const { PARAM_ERROR } = require('../utils/errorCode')

const MAX_CONTACTS = 10
const PHONE_RE = /^\+?[0-9\s()-]{3,20}$/

function list(userId) {
  return repository.findByUser(userId).map(({ id, name, phone, order }) => ({ id, name, phone, order }))
}

function replace(userId, input) {
  if (!Array.isArray(input)) {
    throw new BusinessError(PARAM_ERROR, '紧急联系人格式不正确')
  }
  if (input.length > MAX_CONTACTS) {
    throw new BusinessError(PARAM_ERROR, `最多可保存 ${MAX_CONTACTS} 位紧急联系人`)
  }

  const contacts = input.map((item) => {
    const name = item && typeof item.name === 'string' ? item.name.trim() : ''
    const phone = item && typeof item.phone === 'string' ? item.phone.trim() : ''
    if (!name || name.length > 40 || !PHONE_RE.test(phone)) {
      throw new BusinessError(PARAM_ERROR, '请检查联系人姓名和电话号码')
    }
    return { id: randomUUID(), name, phone }
  })

  return repository.replaceForUser(userId, contacts)
}

module.exports = { list, replace }
