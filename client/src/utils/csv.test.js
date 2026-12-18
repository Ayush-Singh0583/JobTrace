// Run with: npm test  (Node's built-in test runner, no library needed)
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv } from './csv.js'

test('splits plain rows and fields', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,2,3'), [
    ['a', 'b', 'c'],
    ['1', '2', '3'],
  ])
})

test('a quoted field can contain commas', () => {
  assert.deepEqual(parseCsv('Done,Companies\nTRUE,"Amazon, Google, Adobe"'), [
    ['Done', 'Companies'],
    ['TRUE', 'Amazon, Google, Adobe'],
  ])
})

test('two quotes inside a quoted field are one quote', () => {
  assert.deepEqual(parseCsv('a,b\n"say ""hi""",x'), [
    ['a', 'b'],
    ['say "hi"', 'x'],
  ])
})

test('a quoted field can contain a line break', () => {
  assert.deepEqual(parseCsv('a,b\n"line one\nline two",x'), [
    ['a', 'b'],
    ['line one\nline two', 'x'],
  ])
})

test('a quoted field keeps an apostrophe and spaces', () => {
  assert.deepEqual(parseCsv("x\n\" use Kadane's Algorithm \""), [['x'], [" use Kadane's Algorithm "]])
})

test('windows line breaks (\\r\\n) and a final line break are handled', () => {
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n'), [
    ['a', 'b'],
    ['1', '2'],
  ])
})

test('empty fields stay empty, also at the end of a row', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,,\n,,3'), [
    ['a', 'b', 'c'],
    ['1', '', ''],
    ['', '', '3'],
  ])
})

test('a byte order mark at the start is ignored', () => {
  assert.deepEqual(parseCsv('﻿Done,Topic\nTRUE,Arrays'), [
    ['Done', 'Topic'],
    ['TRUE', 'Arrays'],
  ])
})

test('blank lines are skipped and an empty text gives no rows', () => {
  assert.deepEqual(parseCsv('a\n\n\nb\n'), [['a'], ['b']])
  assert.deepEqual(parseCsv(''), [])
})

test('a last row without a line break is kept', () => {
  assert.deepEqual(parseCsv('a,b\n1,2'), [
    ['a', 'b'],
    ['1', '2'],
  ])
})
