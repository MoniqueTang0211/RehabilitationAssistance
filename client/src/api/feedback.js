import request from './request'

export function sendFeedback(content) {
  return request.post('/feedback', { content })
}
