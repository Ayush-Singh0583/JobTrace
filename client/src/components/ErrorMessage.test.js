import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: ErrorMessage } = await vite.ssrLoadModule('/src/components/ErrorMessage.jsx')

test('a missing set links back to problem sets, and drive links keep their default text', () => {
  const html = render(ErrorMessage, { message: 'Missing', backTo: '/admin/sets', backLabel: 'Back to problem sets' })
  assert.match(html, /role="alert".*Missing/)
  assert.match(html, /href="\/admin\/sets".*Back to problem sets/)
  assert.match(render(ErrorMessage, { backTo: '/drives' }), /Back to drives/)
})

test('retry is offered for a temporary error', () => {
  assert.match(render(ErrorMessage, { onRetry() {} }), /Try again/)
})
