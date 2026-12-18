import test from 'node:test'
import assert from 'node:assert/strict'
import { sheetToProblems } from './problemImport.js'

const HEADER = 'Done,#,Topic,Question,Difficulty,Link,Companies,Remarks'

test('maps one sheet row to a problem', () => {
  const csv = `${HEADER}\nTRUE,3,Arrays,Maximum-Subarray,Easy,https://leetcode.com/problems/maximum-subarray/,"Microsoft + Facebook, Amazon",use Kadane's Algorithm`
  const { problems, error } = sheetToProblems(csv)
  assert.equal(error, '')
  assert.deepEqual(problems, [
    {
      title: 'Maximum-Subarray',
      topic: 'arrays',
      level: 'easy',
      status: 'solved',
      number: '3',
      link: 'https://leetcode.com/problems/maximum-subarray/',
      companies: 'Microsoft + Facebook, Amazon',
      notes: "use Kadane's Algorithm",
    },
  ])
})

test('Done FALSE (or anything but TRUE) becomes todo, TRUE in any case becomes solved', () => {
  const csv = `${HEADER}\nFALSE,1,Graphs,A,Hard,,,\ntrue,2,Graphs,B,Hard,,,\n,3,Graphs,C,Hard,,,`
  const { problems } = sheetToProblems(csv)
  assert.deepEqual(problems.map((p) => p.status), ['todo', 'solved', 'todo'])
})

test('every sheet topic maps to the app topic', () => {
  const pairs = {
    Arrays: 'arrays',
    Strings: 'strings',
    '2D Arrays': '2d-arrays',
    'Searching & Sorting': 'searching-sorting',
    Backtracking: 'backtracking',
    'Linked List': 'linked-list',
    'Stacks & Queues': 'stack-queue',
    Greedy: 'greedy',
    'Binary Trees': 'trees',
    'Binary Search Trees': 'binary-search-trees',
    'Heaps & Hashing': 'heap',
    Graphs: 'graphs',
    Tries: 'tries',
    DP: 'dp',
    'Bit Manipulation': 'bit-manipulation',
  }
  const rows = Object.keys(pairs).map((topic) => `FALSE,1,${topic},Q ${topic},Easy,,,`)
  const { problems } = sheetToProblems(`${HEADER}\n${rows.join('\n')}`)
  assert.deepEqual(problems.map((p) => p.topic), Object.values(pairs))
})

test('difficulty maps to a lower-case level, and an unknown word is passed on for the server to reject', () => {
  const csv = `${HEADER}\nFALSE,1,Arrays,A,Easy,,,\nFALSE,2,Arrays,B,MEDIUM,,,\nFALSE,3,Arrays,C,Hard,,,\nFALSE,4,Cooking,D,Tricky,,,`
  const { problems } = sheetToProblems(csv)
  assert.deepEqual(problems.map((p) => p.level), ['easy', 'medium', 'hard', 'Tricky'])
  assert.equal(problems[3].topic, 'Cooking')
})

test('the order of the columns does not matter, and extra spaces are trimmed', () => {
  const csv = 'Question , Topic,Difficulty,Done\n Two Sum ,Arrays, Easy ,TRUE'
  const { problems } = sheetToProblems(csv)
  assert.equal(problems[0].title, 'Two Sum')
  assert.equal(problems[0].topic, 'arrays')
  assert.equal(problems[0].level, 'easy')
  assert.equal(problems[0].status, 'solved')
})

test('a short row does not crash: missing cells are empty text', () => {
  const { problems } = sheetToProblems(`${HEADER}\nTRUE,1,Arrays,Two Sum,Easy`)
  assert.equal(problems[0].link, '')
  assert.equal(problems[0].notes, '')
})

test('a file without the needed columns, an empty file and a header-only file give an error', () => {
  assert.match(sheetToProblems('Name,Age\nA,1').error, /missing the column: Topic, Question, Difficulty/)
  assert.match(sheetToProblems('').error, /empty/)
  assert.match(sheetToProblems(HEADER).error, /no problems/)
})

test('more than 500 rows gives an error and no problems', () => {
  const rows = Array.from({ length: 501 }, (_, i) => `FALSE,${i},Arrays,Q${i},Easy,,,`)
  const result = sheetToProblems(`${HEADER}\n${rows.join('\n')}`)
  assert.equal(result.problems.length, 0)
  assert.match(result.error, /at most 500/)
})
