import { makeQr } from '../utils/qrCode'

const EDGE = 4 // scanners need an empty edge of 4 squares around a QR code to find it

// A QR code as a picture (SVG). It is black on white in the dark theme too: many scanners cannot read
// light squares on a dark background. It is drawn here in the browser, so the text goes nowhere.
//   text   what the QR code says. When it is too long nothing is shown (see utils/qrCode.js)
//   label  what a screen reader says in place of the picture
function QrCode({ text, label }) {
  const rows = makeQr(text)
  if (!rows) return null

  const size = rows.length + 2 * EDGE
  // For each dark square: go to its corner, then draw right, down and left, and close it.
  const squares = rows.flatMap((row, y) => row.map((isDark, x) => (isDark ? `M${x + EDGE} ${y + EDGE}h1v1h-1z` : '')))

  return (
    <svg className="qr-code" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect width={size} height={size} fill="var(--qr-paper)" />
      <path d={squares.join('')} fill="var(--qr-ink)" />
    </svg>
  )
}

export default QrCode
