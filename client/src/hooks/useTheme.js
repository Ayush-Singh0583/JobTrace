import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import favicon from '/favicon.svg?raw'

const STORAGE_KEY = 'theme'
const RIPPLE_MS = 500

// Put the theme on <html> (the CSS reads it) and remember it for next visit.
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked (private mode). The theme still changes for this visit.
  }
}

// The theme script in index.html already chose the first theme, so we just read it back.
function readTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

// useTheme gives the current theme and a function to flip it.
// toggleTheme(button) grows a circle from that button when the browser can do it;
// otherwise it switches instantly.
function useTheme() {
  const [theme, setTheme] = useState(readTheme)

  // A standalone SVG cannot read the page's theme variables.
  useEffect(() => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const icon = favicon.replace('currentColor', accent)
    document.querySelector('link[rel="icon"]').href = `data:image/svg+xml,${encodeURIComponent(icon)}`
  }, [theme])

  function toggleTheme(origin) {
    const next = theme === 'dark' ? 'light' : 'dark'
    const switchNow = () => {
      applyTheme(next)
      setTheme(next)
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduceMotion || !origin) {
      switchNow()
      return
    }

    // Centre of the button, and the distance from it to the farthest screen corner.
    // A circle that big is guaranteed to cover the whole screen.
    const box = origin.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

    // The browser takes a picture of the old page, runs this function, then takes a picture of
    // the new page. flushSync makes React finish its update inside the function.
    const transition = document.startViewTransition(() => {
      flushSync(switchNow)
    })

    // Once both pictures exist, reveal the new one through a circle that grows from the button.
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
          },
          {
            duration: RIPPLE_MS,
            easing: 'ease-in-out',
            pseudoElement: '::view-transition-new(root)',
          },
        )
      })
      .catch(() => {
        // The transition was skipped (for example the tab was hidden). The theme already changed.
      })
  }

  return { theme, toggleTheme }
}

export default useTheme
