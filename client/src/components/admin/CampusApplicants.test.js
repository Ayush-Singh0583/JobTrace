import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { render, startVite } from '../../componentTest.js'

const vite = await startVite()
after(() => vite.close())
const { default: CampusApplicants } = await vite.ssrLoadModule('/src/components/admin/CampusApplicants.jsx')

test('only snapshot fields and the application date are displayed for a student', () => {
  const applicant = {
    fullName: 'Example Student', branch: 'ISE', email: 'student@example.com', appliedAt: '2026-07-01T00:00:00Z',
    notes: 'private note', drives: ['private drive'], stage: 'interview', problems: ['private question'],
  }
  const html = render(CampusApplicants, { applicants: [applicant], exports: [] })
  assert.match(html, /Example Student.*ISE.*student@example.com/)
  assert.doesNotMatch(html, /private|interview/)
})
