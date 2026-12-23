import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import DashboardPage from './pages/DashboardPage'
import DrivesPage from './pages/DrivesPage'
import CampusDrivesPage from './pages/CampusDrivesPage'
import ProfilePage from './pages/ProfilePage'
import CalendarPage from './pages/CalendarPage'
import DriveDetailPage from './pages/DriveDetailPage'
import DriveFormPage from './pages/DriveFormPage'
import PracticePage from './pages/PracticePage'
import ProblemsPage from './pages/ProblemsPage'
import EmptyState from './components/EmptyState'
import ThemeToggle from './components/ThemeToggle'
import RequireAuth from './components/RequireAuth'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import { AuthProvider, useAuth } from './context/AuthContext'
import AdminApp from './pages/admin/AdminApp'

// The app has two separate sections. The header shows a switch between them, and under it
// only the pages of the section you are in.
// "end" means the link is active only on that exact URL (so Overview is not active on /practice/problems).
const SECTIONS = [
  {
    id: 'placements',
    name: 'Placements',
    home: '/',
    links: [
      { to: '/', label: 'Dashboard', end: true },
      { to: '/campus', label: 'Campus drives' },
      { to: '/drives', label: 'My drives' },
      { to: '/calendar', label: 'Calendar' },
      { to: '/profile', label: 'Profile' },
    ],
  },
  {
    id: 'practice',
    name: 'Practice',
    home: '/practice',
    links: [
      { to: '/practice', label: 'Overview', end: true },
      { to: '/practice/problems', label: 'Problems' },
    ],
  },
]

// Everything you see when logged in: the header and all the pages.
function AppLayout() {
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  // Every URL that starts with /practice belongs to Practice. Everything else is Placements.
  const current = pathname.startsWith('/practice') ? SECTIONS[1] : SECTIONS[0]

  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            JobTrace
          </Link>

          {/* The switch between the two sections. */}
          <nav className="section-switch" aria-label="Sections">
            {SECTIONS.map((section) => (
              <Link
                key={section.id}
                to={section.home}
                className={section.id === current.id ? 'section-tab section-tab-active' : 'section-tab'}
                aria-current={section.id === current.id ? 'true' : undefined}
              >
                {section.name}
              </Link>
            ))}
          </nav>

          <div className="header-user">
            <span className="user-name" title={user.username ? `${user.username} (${user.email})` : user.email}>
              {user.name}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                logout()
                navigate('/login')
              }}
            >
              Log out
            </button>
          </div>

          <ThemeToggle />
        </div>

        {/* The pages of the section you are in. */}
        <div className="subnav-bar">
          <nav className="container subnav" aria-label={`${current.name} pages`}>
            {current.links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/campus" element={<CampusDrivesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/drives" element={<DrivesPage />} />
          {/* React Router prefers the fixed word "new" over ":id", so the order here does not matter
              (unlike Express, where /upcoming must come before /:id). */}
          <Route path="/drives/new" element={<DriveFormPage key="new" />} />
          <Route path="/drives/:id" element={<DriveDetailPage />} />
          {/* The key makes React start a fresh form when you move between add and edit. */}
          <Route path="/drives/:id/edit" element={<DriveFormPage key="edit" />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/practice/problems" element={<ProblemsPage />} />
          {/* "*" matches any URL nothing else matched. */}
          <Route
            path="*"
            element={
              <EmptyState title="Page not found" message="That page does not exist.">
                <Link to="/" className="btn btn-primary">
                  Go to dashboard
                </Link>
              </EmptyState>
            }
          />
        </Routes>
      </main>
    </>
  )
}

// The login and register pages have a small header of their own: no sections yet, you are not in.
function AuthShell({ children }) {
  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            JobTrace
          </Link>
          <div className="header-user" />
          <ThemeToggle />
        </div>
      </header>
      <main className="container">{children}</main>
    </>
  )
}

// The normal app for users: login, register and the private pages.
function UserApp() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<AuthShell><LoginPage /></AuthShell>} />
        <Route path="/register" element={<AuthShell><RegisterPage /></AuthShell>} />
        <Route
          path="/reset-password"
          element={<AuthShell><ResetPasswordPage base="/auth" loginPath="/login" /></AuthShell>}
        />
        {/* Every other URL is private: RequireAuth sends you to /login if you are not logged in. */}
        <Route
          path="/*"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        />
      </Routes>
    </AuthProvider>
  )
}

// Two apps in one: everything under /admin is the admin panel, with its own login and token
// (see pages/admin/AdminApp.jsx). Every other URL is the normal app. They share nothing but the theme.
function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="/*" element={<UserApp />} />
    </Routes>
  )
}

export default App
