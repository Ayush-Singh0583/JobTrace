// Runs before React and before the first paint, so the page never flashes the wrong theme.
// Saved choice first; otherwise the system setting.
;(function () {
  var theme = 'light'
  try {
    var saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') {
      theme = saved
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark'
    }
  } catch {
    // Storage may be blocked. Keep the default theme.
  }
  document.documentElement.dataset.theme = theme
})()
