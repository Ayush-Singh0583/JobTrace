import test from 'node:test'
import assert from 'node:assert/strict'
import { csvFileName } from './download.js'

test('the file name uses the company, in lowercase with dashes, and the date', () => {
  const date = new Date('2026-12-20T10:00:00Z')
  assert.equal(csvFileName('Northwind', date), 'applicants-northwind-2026-12-20.csv')
  assert.equal(csvFileName('Tata Consultancy Services (TCS)', date), 'applicants-tata-consultancy-services-tcs-2026-12-20.csv')
})

test('odd characters and an empty name cannot break the file name', () => {
  const date = new Date('2026-12-20T10:00:00Z')
  assert.equal(csvFileName('../../etc/passwd "x"', date), 'applicants-etc-passwd-x-2026-12-20.csv')
  assert.equal(csvFileName('!!!', date), 'applicants-drive-2026-12-20.csv')
})
