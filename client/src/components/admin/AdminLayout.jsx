import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import ThemeToggle from '../ThemeToggle'
import { useAdminAuth } from '../../context/AdminAuthContext'

// The frame around every admin page: the "JobTrace Admin" header and the page area.
// <Outlet /> is where React Router draws the page that matches the URL.
function AdminLayout() {
  const { admin, logout } = useAdminAuth()
  const navigate = useNavigate()

  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/admin" className="brand">
            JobTrace Admin
          </Link>
          <div className="header-user">
            <span className="user-name" title={admin.email}>
              {admin.name}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                logout()
                navigate('/admin/login')
              }}
            >
              Log out
            </button>
          </div>
          <ThemeToggle />
        </div>
        <div className="subnav-bar">
          <nav className="container subnav" aria-label="Admin pages">
            <NavLink to="/admin" end>
              Problem sets
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </>
  )
}

export default AdminLayout
