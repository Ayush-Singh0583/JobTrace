import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  changeCampusDriveStatus,
  deleteCampusDrive,
  downloadApplicantsCsv,
  getApplicants,
  getCampusDrive,
  getCampusDriveStats,
  getExportHistory,
  updateCampusDrive,
} from '../../api/admin'
import CampusDriveForm from '../../components/admin/CampusDriveForm'
import ConfirmDialog from '../../components/ConfirmDialog'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'
import { STAGES } from '../../constants'
import { eligibilityText, formatCampusStatus } from '../../utils/campus'
import { csvFileName, formatDateTime, saveFile } from '../../utils/download'
import { formatDate, formatStage } from '../../utils/format'

// What each action does, in the words of its confirm dialog.
const ACTIONS = {
  publish: {
    title: 'Publish this drive?',
    message: 'Every student can see it on their Campus drives page and track it.',
    label: 'Publish',
    done: 'Published. Students can now see and track it.',
  },
  close: {
    title: 'Close this drive?',
    message: 'Applications are over. Students who track it will see "Closed", and nobody new can track it. A closed drive cannot be edited.',
    label: 'Close drive',
    done: 'Closed. Students who track it can see that.',
  },
  cancel: {
    title: 'Cancel this drive?',
    message: 'The company called it off. Students who track it will see "Cancelled", and nobody new can track it. A cancelled drive cannot be edited.',
    label: 'Cancel drive',
    done: 'Cancelled. Students who track it can see that.',
  },
  archive: {
    title: 'Archive this drive?',
    message: 'It disappears from your normal list (you can still show archived drives). Students who track it keep their entry.',
    label: 'Archive',
    done: 'Archived.',
  },
}

