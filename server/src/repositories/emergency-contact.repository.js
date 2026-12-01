// 用户紧急联系人数据访问：仅负责 contacts.json 的读写
const { readJson, writeJson } = require('../utils/jsonFile')

const FILE = 'emergencyContacts.json'

function findByUser(userId) {
  const all = readJson(FILE)
  return all
    .filter((contact) => contact.userId === userId)
    .sort((a, b) => a.order - b.order)
}

function replaceForUser(userId, contacts) {
  const all = readJson(FILE).filter((contact) => contact.userId !== userId)
  const records = contacts.map((contact, order) => ({
    id: contact.id,
    userId,
    name: contact.name,
    phone: contact.phone,
    order
  }))
  writeJson(FILE, [...all, ...records])
  return records.map(({ id, name, phone, order }) => ({ id, name, phone, order }))
}

module.exports = { findByUser, replaceForUser }
