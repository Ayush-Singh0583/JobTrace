import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: BackupCodes } = await vite.ssrLoadModule('/src/components/BackupCodes.jsx')

test('all eight codes are selectable text with a one-time warning and clear actions', () => {
  const codes = Array.from('ABCDEFGH', (letter) => letter + '7QFA-2MXPD')
  const html = render(BackupCodes, { codes })
  for (const code of codes) assert.ok(html.includes(`<code>${code}</code>`))
  assert.match(html, /lose your phone.*works once.*shown only now/)
  assert.match(html, /Copy all/)
  assert.match(html, /I have saved them/)
})
