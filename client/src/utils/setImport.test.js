import test from 'node:test'
import assert from 'node:assert/strict'
import { checkSetItems, sheetToSetItems } from './setImport.js'

const CSV = [
  'Done,#,Topic,Question,Difficulty,Link,Companies,Remarks',
  'TRUE,1,Arrays,Two Sum,Easy,https://example.com/a,"Amazon, Google",use a map',
  'FALSE,2,Binary Trees,Invert Tree,Medium,,,',
].join('\n')

test('a sheet becomes set items, with the sheet words mapped and the Done column ignored', () => {
  const { items, error } = sheetToSetItems(CSV)
  assert.equal(error, '')
  assert.equal(items.length, 2)
  assert.deepEqual(items[0], {
    number: '1',
    title: 'Two Sum',
    link: 'https://example.com/a',
    topic: 'arrays',
    level: 'easy',
    companies: 'Amazon, Google',
    notes: 'use a map',
  })
  assert.equal(items[1].topic, 'trees')
  assert.equal('status' in items[0], false)
})

test('a file that cannot be used gives the same error as the user import', () => {
  assert.equal(sheetToSetItems('').error, 'The file is empty.')
  assert.match(sheetToSetItems('Topic,Question\narrays,Two Sum').error, /missing the column: Difficulty/)
})

test('checkSetItems separates good rows from bad ones, naming the row and the reason', () => {
  const item = (over) => ({ number: '', title: 'Two Sum', link: '', topic: 'arrays', level: 'easy', companies: '', notes: '', ...over })
  const { good, bad } = checkSetItems([
    item({}),
    item({ title: 'X' }), // row 2: too short
    item({ title: 'Cooking', topic: 'cooking' }), // row 3: unknown topic
    item({ title: 'Hardish', level: 'extreme' }), // row 4: unknown level
    item({ title: 'two sum' }), // row 5: same title as row 1
    item({ title: 'Valid Parentheses', topic: 'stack-queue' }),
  ])
  assert.equal(good.length, 2)
  assert.deepEqual(
    bad.map((b) => [b.row, b.message]),
    [
      [2, 'Title must be at least 2 characters'],
      [3, 'Topic "cooking" is not known'],
      [4, 'Level "extreme" is not known'],
      [5, 'Two items have the same title'],
    ],
  )
})