// One campus drive: its details, the buttons that change its status, counts-only statistics, and the
// students who applied through the office (the profile snapshot they chose to share) with a CSV download.
function AdminCampusDrivePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const [drive, setDrive] = useState(null)
  const [stats, setStats] = useState(null)
  const [applicants, setApplicants] = useState([])
  const [exports, setExports] = useState([])
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const downloadRef = useRef(false) // stops a double click downloading (and logging) twice
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)
  const [notice, setNotice] = useState(location.state?.created ? 'Drive created. It is a draft: students cannot see it yet.' : '')

  const [action, setAction] = useState('') // 'publish', 'close', 'cancel', 'archive', 'delete' or ''
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const busyRef = useRef(false) // stops a double click running the action twice

  useEffect(() => {
    let ignore = false
    Promise.all([getCampusDrive(id), getCampusDriveStats(id), getApplicants(id), getExportHistory(id)])
      .then(([driveData, statsData, applicantData, exportData]) => {
        if (ignore) return
        setDrive(driveData)
        setStats(statsData)
        setApplicants(applicantData)
        setExports(exportData)
        setError('')
      })
      .catch((err) => {
        if (ignore) return
        const isMissing = err.status === 400 || err.status === 404
        setMissing(isMissing)
        setError(isMissing ? 'This drive could not be found. It may have been deleted.' : err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [id, reloadCount])

  function reload() {
    setReloadCount((n) => n + 1)
  }

  async function handleSave(data) {
    const saved = await updateCampusDrive(id, data)
    setDrive(saved)
    setNotice(
      saved.status === 'published'
        ? 'Saved. Students who track this drive see the change, marked "Updated by placement office".'
        : 'Saved.'
    )
  }

  // Downloads the CSV. The server logs the download, so the history is read again afterwards.
  async function handleDownload() {
    if (downloadRef.current) return
    downloadRef.current = true
    setDownloading(true)
    setDownloadError('')
    try {
      const file = await downloadApplicantsCsv(id)
      saveFile(file, csvFileName(drive.company))
      setExports(await getExportHistory(id))
    } catch (err) {
      setDownloadError(err.message)
    } finally {
      downloadRef.current = false
      setDownloading(false)
    }
  }

  async function handleConfirm() {
    if (busyRef.current) return
    busyRef.current = true
    setDialogBusy(true)
    setDialogError('')
    try {
      if (action === 'delete') {
        await deleteCampusDrive(id)
        navigate('/admin/drives', { replace: true })
        return
      }
      await changeCampusDriveStatus(id, action)
      setNotice(ACTIONS[action].done)
      setAction('')
      reload()
    } catch (err) {
      setDialogError(err.message)
    } finally {
      busyRef.current = false
      setDialogBusy(false)
    }
  }

  if (loading) return <Loading />
  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={missing ? undefined : () => { setLoading(true); reload() }}
        backTo={missing ? '/admin/drives' : undefined}
      />
    )
  }

  const editable = drive.status === 'draft' || drive.status === 'published'
  const dialog = action && action !== 'delete' ? ACTIONS[action] : null

  return (
    <div>
      <p>
        <Link to="/admin/drives">← Back to campus drives</Link>
      </p>
      <div className="page-header">
        <h1>
          {drive.company} <span className={`badge badge-campus-${drive.status}`}>{formatCampusStatus(drive.status)}</span>
          {drive.isArchived && <span className="badge"> Archived</span>}
        </h1>
        <div className="form-actions">
          {drive.status === 'draft' && (
            <>
              <button type="button" className="btn btn-primary" onClick={() => { setDialogError(''); setAction('publish') }}>
                Publish
              </button>
              <button type="button" className="btn btn-danger-outline" onClick={() => { setDialogError(''); setAction('delete') }}>
                Delete draft
              </button>
            </>
          )}
          {drive.status === 'published' && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => { setDialogError(''); setAction('close') }}>
                Close
              </button>
              <button type="button" className="btn btn-danger-outline" onClick={() => { setDialogError(''); setAction('cancel') }}>
                Cancel drive
              </button>
            </>
          )}
          {(drive.status === 'closed' || drive.status === 'cancelled') && !drive.isArchived && (
            <button type="button" className="btn btn-secondary" onClick={() => { setDialogError(''); setAction('archive') }}>
              Archive
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <section className="dashboard-section">
        <h2>Statistics</h2>
        <ul className="practice-tiles">
          <li className="practice-tile">
            <span className="stage-count">{stats.studentsTracking}</span>
            <span className="practice-tile-label">Students tracking</span>
          </li>
          <li className="practice-tile">
            <span className="stage-count">{stats.applications}</span>
            <span className="practice-tile-label">Applications</span>
          </li>
          {STAGES.map((stage) => (
            <li className="practice-tile" key={stage}>
              <span className="stage-count">{stats.byStage[stage]}</span>
              <span className="practice-tile-label">{formatStage(stage)}</span>
            </li>
          ))}
        </ul>
        <p className="card-note">Counts only. You never see which student is at which stage.</p>
      </section>

      <section className="dashboard-section">
        <h2>Applicants ({applicants.length})</h2>
        <p className="card-note">
          Students who applied through the placement office. You see only the details each student chose to share when
          applying; nothing else about them. Students who withdrew are not listed.
        </p>
        {downloadError && <ErrorMessage message={downloadError} />}
        {applicants.length === 0 ? (
          <p className="card-note">No one has applied yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="stats-table applicant-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">USN</th>
                  <th scope="col">Branch</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Email</th>
                  <th scope="col">CGPA</th>
                  <th scope="col">10th %</th>
                  <th scope="col">12th %</th>
                  <th scope="col">Applied at</th>
                </tr>
              </thead>
              <tbody>
                {applicants.map((applicant) => (
                  <tr key={`${applicant.usn}-${applicant.appliedAt}`}>
                    <td>{applicant.fullName}</td>
                    <td>{applicant.usn}</td>
                    <td>{applicant.branch}</td>
                    <td>{applicant.phone}</td>
                    <td>{applicant.email}</td>
                    <td>{applicant.cgpa}</td>
                    <td>{applicant.tenthPercent}</td>
                    <td>{applicant.twelfthPercent}</td>
                    <td>{formatDateTime(applicant.appliedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="form-actions export-actions">
          <button type="button" className="btn btn-primary" onClick={handleDownload} disabled={downloading || applicants.length === 0}>
            {downloading ? 'Preparing…' : 'Download CSV'}
          </button>
        </div>

        <h3>Export history</h3>
        {exports.length === 0 ? (
          <p className="card-note">Nobody has downloaded this list yet. Every download is recorded here.</p>
        ) : (
          <ul className="export-history">
            {exports.map((entry) => (
              <li key={entry._id}>
                {formatDateTime(entry.exportedAt)} · {entry.adminName} · {entry.rowCount} {entry.rowCount === 1 ? 'student' : 'students'}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="dashboard-section">
        <h2>Details</h2>
        {editable ? (
          <>
            {drive.status === 'published' && (
              <p className="card-note">
                Changes reach every student who tracks this drive straight away, and they see "Updated by placement office".
              </p>
            )}
            <CampusDriveForm key={drive.updatedAt} drive={drive} onSubmit={handleSave} submitLabel="Save changes" cancelTo="/admin/drives" />
          </>
        ) : (
          <dl className="detail-list">
            <div>
              <dt>Role</dt>
              <dd>{drive.role}</dd>
            </div>
            <div>
              <dt>Apply deadline</dt>
              <dd>{formatDate(drive.applyDeadline)}</dd>
            </div>
            <div>
              <dt>CTC</dt>
              <dd>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'Not announced'}</dd>
            </div>
            <div>
              <dt>Who can apply</dt>
              <dd>{eligibilityText(drive.eligibility)}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd className="detail-notes">{drive.description || 'None'}</dd>
            </div>
          </dl>
        )}
      </section>

      <ConfirmDialog
        open={dialog !== null}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        confirmLabel={dialog?.label ?? ''}
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => setAction('')}
      />
      <ConfirmDialog
        open={action === 'delete'}
        title="Delete this draft?"
        message="Nobody can see a draft yet, so nothing else is affected. Once a drive is published it can only be closed or cancelled, and archived."
        confirmLabel="Delete draft"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => setAction('')}
      />
    </div>
  )
}

export default AdminCampusDrivePage
