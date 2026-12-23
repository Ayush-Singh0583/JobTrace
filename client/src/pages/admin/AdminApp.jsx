import { Link, Route, Routes } from 'react-router-dom'
import { AdminAuthProvider } from '../../context/AdminAuthContext'
import AdminRequire from '../../components/admin/AdminRequire'
import AdminLayout from '../../components/admin/AdminLayout'
import EmptyState from '../../components/EmptyState'
import ThemeToggle from '../../components/ThemeToggle'
import AdminLoginPage from './AdminLoginPage'
import AdminSecurityPage from './AdminSecurityPage'
import ResetPasswordPage from '../ResetPasswordPage'
import AdminOverviewPage from './AdminOverviewPage'
import AdminCampusDrivesPage from './AdminCampusDrivesPage'
import AdminNewCampusDrivePage from './AdminNewCampusDrivePage'
import AdminCampusDrivePage from './AdminCampusDrivePage'
import AdminSetsPage from './AdminSetsPage'
import AdminNewSetPage from './AdminNewSetPage'
import AdminSetPage from './AdminSetPage'

// The login and reset pages have a small header of their own: no sidebar yet, you are not in.
function AdminAuthShell({ children }) {
  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/admin" className="brand">
            JobTrace Admin
          </Link>
          <div className="header-user" />
          <ThemeToggle />
        </div>
      </header>
      <main className="container">{children}</main>
    </>
  )
}

// Everything under /admin. It is separate from the normal app: its own login page, its own
// header and its own login state (AdminAuthProvider), so a user login and an admin login never mix.
// The paths here are relative to /admin.
function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminAuthShell><AdminLoginPage /></AdminAuthShell>} />
        <Route
          path="reset-password"
          element={<AdminAuthShell><ResetPasswordPage base="/admin/auth" loginPath="/admin/login" /></AdminAuthShell>}
        />
        <Route
          element={
            <AdminRequire>
              <AdminLayout />
            </AdminRequire>
          }
        >
          <Route index element={<AdminOverviewPage />} />
          <Route path="drives" element={<AdminCampusDrivesPage />} />
          <Route path="drives/new" element={<AdminNewCampusDrivePage />} />
          <Route path="drives/:id" element={<AdminCampusDrivePage />} />
          <Route path="security" element={<AdminSecurityPage />} />
          <Route path="sets" element={<AdminSetsPage />} />
          <Route path="sets/new" element={<AdminNewSetPage />} />
          <Route path="sets/:id" element={<AdminSetPage />} />
          <Route
            path="*"
            element={
              <EmptyState title="Page not found" message="That admin page does not exist.">
                <Link to="/admin" className="btn btn-primary">
                  Back to the overview
                </Link>
              </EmptyState>
            }
          />
        </Route>
      </Routes>
    </AdminAuthProvider>
  )
}

export default AdminApp
