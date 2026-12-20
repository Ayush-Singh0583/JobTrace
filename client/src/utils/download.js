// "applicants-northwind-2026-12-20.csv": letters, digits and dashes only.
export function csvFileName(company, date = new Date()) {
  const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'drive'
  return `applicants-${slug}-${date.toISOString().slice(0, 10)}.csv`
}

// Saves a Blob as a file: the browser downloads it as if a link to it was clicked.
export function saveFile(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// "20 Dec 2026, 4:05 pm" in the viewer's own time zone (an export is a moment in time, not a plain date).
export function formatDateTime(isoString) {
  return new Date(isoString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
