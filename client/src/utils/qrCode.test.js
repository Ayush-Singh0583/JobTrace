import test from 'node:test'
import assert from 'node:assert/strict'
import { makeQr } from './qrCode.js'

const LINK = 'otpauth://totp/JobTrace:asha%40JobTrace?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=JobTrace'

// The same link drawn by another QR program (the one that comes with npm): each row of squares as a
// hex number, dark = 1.
const EXPECTED = [
  '1fd2bd2817f', '104c85f9141', '175818e105d', '175773c6d5d', '175dc924e5d', '10400b1c741',
  '1fd5555557f', '60961800', '1e5d06c1e9d', '1b1f71e5b70', 'c6d4834c56', '1682d70d571',
  'bdd0690234', '3b71cf3a87', '13c638acbcb', '149253e059a', '552ecc5b6', '53d4cb6909',
  '1844f85fca8', '1190d08eb1f', '1249c71dd65', 'b2124917f9', '74b54b58de', '18b09609482',
  '1f86147801', 'fbb1e170ef', '2649348fd1', 'e8361c63c8', '5fe4924699', 'c0d4f1610c', '105306fad20',
  '2b97e56f3f', 'b4ae8b5ff2', '18fb09518', '1fc685e8356', '104608e3312', '174e71c51f4',
  '1756492fd96', '17518bd568b', '105120d73da', '1fda0ce93b6',
]

test('draws the same picture as another QR program', () => {
  const rows = makeQr(LINK).map((row) => parseInt(row.map(Number).join(''), 2).toString(16))
  assert.deepEqual(rows, EXPECTED)
})

test('a text that is too long gives null, so the page can fall back to the key', () => {
  assert.equal(makeQr('x'.repeat(134)).length, 41)
  assert.equal(makeQr('x'.repeat(135)), null)
})
