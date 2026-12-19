import { useNavigate } from 'react-router-dom'
import { createCampusDrive } from '../../api/admin'
import CampusDriveForm from '../../components/admin/CampusDriveForm'

// Make a campus drive. It starts as a draft: students cannot see it until it is published.
function AdminNewCampusDrivePage() {
  const navigate = useNavigate()

  async function handleSubmit(data) {
    const drive = await createCampusDrive(data)
    navigate(`/admin/drives/${drive._id}`, { state: { created: true } })
  }

  return (
    <div>
      <div className="page-header">
        <h1>New campus drive</h1>
      </div>
      <CampusDriveForm drive={null} onSubmit={handleSubmit} submitLabel="Create drive (draft)" cancelTo="/admin/drives" />
    </div>
  )
}

export default AdminNewCampusDrivePage
