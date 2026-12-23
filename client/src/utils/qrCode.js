// Turns a text into a QR code, written by hand instead of with a library. The standard has 40 sizes,
// 4 repair levels and 8 patterns. We only draw one short link, so one of each is enough:
//   version 6   always 41 x 41 squares, which hold up to 134 characters
//   level L     a scanner can repair about 7% wrong squares: plenty for a picture on a screen
//   pattern 3   see step 4
//
// The steps: 1. text -> bytes   2. add check bytes   3. draw the fixed parts   4. fill in the bytes

const SIZE = 41
const MAX_TEXT_BYTES = 134
const DATA_BYTES = 136 // the text plus its header, always filled up to this size, in 2 blocks of 68
const CHECK_BYTES = 18 // for each block

// Tells the scanner "level L, pattern 3". Copied from the table in the standard.
const FORMAT = '111100010011101'

// ----- 1. Text to bytes -----
// 4 bits "plain bytes follow", 8 bits for the length, the text, 4 empty bits. One letter in hex is 4
// bits, so in hex this is just putting texts together. The rest is filled with two fixed bytes in turn.
function toDataBytes(textBytes) {
  const hex = (byte) => byte.toString(16).padStart(2, '0')
  const joined = '4' + hex(textBytes.length) + textBytes.map(hex).join('') + '0'
  const data = joined.match(/../g).map((pair) => parseInt(pair, 16))
  for (let i = 0; data.length < DATA_BYTES; i++) data.push(i % 2 === 0 ? 0xec : 0x11)
  return data
}

// ----- 2. Check bytes (Reed-Solomon) -----
// Like the check digit on a bank card, but 18 bytes long, so a scanner can also repair mistakes. They are
// the remainder of a division, in a number system made for bytes: adding is XOR, and a product that gets
// bigger than a byte is brought back with 0x11d.
function multiply(a, b) {
  let result = 0
  while (b > 0) {
    if (b & 1) result ^= a
    a <<= 1
    if (a > 255) a ^= 0x11d
    b >>= 1
  }
  return result
}

// What we divide by: (x + 1)(x + 2)(x + 4)(x + 8)... with 18 brackets, multiplied out.
function makeDivisor() {
  let divisor = [1]
  let root = 1
  for (let i = 0; i < CHECK_BYTES; i++) {
    const timesRoot = divisor.map((value) => multiply(value, root))
    divisor = [...divisor, 0].map((value, j) => value ^ (timesRoot[j - 1] ?? 0))
    root = multiply(root, 2)
  }
  return divisor
}

// Long division. What is left at the end are the check bytes.
function checkBytes(block) {
  const divisor = makeDivisor()
  const rest = [...block, ...Array(CHECK_BYTES).fill(0)]
  for (let i = 0; i < block.length; i++) {
    const factor = rest[i]
    divisor.forEach((value, j) => {
      rest[i + j] ^= multiply(value, factor)
    })
  }
  return rest.slice(block.length)
}

// [a1, a2], [b1, b2] -> [a1, b1, a2, b2]. A scratch then damages a little of both blocks, not all of one.
function takeTurns([a, b]) {
  return a.flatMap((byte, i) => [byte, b[i]])
}

// ----- 3. The fixed parts -----
// The square targets a scanner looks for: rings around a middle, each with one colour (true = dark).
const BIG_TARGET = [true, true, false, true, false]
const SMALL_TARGET = [true, false, true]

function drawTarget(grid, row, column, rings) {
  const reach = rings.length - 1
  for (let r = -reach; r <= reach; r++) {
    for (let c = -reach; c <= reach; c++) {
      const isOutside = grid[row + r]?.[column + c] === undefined
      if (!isOutside) grid[row + r][column + c] = rings[Math.max(Math.abs(r), Math.abs(c))]
    }
  }
}

function drawFixedParts(grid) {
  const end = SIZE - 1
  drawTarget(grid, 3, 3, BIG_TARGET)
  drawTarget(grid, 3, end - 3, BIG_TARGET)
  drawTarget(grid, end - 3, 3, BIG_TARGET)
  drawTarget(grid, end - 6, end - 6, SMALL_TARGET)

  // Row 6 and column 6 change colour at every square, so a scanner can count the rows and columns.
  for (let i = 8; i <= end - 8; i++) {
    grid[6][i] = i % 2 === 0
    grid[i][6] = i % 2 === 0
  }

  // The 15 format squares, twice: around the top left target, and next to the other two.
  const places = [0, 1, 2, 3, 4, 5, 7, 8] // 6 is taken by the counting squares
  for (let i = 0; i < 15; i++) {
    const isDark = FORMAT[i] === '1'
    if (i < 8) grid[8][places[i]] = isDark
    else grid[places[14 - i]][8] = isDark
    if (i < 7) grid[end - i][8] = isDark
    else grid[8][end - 14 + i] = isDark
  }
  grid[end - 7][8] = true // always dark
}

// ----- 4. Fill in the bytes -----
// Two columns at a time, from right to left, first going up, then down, and so on. Squares that are
// already drawn are skipped. The colour is turned around in every third diagonal (pattern 3): that breaks
// up big areas of one colour, which are hard to scan. The scanner turns them back.
function fillIn(grid, bits) {
  let next = 0
  let isGoingUp = true
  for (let right = SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right = 5 // column 6 is full
    for (let step = 0; step < SIZE; step++) {
      const row = isGoingUp ? SIZE - 1 - step : step
      for (const column of [right, right - 1]) {
        if (grid[row][column] !== null) continue
        const isTurned = (row + column) % 3 === 0
        grid[row][column] = (bits[next] === '1') !== isTurned
        next += 1
      }
    }
    isGoingUp = !isGoingUp
  }
}

// Returns 41 rows of 41 squares (true = dark), or null when the text is too long.
export function makeQr(text) {
  const textBytes = [...new TextEncoder().encode(text)]
  if (textBytes.length > MAX_TEXT_BYTES) return null

  const data = toDataBytes(textBytes)
  const blocks = [data.slice(0, DATA_BYTES / 2), data.slice(DATA_BYTES / 2)]
  const bytes = [...takeTurns(blocks), ...takeTurns(blocks.map(checkBytes))]
  const bits = bytes.map((byte) => byte.toString(2).padStart(8, '0')).join('')

  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null)) // null = not drawn yet
  drawFixedParts(grid)
  fillIn(grid, bits)
  return grid
}
