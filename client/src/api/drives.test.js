import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { mockStorage, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
beforeEach(mockStorage)
const { updateStage } = await vite.ssrLoadModule('/src/api/drives.js')
const { applyToCampusDrive } = await vite.ssrLoadModule('/src/api/campusDrives.js')

test('a stage change or campus application sends confirmation only after a yes', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([options.method, JSON.parse(options.body ?? '{}')])
    return Response.json({})
  })

  await updateStage('id', 'test')
  await updateStage('id', 'applied', true)
  await applyToCampusDrive('id', false)
  await applyToCampusDrive('id', true)
  assert.deepEqual(calls, [
    ['PATCH', { stage: 'test' }],
    ['PATCH', { stage: 'applied', confirmAboveCap: true }],
    ['POST', {}],
    ['POST', { confirmAboveCap: true }],
  ])
})
