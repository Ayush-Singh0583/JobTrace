import { useEffect, useState } from 'react'
import { getDrive } from '../api/drives'

// Loads one drive by id. Used by the detail page and the edit form, so the loading
// code is written once. If id is undefined (the "add" form), nothing is loaded.
//
// Returns:
//   drive      the drive, or null until it arrives
//   setDrive   lets the page replace the drive after it changes (e.g. a new stage)
//   loading    true while waiting
//   error      the error message, or '' if there is none
//   missing    true when the drive can never be loaded (bad id = 400, unknown id = 404).
//              Retrying would not help, so pages show "Back to drives" instead of "Try again".
//   retry      loads again
function useDrive(id) {
  const [drive, setDrive] = useState(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (!id) return

    let ignore = false // see DrivesPage: stops an old answer overwriting a newer one
    getDrive(id)
      .then((data) => {
        if (!ignore) setDrive(data)
      })
      .catch((err) => {
        if (!ignore) {
          const isMissing = err.status === 400 || err.status === 404
          // For a missing drive, a friendly sentence is better than "Invalid _id: abc".
          setError(isMissing ? 'This drive could not be found. It may have been deleted.' : err.message)
          setMissing(isMissing)
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [id, reloadCount])

  function retry() {
    setLoading(true)
    setError('')
    setMissing(false)
    setReloadCount(reloadCount + 1)
  }

  return { drive, setDrive, loading, error, missing, retry }
}

export default useDrive
