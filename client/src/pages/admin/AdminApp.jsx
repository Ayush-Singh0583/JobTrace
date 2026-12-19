import { Link, Route, Routes } from 'react-router-dom'
import { AdminAuthProvider } from '../../context/AdminAuthContext'
import AdminRequire from '../../components/admin/AdminRequire'
import AdminLayout from '../../components/admin/AdminLayout'
import EmptyState from '../../components/EmptyState'
import AdminLoginPage from './AdminLoginPage'
import AdminOverviewPage from './AdminOverviewPage'
import AdminCampusDrivesPage from './AdminCampusDrivesPage'
import AdminNewCampusDrivePage from './AdminNewCampusDrivePage'
import AdminCampusDrivePage from './AdminCampusDrivePage'
import AdminSetsPage from './AdminSetsPage'
import AdminNewSetPage from './AdminNewSetPage'
import AdminSetPage from './AdminSetPage'

// Everything under /admin. It is separate from the normal app: its own login page, its own
// header and its own login state (AdminAuthProvider), so a user login and an admin login never mix.
// The paths here are relative to /admin.
function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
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
