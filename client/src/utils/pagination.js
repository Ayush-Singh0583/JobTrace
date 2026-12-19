// How many problems the table shows on one page.
export const PAGE_SIZE = 20

// How many pages a list of this size needs. An empty list still has one (empty) page.
export function countPages(itemCount, pageSize = PAGE_SIZE) {
  return Math.max(1, Math.ceil(itemCount / pageSize))
}

// The page buttons to draw, like the numbers under a manga chapter list.
// A few pages: all of them. Many pages: the first, the last, the current one and its
// neighbours, with a gap marker where numbers are left out.
//   pageNumbers(1, 4)   -> [1, 2, 3, 4]
//   pageNumbers(5, 12)  -> [1, 'gap-before', 4, 5, 6, 'gap-after', 12]
export function pageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const shown = new Set([1, total, current - 1, current, current + 1])
  const numbers = [...shown].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)

  const result = []
  numbers.forEach((n, i) => {
    if (i > 0 && n - numbers[i - 1] > 1) {
      // A name that says which side the gap is on, so each gap has its own React key.
      result.push(n < current ? 'gap-before' : 'gap-after')
    }
    result.push(n)
  })
  return result
}
