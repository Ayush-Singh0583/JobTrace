import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../../componentTest.js'
import { BRANCHES, BRANCH_NAMES } from '../../constants.js'

const vite = await startVite()
after(() => vite.close())
const { default: CampusDriveForm } = await vite.ssrLoadModule('/src/components/admin/CampusDriveForm.jsx')

test('the office sees each code and name, with old restrictions flagged for review', () => {
  const drive = { company: 'Example', role: 'Intern', eligibility: { branches: ['ISE', 'Old name'] } }
  const html = render(CampusDriveForm, { drive, cancelTo: '/admin/drives' })
  for (const code of BRANCHES) {
    assert.ok(html.includes('value="' + code + '"'))
    assert.ok(html.includes(BRANCH_NAMES[code]))
  }
  assert.equal(html.match(/checked=""/g).length, 1)
  assert.match(html, /No branch ticked means every branch may apply/)
  assert.match(html, /Select all.*Clear.*saved branch is no longer listed/)
})
