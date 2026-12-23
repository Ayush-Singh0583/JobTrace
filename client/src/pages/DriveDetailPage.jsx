import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { updateStage } from '../api/drives'
import { STAGES } from '../constants'
import { capConfirmText, needsCapConfirm } from '../utils/cap'
import { formatDate, formatStage } from '../utils/format'
import useDrive from '../hooks/useDrive'
import AddToCalendarLink from '../components/AddToCalendarLink'
import CampusNotice from '../components/CampusNotice'
import CapWarning from '../components/CapWarning'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorMessage from '../components/ErrorMessage'
import PrepPanel from '../components/PrepPanel'
import Loading from '../components/Loading'
import SourceTag from '../components/SourceTag'
import StageBadge from '../components/StageBadge'
import { eligibilityText } from '../utils/campus'

// Shows everything about one drive, and lets the user move it to another stage.
function DriveDetailPage() {
  const { id } = useParams()
  const { drive, setDrive, loading, error, missing, retry } = useDrive(id)

  const [confirmingApply, setConfirmingApply] = useState(false) // is the 8 LPA question open?
  const [updating, setUpdating] = useState(false)
  const [actionError, setActionError] = useState('')

  // Saves the new stage and shows the updated drive.
  async function changeStage(newStage, confirmAboveCap = false) {
    setUpdating(true)
    setActionError('')
    try {
      const updated = await updateStage(id, newStage, confirmAboveCap)
      setDrive(updated)
    } catch (err) {
      if (err.details?.confirmAboveCap && !confirmAboveCap) setConfirmingApply(true)
      else setActionError(err.message)
    } finally {
      setUpdating(false)
    }
  }

  // The stage dropdown changed. Ask first when moving an above-cap drive to "applied".
  // If the user says no, nothing is saved and the dropdown still shows the saved stage,
  // because its value always comes from drive.stage.
  function handleStageSelect(event) {
    const newStage = event.target.value
    if (needsCapConfirm(drive.isAboveCap, drive.stage, newStage)) {
      setConfirmingApply(true)
    } else {
      changeStage(newStage)
    }
  }

  function handleConfirmApply() {
    setConfirmingApply(false)
    changeStage('applied', true)
  }

  if (loading) {
    return <Loading message="Loading drive…" />
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={missing ? undefined : retry}
        backTo={missing ? '/drives' : undefined}
      />
    )
  }

  const capText = capConfirmText(drive.company, drive.ctcLPA)
  const isCampus = drive.source === 'campus'

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>{drive.company}</h1>
          <p className="drive-role">{drive.role}</p>
          <p className="drive-tags">
            <SourceTag drive={drive} />
          </p>
        </div>
        <Link to={`/drives/${drive._id}/edit`} className="btn btn-secondary">
          {isCampus ? 'Edit notes' : 'Edit'}
        </Link>
      </div>

      <CampusNotice drive={drive} />
      {isCampus && (
        <p className="card-note">
          The details below come from the placement office and cannot be changed here. You keep the stage and your notes.
        </p>
      )}
      {drive.isAboveCap && <CapWarning />}
      {actionError && <ErrorMessage message={actionError} />}

      <dl className="detail-list">
        <div>
          <dt>Stage</dt>
          <dd className="stage-control">
            <StageBadge stage={drive.stage} />
            <label htmlFor="stage-select" className="visually-hidden">
              Move to stage
            </label>
            <select
              id="stage-select"
              value={drive.stage}
              onChange={handleStageSelect}
              disabled={updating}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {formatStage(s)}
                </option>
              ))}
            </select>
            {isCampus && (
              <p className="stage-note">
                Changing the stage only updates your own list. Apply through <Link to="/campus">Campus drives</Link>.
              </p>
            )}
          </dd>
        </div>
        <div>
          <dt>Apply deadline</dt>
          <dd>{formatDate(drive.applyDeadline)}</dd>
        </div>
        <div>
          <dt>Test date</dt>
          <dd>{drive.testDate ? formatDate(drive.testDate) : 'Not set'}</dd>
        </div>
        <div>
          <dt>CTC</dt>
          <dd>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'Not announced'}</dd>
        </div>
        <div>
          <dt>Stipend</dt>
          <dd>{drive.stipendPerMonth != null ? `₹${drive.stipendPerMonth} / month` : 'Not announced'}</dd>
        </div>
        <div>
          <dt>Coding test</dt>
          <dd>{drive.hasCodingTest ? 'Yes' : 'No'}</dd>
        </div>
        <div>
          <dt>Link</dt>
          <dd>
            {drive.link ? (
              <a href={drive.link} target="_blank" rel="noopener noreferrer">
                {drive.link}
              </a>
            ) : (
              'No link'
            )}
          </dd>
        </div>
        {isCampus && (
          <div>
            <dt>Who can apply</dt>
            <dd>{eligibilityText(drive.eligibility)}</dd>
          </div>
        )}
        {isCampus && drive.description && (
          <div>
            <dt>About this drive</dt>
            <dd className="detail-notes">{drive.description}</dd>
          </div>
        )}
        <div>
          <dt>Notes</dt>
          <dd className="detail-notes">{drive.notes || 'No notes'}</dd>
        </div>
      </dl>

      {/* Opens Google Calendar's add-event page in a new tab. No sign-in needed here. */}
      <div className="calendar-actions">
        <AddToCalendarLink drive={drive} type="deadline" label="Add deadline to Google Calendar" />
        {drive.testDate && (
          <AddToCalendarLink drive={drive} type="test" label="Add test to Google Calendar" />
        )}
      </div>

      {/* Test prep only makes sense for drives that have a coding test. */}
      {drive.hasCodingTest && <PrepPanel driveId={drive._id} isCampus={isCampus} />}

      <Link to="/drives" className="back-link">
        ← Back to drives
      </Link>

      <ConfirmDialog
        open={confirmingApply}
        title={capText.title}
        message={capText.message}
        confirmLabel={capText.confirmLabel}
        onConfirm={handleConfirmApply}
        onCancel={() => setConfirmingApply(false)}
      />
    </section>
  )
}

export default DriveDetailPage
