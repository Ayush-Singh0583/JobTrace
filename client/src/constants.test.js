import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as client from './constants.js'

const require = createRequire(import.meta.url)
const server = require('../../server/src/config/constants.js')

test('client lists match the API, including their order', () => {
  for (const name of ['STAGES', 'DRIVE_SOURCES', 'BRANCHES', 'TOPICS', 'LEVELS', 'PROBLEM_STATUSES']) {
    assert.deepEqual(client[name], server[name], name)
  }
  assert.equal(client.PLACEMENT_CAP_LPA, server.PLACEMENT_CAP_LPA)
  assert.equal(client.MAX_IMPORT_ROWS, server.MAX_IMPORT_ROWS)
})

test('each branch code has the full name used on both forms', () => {
  assert.deepEqual(Object.keys(client.BRANCH_NAMES), client.BRANCHES)
  assert.deepEqual(Object.values(client.BRANCH_NAMES), [
    'Computer Science', 'Information Science', 'AI and Machine Learning', 'Data Science',
    'Electronics and Communication', 'Electrical and Electronics', 'Electronics and Telecommunication',
    'Electronics and Instrumentation', 'Mechanical', 'Civil', 'Chemical', 'Biotechnology',
    'Aeronautical', 'Industrial Engineering and Management', 'Computer Applications',
  ])
})
