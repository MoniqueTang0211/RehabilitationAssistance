const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { after, before, test } = require('node:test')
const { PARAM_ERROR } = require('../src/utils/errorCode')

let dataDir
let feedbackService

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'elder-rehab-feedback-'))
  process.env.DATA_DIR = dataDir
  feedbackService = require('../src/services/feedback.service')
  await fs.writeFile(path.join(dataDir, 'feedback.json'), '[]', 'utf8')
})

after(async () => {
  if (dataDir) {
    await fs.rm(dataDir, { recursive: true, force: true })
  }
  delete process.env.DATA_DIR
})

test('feedback is trimmed, persisted to its account and validated', async () => {
  const feedback = feedbackService.submitFeedback('user-001', {
    content: '  字体切换后按钮请保留完整  '
  })

  assert.equal(feedback.userId, 'user-001')
  assert.equal(feedback.content, '字体切换后按钮请保留完整')
  assert.ok(Number.isFinite(Date.parse(feedback.createdAt)))
  assert.deepEqual(
    JSON.parse(await fs.readFile(path.join(dataDir, 'feedback.json'), 'utf8')),
    [feedback]
  )

  assert.throws(
    () => feedbackService.submitFeedback('user-001', { content: '   ' }),
    (error) => error.code === PARAM_ERROR
  )
  assert.throws(
    () => feedbackService.submitFeedback('user-001', { content: '字'.repeat(301) }),
    (error) => error.code === PARAM_ERROR
  )
})
