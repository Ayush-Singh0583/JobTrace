import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getApplicants, getCampusDrive, getCampusDriveStats, getExportHistory, updateCampusDrive } from '../../api/admin'
import CampusApplicants from '../../components/admin/CampusApplicants'
import CampusDriveActions from '../../components/admin/CampusDriveActions'
import CampusDriveForm from '../../components/admin/CampusDriveForm'
import CampusDriveStats from '../../components/admin/CampusDriveStats'
import useCreated from '../../hooks/useCreated'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'
import { eligibilityText, formatCampusStatus } from '../../utils/campus'
import { formatDate } from '../../utils/format'

// One campus drive: its details, the buttons that change its status, counts-only statistics, and the
// students who applied through the office (the profile snapshot they chose to share) with a CSV download.
function AdminCampusDrivePage() {
  const { id } = useParams()
  const created = useCreated()

  const [drive, setDrive] = useState(null)
  const [stats, setStats] = useState(null)
  const [applicants, setApplicants] = useState([])
  const [exports, setExports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)
  const [notice, setNotice] = useState(created ? 'Drive created. It is a draft: students cannot see it yet.' : '')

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

  if (loading) return <Loading />
  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={missing ? undefined : () => { setLoading(true); reload() }}
        backTo={missing ? '/admin/drives' : undefined}
        backLabel="Back to campus drives"
      />
    )
  }

  const editable = drive.status === 'draft' || drive.status === 'published'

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
        <CampusDriveActions
          drive={drive}
          onChanged={(message) => {
            setNotice(message)
            reload()
          }}
        />
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <CampusDriveStats stats={stats} />
      <CampusApplicants id={id} company={drive.company} applicants={applicants} exports={exports} setExports={setExports} />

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
    </div>
  )
}

export default AdminCampusDrivePage
