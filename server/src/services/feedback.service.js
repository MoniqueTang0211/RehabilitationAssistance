const feedbackRepository = require('../repositories/feedback.repository')
const { BusinessError } = require('../utils/response')
const { PARAM_ERROR } = require('../utils/errorCode')
const { genId, now } = require('../utils/helper')

const MAX_CONTENT_LENGTH = 300

function submitFeedback(userId, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new BusinessError(PARAM_ERROR, '建议内容格式不正确')
  }
  if (typeof input.content !== 'string') {
    throw new BusinessError(PARAM_ERROR, '请填写建议内容')
  }

  const content = input.content.trim()
  if (!content) {
    throw new BusinessError(PARAM_ERROR, '请填写建议内容')
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    throw new BusinessError(PARAM_ERROR, `建议内容不能超过 ${MAX_CONTENT_LENGTH} 字`)
  }

  return feedbackRepository.insert({
    id: genId(),
    userId,
    content,
    createdAt: now()
  })
}

module.exports = { submitFeedback }
