import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { render, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: FormField } = await vite.ssrLoadModule('/src/components/FormField.jsx')

const field = { id: 'profile-name', name: 'name', label: 'Full name', hint: 'As on your ID' }

test('the label and hint point to a uniquely named field', () => {
  const html = render(FormField, field)
  assert.match(html, /for="profile-name">Full name/)
  assert.match(html, /<input[^>]*id="profile-name"/)
  assert.match(html, /aria-describedby="profile-name-hint"/)
  assert.match(html, /id="profile-name-hint">As on your ID/)
  assert.doesNotMatch(html, /aria-invalid="true"/)
})

test('selects and text areas describe an error instead of a hint', () => {
  for (const as of ['select', 'textarea']) {
    const html = render(FormField, { ...field, as, error: 'Try again', children: as === 'select' ? createElement('option') : undefined })
    assert.ok(html.includes('<' + as))
    assert.match(html, /aria-invalid="true"/)
    assert.match(html, /aria-describedby="profile-name-error"/)
    assert.match(html, /id="profile-name-error">Try again/)
    assert.doesNotMatch(html, /As on your ID/)
  }
})
