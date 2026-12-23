import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: ShareConfirmDialog } = await vite.ssrLoadModule('/src/components/ShareConfirmDialog.jsx')

test('sharing shows exactly the eight fields and puts the warning before the decision', () => {
  const props = {
    open: true,
    drive: { company: 'Example', role: 'Intern', isAboveCap: true },
    profile: { fullName: 'Student', notes: 'private notes', stage: 'interview', problems: ['Private question'] },
    email: 'student@example.com',
  }
  const html = render(ShareConfirmDialog, props)
  assert.equal(html.match(/<dt>/g).length, 8)
  assert.match(html, /student@example.com.*cap-warning.*Share and apply/s)
  assert.doesNotMatch(html, /private notes|Private question|interview/)
  assert.doesNotMatch(render(ShareConfirmDialog, { ...props, drive: { isAboveCap: false } }), /cap-warning/)
})
