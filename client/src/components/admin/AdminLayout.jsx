import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import ThemeToggle from '../ThemeToggle'
import { useAdminAuth } from '../../context/AdminAuthContext'

// The pages in the sidebar. "end" means Overview is active only on /admin itself.
const SIDEBAR_LINKS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/drives', label: 'Campus drives' },
  { to: '/admin/sets', label: 'Problem sets' },
  { to: '/admin/security', label: 'Security' },
]

// The frame around every admin page: the "JobTrace Admin" header, a sidebar and the page area.
// <Outlet /> is where React Router draws the page that matches the URL.
// On a narrow screen the sidebar becomes a row of links above the page.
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
            <span className="user-name" title={admin.username ? `${admin.username} (${admin.email})` : admin.email}>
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
      </header>

      <div className="container admin-shell">
        <nav className="admin-sidebar" aria-label="Admin pages">
          {SIDEBAR_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </>
  )
}

export default AdminLayout
