import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: Pagination } = await vite.ssrLoadModule('/src/components/Pagination.jsx')

test('one page needs no controls', () => {
  assert.equal(render(Pagination, { page: 1, totalPages: 1 }), '')
})

test('marks the current page and disables the button at each end', () => {
  const first = render(Pagination, { page: 1, totalPages: 10 })
  assert.match(first, /disabled="">Previous/)
  assert.match(first, /aria-current="page">1</)
  assert.match(first, /aria-label="Page 10"/)
  assert.match(render(Pagination, { page: 10, totalPages: 10 }), /disabled="">Next/)
})
