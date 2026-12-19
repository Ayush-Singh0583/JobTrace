import test from 'node:test'
import assert from 'node:assert/strict'
import { countPages, pageNumbers } from './pagination.js'

test('countPages: 80 items at 20 per page is 4 pages, 81 is 5, and an empty list is 1', () => {
  assert.equal(countPages(80), 4)
  assert.equal(countPages(81), 5)
  assert.equal(countPages(20), 1)
  assert.equal(countPages(1), 1)
  assert.equal(countPages(0), 1)
})

test('pageNumbers: up to 7 pages shows every page', () => {
  assert.deepEqual(pageNumbers(1, 1), [1])
  assert.deepEqual(pageNumbers(2, 4), [1, 2, 3, 4])
  assert.deepEqual(pageNumbers(4, 7), [1, 2, 3, 4, 5, 6, 7])
})

test('pageNumbers: many pages keep the first, the last and the neighbours of the current page', () => {
  assert.deepEqual(pageNumbers(1, 12), [1, 2, 'gap-after', 12])
  assert.deepEqual(pageNumbers(5, 12), [1, 'gap-before', 4, 5, 6, 'gap-after', 12])
  assert.deepEqual(pageNumbers(12, 12), [1, 'gap-before', 11, 12])
})

test('pageNumbers: no gap marker when no number is left out', () => {
  assert.deepEqual(pageNumbers(3, 8), [1, 2, 3, 4, 'gap-after', 8])
  assert.deepEqual(pageNumbers(6, 8), [1, 'gap-before', 5, 6, 7, 8])
})
