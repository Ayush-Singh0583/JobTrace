import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: ConfirmDialog } = await vite.ssrLoadModule('/src/components/ConfirmDialog.jsx')

test('confirmation is primary unless the action is dangerous', () => {
  const html = render(ConfirmDialog, { open: true, title: 'Publish?', confirmLabel: 'Publish' })
  assert.match(html, /btn-primary"[^>]*>Publish/)
  assert.doesNotMatch(html, /btn-danger/)
  assert.match(render(ConfirmDialog, { open: true, danger: true, confirmLabel: 'Delete' }), /btn-danger"[^>]*>Delete/)
})

test('a busy dialog disables both buttons and shows errors inside it', () => {
  const html = render(ConfirmDialog, { open: true, busy: true, error: 'Please wait' })
  assert.equal(html.match(/disabled=""/g).length, 2)
  assert.match(html, /role="alert".*Please wait/)
})
