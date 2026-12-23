import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: ResetCodesCard } = await vite.ssrLoadModule('/src/components/ResetCodesCard.jsx')

test('the setup form asks for a password, not a backup code', () => {
  const html = render(ResetCodesCard, { base: '/auth', enabled: false })
  assert.match(html, /for="reset-codes-input">Current password/)
  assert.match(html, /autoComplete="current-password"/i)
  assert.match(html, /Set up reset codes/)
  assert.doesNotMatch(html, /Make new backup codes/)
})

test('a student or admin with no codes left can still make new ones', () => {
  for (const base of ['/auth', '/admin/auth']) {
    const html = render(ResetCodesCard, { base, enabled: true, backupCodesLeft: 0 }).replaceAll('<!-- -->', '')
    assert.match(html, /0 backup codes left/)
    assert.match(html, /Make new backup codes/)
    assert.match(html, /Set up a new phone/)
    assert.doesNotMatch(html, /<code>/)
  }
})
