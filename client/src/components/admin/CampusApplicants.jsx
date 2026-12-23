import { useRef, useState } from 'react'
import { downloadApplicantsCsv, getExportHistory } from '../../api/admin'
import { csvFileName, formatDateTime, saveFile } from '../../utils/download'
import ErrorMessage from '../ErrorMessage'

// Only the snapshot shared when applying to this drive belongs in this table.
function CampusApplicants({ id, company, applicants, exports, setExports }) {
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const downloadRef = useRef(false) // stops a double click downloading (and logging) twice

  // Downloads the CSV. The server logs the download, so the history is read again afterwards.
  async function handleDownload() {
    if (downloadRef.current) return
    downloadRef.current = true
    setDownloading(true)
    setDownloadError('')
    try {
      const file = await downloadApplicantsCsv(id)
      saveFile(file, csvFileName(company))
      setExports(await getExportHistory(id))
    } catch (err) {
      setDownloadError(err.message)
    } finally {
      downloadRef.current = false
      setDownloading(false)
    }
  }

  return (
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
  )
}

export default CampusApplicants
