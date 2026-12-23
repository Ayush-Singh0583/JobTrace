import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { solvePuzzle } from './humanCheck.js'

test('the answer keeps the puzzle and its hash starts with the asked number of zero bits', async () => {
  const answer = await solvePuzzle({ puzzle: 'salt.123.signature', bits: 10 })
  assert.match(answer, /^salt\.123\.signature\.\d+$/)
  const hash = createHash('sha256').update(answer).digest()
  assert.equal(hash.readUInt32BE(0) >>> 22, 0)
})
