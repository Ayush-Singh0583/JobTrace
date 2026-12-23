import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { mockStorage, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
beforeEach(mockStorage)
const { watchPublish } = await vite.ssrLoadModule('/src/hooks/useAdminSet.js')

// Run a tick by hand so the tests don't need to sleep for two seconds.
function clock(t) {
  let tick
  t.mock.method(globalThis, 'setInterval', (callback, delay) => {
    assert.equal(delay, 2000)
    tick = callback
    return 1
  })
  t.mock.method(globalThis, 'clearInterval', () => { tick = null })
  return () => tick?.()
}

for (const status of ['done', 'failed']) {
  test(`publishing checks the set every two seconds and stops on ${status}`, async (t) => {
    const tick = clock(t)
    const updates = []
    const jobs = ['running', status]
    const get = t.mock.method(globalThis, 'fetch', async () => Response.json({ publishJob: { status: jobs.shift() } }))
    watchPublish('example', (set) => updates.push(set.publishJob.status), assert.fail)
    await tick()
    await tick()
    await tick()
    assert.deepEqual(updates, ['running', status])
    assert.equal(get.mock.calls.length, 2)
    assert.match(get.mock.calls[0].arguments[0], /\/admin\/sets\/example$/)
  })
}

test('slow polls never overlap and leaving ignores the response already in flight', async (t) => {
  const tick = clock(t)
  let finish
  const get = t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finish = resolve }))
  const updates = []
  const stop = watchPublish('example', (data) => updates.push(data), assert.fail)
  const first = tick()
  await tick()
  stop()
  finish(Response.json({ publishJob: { status: 'done' } }))
  await first
  await tick()
  assert.equal(get.mock.calls.length, 1)
  assert.deepEqual(updates, [])
})
