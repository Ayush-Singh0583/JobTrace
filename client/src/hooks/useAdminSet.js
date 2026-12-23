import { useEffect, useState } from 'react'
import { getSet, getSetStats } from '../api/admin'

// Return a cleanup function so leaving the page also ignores any answer still on its way.
export function watchPublish(id, onProgress, onError) {
  let stopped = false
  let waiting = false
  const timer = setInterval(async () => {
    if (waiting || stopped) return // a slow response must not arrive after a newer one
    waiting = true
    try {
      const data = await getSet(id)
      if (stopped) return
      onProgress(data)
      if (data.publishJob?.status !== 'running') stop()
    } catch (err) {
      if (!stopped) onError(err.message)
    } finally {
      waiting = false
    }
  }, 2000)

  function stop() {
    stopped = true
    clearInterval(timer)
  }
  return stop
}

export default function useAdminSet(id) {
  const [set, setSet] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false) // the set does not exist (bad or unknown id)
  const [pollError, setPollError] = useState('')
  const [statsError, setStatsError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const running = set?.publishJob?.status === 'running'

  useEffect(() => {
    let ignore = false
    getSet(id)
      .then((data) => {
        if (ignore) return
        setSet(data)
        setError('')
      })
      .catch((err) => {
        if (ignore) return
        const isMissing = err.status === 400 || err.status === 404
        setMissing(isMissing)
        setError(isMissing ? 'This set could not be found. It may have been deleted.' : err.message)
      })
    return () => {
      ignore = true
    }
  }, [id, reloadCount])

  // The job may already be running when the admin opens this page.
  useEffect(() => {
    if (!running) return
    return watchPublish(id, (data) => {
      // Only refresh progress, leaving edits to the questions and details alone.
      setSet((current) => ({ ...current, publishJob: data.publishJob, usersTotal: data.usersTotal }))
      setPollError('')
    }, setPollError)
  }, [id, running])

  // Load counts on entry and after edits, and again when publishing finishes.
  useEffect(() => {
    let ignore = false
    getSetStats(id)
      .then((data) => {
        if (ignore) return
        setStats(data)
        setStatsError('')
      })
      .catch((err) => {
        if (!ignore) setStatsError(err.message)
      })
    return () => {
      ignore = true
    }
  }, [id, reloadCount, running])

  function reload() {
    setError('')
    setReloadCount((n) => n + 1)
  }

  function update(data) {
    setSet((current) => ({ ...current, ...data }))
  }

  return { set, stats, missing, error, pollError, statsError, running, reload, update }
}
