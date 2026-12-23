import test from 'node:test'
import assert from 'node:assert/strict'
import { campusStatusMessage, eligibilityText, formatCampusStatus, sourceLabel } from './campus.js'

test('eligibility is shown as one line, with "all" when nothing limits it', () => {
  assert.equal(eligibilityText({ branches: ['ISE', 'CSE'], minCgpa: 8 }), 'Branches: ISE, CSE · Minimum CGPA 8.0')
  assert.equal(eligibilityText({ branches: [] }), 'All branches · Any CGPA')
  assert.equal(eligibilityText(undefined), 'All branches · Any CGPA')
  assert.equal(eligibilityText({ branches: ['ISE'], minCgpa: 0 }), 'Branches: ISE · Minimum CGPA 0.0')
  assert.equal(eligibilityText({ branches: [], minCgpa: 7.75 }), 'All branches · Minimum CGPA 7.75') // not rounded to 7.8
})

test('the source tag says Campus, and Off-campus for everything else (older drives have no source)', () => {
  assert.equal(sourceLabel({ source: 'campus' }), 'Campus')
  assert.equal(sourceLabel({ source: 'offcampus' }), 'Off-campus')
  assert.equal(sourceLabel({}), 'Off-campus')
})

test('closed and cancelled drives get a clear message, open ones get none', () => {
  assert.match(campusStatusMessage('closed'), /^Closed/)
  assert.match(campusStatusMessage('cancelled'), /^Cancelled/)
  assert.equal(campusStatusMessage('published'), '')
  assert.equal(campusStatusMessage(undefined), '')
})

test('status names are capitalised', () => {
  assert.equal(formatCampusStatus('draft'), 'Draft')
})
