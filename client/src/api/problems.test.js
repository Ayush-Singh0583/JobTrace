import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { mockStorage, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
beforeEach(mockStorage)
const { getProblems } = await vite.ssrLoadModule('/src/api/problems.js')

test('paging preserves filters and returns the page chosen by the server', async (t) => {
  const last = { items: [{ title: 'Test' }], total: 21, page: 2, pages: 2 }
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(last))
  const query = { topic: 'dp', level: 'hard', status: 'solved', set: 'set-id', page: 3, limit: 20 }
  assert.deepEqual(await getProblems(query), last)
  await getProblems({ page: 1, limit: 5 })
  const params = fetch.mock.calls.map((call) => Object.fromEntries(new URL(call.arguments[0]).searchParams))
  assert.deepEqual(params, [{ ...query, page: '3', limit: '20' }, { page: '1', limit: '5' }])
})
