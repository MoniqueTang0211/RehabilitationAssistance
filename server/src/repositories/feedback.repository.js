const { readJson, writeJson } = require('../utils/jsonFile')
const { BusinessError } = require('../utils/response')
const { DATA_ERROR } = require('../utils/errorCode')

const FILE = 'feedback.json'

function insert(record) {
  const records = readJson(FILE)
  if (!Array.isArray(records)) {
    throw new BusinessError(DATA_ERROR, `数据格式错误：${FILE}`)
  }
  records.push(record)
  writeJson(FILE, records)
  return record
}

module.exports = { insert }
