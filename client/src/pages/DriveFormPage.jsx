import { useNavigate, useParams } from 'react-router-dom'
import { createDrive, updateDrive } from '../api/drives'
import useDrive from '../hooks/useDrive'
import CampusNotesForm from '../components/CampusNotesForm'
import DriveForm from '../components/DriveForm'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'

// Serves two URLs: /drives/new (no id) and /drives/:id/edit (has an id).
function DriveFormPage() {
  const { id } = useParams() // the ":id" part of the URL, or undefined on /drives/new
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  // In edit mode this loads the drive so the form can start with its values.
  // In add mode (no id) it loads nothing.
  const { drive, loading, error, missing, retry } = useDrive(id)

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
  } else if (error) {
    // A drive that does not exist cannot be fixed by retrying, so offer a way back instead.
    content = (
      <ErrorMessage
        message={error}
        onRetry={missing ? undefined : retry}
        backTo={missing ? '/drives' : undefined}
      />
    )
  } else if (drive?.source === 'campus') {
    // The placement office owns the details of a campus drive: only the notes can be edited.
    content = <CampusNotesForm drive={drive} onSubmit={(data) => handleSubmit(data)} />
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
        <h1>{drive?.source === 'campus' ? 'Edit notes' : isEdit ? 'Edit drive' : 'Add drive'}</h1>
      </div>
      {content}
    </section>
  )
}

export default DriveFormPage
