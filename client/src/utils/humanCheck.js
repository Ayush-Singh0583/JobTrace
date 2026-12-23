// The browser's half of the "are you human" puzzle (server: utils/humanCheck.js).
// It tries 0, 1, 2, ... until   sha256(puzzle + "." + number)   starts with enough zero bits.
// That is about 33,000 tries on average: usually well under a second on a laptop, longer on a slow phone.
// The server checks the answer with a single hash.

const BATCH = 500 // hashes started together: much faster than waiting for them one by one

function startsWithZeroBits(hash, bits) {
  return new DataView(hash).getUint32(0) >>> (32 - bits) === 0
}

// { puzzle, bits } from the server -> the answer for the X-Human-Check header.
export async function solvePuzzle({ puzzle, bits }) {
  const encoder = new TextEncoder()
  for (let start = 0; ; start += BATCH) {
    const answers = Array.from({ length: BATCH }, (_, i) => `${puzzle}.${start + i}`)
    const hashes = await Promise.all(answers.map((answer) => crypto.subtle.digest('SHA-256', encoder.encode(answer))))
    const found = hashes.findIndex((hash) => startsWithZeroBits(hash, bits))
    if (found !== -1) return answers[found]
  }
}
