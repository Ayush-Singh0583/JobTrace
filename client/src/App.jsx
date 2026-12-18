import { Link, NavLink, Route, Routes } from 'react-router-dom'
import DashboardPage from './pages/DashboardPage'
import DrivesPage from './pages/DrivesPage'
import DriveDetailPage from './pages/DriveDetailPage'
import DriveFormPage from './pages/DriveFormPage'
import EmptyState from './components/EmptyState'
import ThemeToggle from './components/ThemeToggle'

function App() {
  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            JobTrace
          </Link>
          <div className="header-right">
            <nav className="nav">
              <NavLink to="/" end>
                Dashboard
              </NavLink>
              <NavLink to="/drives" end>
                Drives
              </NavLink>
              <NavLink to="/drives/new">Add drive</NavLink>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/drives" element={<DrivesPage />} />
          {/* React Router prefers the fixed word "new" over ":id", so the order here does not matter
              (unlike Express, where /upcoming must come before /:id). */}
          <Route path="/drives/new" element={<DriveFormPage key="new" />} />
          <Route path="/drives/:id" element={<DriveDetailPage />} />
          {/* The key makes React start a fresh form when you move between add and edit. */}
          <Route path="/drives/:id/edit" element={<DriveFormPage key="edit" />} />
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

export default App
