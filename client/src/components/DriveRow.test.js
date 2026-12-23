import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: DriveRow } = await vite.ssrLoadModule('/src/components/DriveRow.jsx')

const drive = { _id: 'd1', company: 'Example', role: 'Intern', source: 'campus', stage: 'interested', campusStatus: 'published' }

test('only a published, interested campus drive links to the application page', () => {
  const html = render(DriveRow, { drive })
  assert.match(html, /href="\/campus"[^>]*>Apply on Campus drives/)
  assert.doesNotMatch(html, /Mark as applied/)
  for (const change of [{ campusStatus: 'closed' }, { campusStatus: 'cancelled' }, { campusStatus: undefined }, { stage: 'applied' }]) {
    assert.doesNotMatch(render(DriveRow, { drive: { ...drive, ...change } }), /Mark as applied|Apply on Campus drives/)
  }
})

test('students can still mark off-campus drives as applied', () => {
  const html = render(DriveRow, { drive: { ...drive, source: 'offcampus' } })
  assert.match(html, /Mark as applied/)
  assert.doesNotMatch(html, /Apply on Campus drives/)
})
