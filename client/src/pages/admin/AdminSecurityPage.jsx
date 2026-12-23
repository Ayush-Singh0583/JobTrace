import { ChangePasswordCard } from '../../components/AccountCards'
import ResetCodesCard from '../../components/ResetCodesCard'
import { useAdminAuth } from '../../context/AdminAuthContext'

// The admin's own account: password and password-reset codes.
function AdminSecurityPage() {
  const { admin, changePassword, markCodesOn } = useAdminAuth()
  return (
    <div>
      <div className="page-header">
        <h1>Security</h1>
      </div>
      <p className="card-note">Logged in as {admin.username || admin.email}.</p>
      <div className="account-cards">
        <ChangePasswordCard onSave={changePassword} />
        <ResetCodesCard base="/admin/auth" enabled={admin.otpEnabled} backupCodesLeft={admin.backupCodesLeft} onTurnedOn={markCodesOn} />
      </div>
    </div>
  )
}

export default AdminSecurityPage
