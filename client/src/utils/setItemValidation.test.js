import test from 'node:test'
import assert from 'node:assert/strict'
import { toFormValues, toPayload, validate } from './setItemValidation.js'

test('a question needs a title, topic and level', () => {
  assert.deepEqual(Object.keys(validate(toFormValues(null))).sort(), ['level', 'title', 'topic'])
})

test('the form keeps the number as text, trims the title and can clear old values', () => {
  const values = toFormValues({ title: '  Trees  ', topic: 'trees', level: 'medium', number: 4, notes: ' ' })
  assert.deepEqual(validate(values), {})
  assert.equal(values.number, '4')
  assert.equal(toPayload(values).title, 'Trees')
  assert.equal(toPayload(values).notes, '')
  assert.ok(validate({ ...values, number: '1.5' }).number)
  assert.ok(validate({ ...values, link: 'example.org' }).link)
})
