const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { after, before, test } = require('node:test')
const { PARAM_ERROR } = require('../src/utils/errorCode')

let dataDir
let service

before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'elder-rehab-emergency-'))
  process.env.DATA_DIR = dataDir
  await fs.writeFile(path.join(dataDir, 'emergencyContacts.json'), '[]', 'utf8')
  service = require('../src/services/emergency-contact.service')
})

after(async () => {
  if (dataDir) await fs.rm(dataDir, { recursive: true, force: true })
  delete process.env.DATA_DIR
})

test('emergency contacts are ordered, persisted and isolated by user', async () => {
  const saved = service.replace('user-a', [
    { name: '女儿', phone: '12345' },
    { name: '邻居', phone: '54321' }
  ])
  assert.deepEqual(saved.map((contact) => contact.order), [0, 1])
  assert.deepEqual(service.list('user-a').map((contact) => contact.name), ['女儿', '邻居'])
  assert.deepEqual(service.list('user-b'), [])
  assert.deepEqual(service.replace('user-a', [{ name: '儿子', phone: '67890' }]).map((contact) => contact.name), ['儿子'])
  assert.deepEqual(service.list('user-a').map((contact) => contact.order), [0])
})

test('emergency contact input is validated and limited', () => {
  assert.throws(() => service.replace('user-a', [{ name: '', phone: '12345' }]), (error) => error.code === PARAM_ERROR)
  assert.throws(() => service.replace('user-a', [{ name: '家人', phone: 'not-a-phone' }]), (error) => error.code === PARAM_ERROR)
  assert.throws(
    () => service.replace('user-a', Array.from({ length: 11 }, (_, i) => ({ name: `家人${i}`, phone: `12345${i}` }))),
    (error) => error.code === PARAM_ERROR
  )
})
