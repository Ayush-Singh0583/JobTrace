import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { createDrive, getDrive, updateDrive } from '../api/drives'
import DriveForm from '../components/DriveForm'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'

// Serves two URLs: /drives/new (no id) and /drives/:id/edit (has an id).
function DriveFormPage() {
  const { id } = useParams() // the ":id" part of the URL, or undefined on /drives/new
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const [drive, setDrive] = useState(null)
  const [loading, setLoading] = useState(isEdit) // only edit mode has something to load
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  // In edit mode, fetch the drive so the form can start with its values.
  useEffect(() => {
    if (!isEdit) return

    let ignore = false
    getDrive(id)
      .then((data) => {
        if (!ignore) setDrive(data)
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [id, isEdit, reloadCount])

  function retry() {
    setLoading(true)
    setLoadError('')
    setReloadCount(reloadCount + 1)
  }

  // The form calls this with the cleaned-up data. If it throws, the form shows the error.
  async function handleSubmit(data) {
    if (isEdit) {
      await updateDrive(id, data)
    } else {
      await createDrive(data)
    }
    navigate('/drives') // saved, so go back to the list
  }

  let content
  if (loading) {
    content = <Loading message="Loading drive…" />
  } else if (loadError) {
    content = <ErrorMessage message={loadError} onRetry={retry} />
  } else {
    content = (
      <DriveForm
        drive={drive}
        onSubmit={handleSubmit}
        submitLabel={isEdit ? 'Save changes' : 'Add drive'}
      />
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>{isEdit ? 'Edit drive' : 'Add drive'}</h1>
      </div>
      {content}
    </section>
  )
}

export default DriveFormPage
