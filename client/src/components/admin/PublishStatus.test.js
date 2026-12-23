import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: PublishStatus } = await vite.ssrLoadModule('/src/components/admin/PublishStatus.jsx')

const job = { usersTotal: 1000, usersDone: 200, added: 90, skipped: 110 }

test('a running job shows users and progress, including before the first batch', () => {
  const html = render(PublishStatus, { job: { ...job, status: 'running' } })
  assert.match(html, /role="status".*Publishing\.\.\. 200 of 1000 users/s)
  assert.match(html, /aria-valuenow="20"/)
  const empty = render(PublishStatus, { job: { status: 'running', usersDone: 0, usersTotal: 0 } })
  assert.doesNotMatch(empty, /NaN|Infinity/)
})

test('only a completed job shows a summary and a failed job explains retrying', () => {
  assert.equal(render(PublishStatus, {}), '')
  assert.match(render(PublishStatus, { job: { ...job, status: 'done' } }), /1000 users.*90 problems added.*110 skipped/)
  assert.match(render(PublishStatus, { job: { ...job, status: 'failed' } }), /Publish again.*safe.*twice/)
})
