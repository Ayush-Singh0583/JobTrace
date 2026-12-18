import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import DrivesPage from './pages/DrivesPage'
import DriveFormPage from './pages/DriveFormPage'
import EmptyState from './components/EmptyState'

function App() {
  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/drives" className="brand">
            JobTrace
          </Link>
          <nav className="nav">
            <NavLink to="/drives" end>
              Drives
            </NavLink>
            <NavLink to="/drives/new">Add drive</NavLink>
          </nav>
        </div>
      </header>

      <main className="container">
        <Routes>
          {/* The dashboard comes in step 5. Until then, the home page is the drives list. */}
          <Route path="/" element={<Navigate to="/drives" replace />} />
          <Route path="/drives" element={<DrivesPage />} />
          {/* The key makes React start a fresh form when you move between add and edit. */}
          <Route path="/drives/new" element={<DriveFormPage key="new" />} />
          <Route path="/drives/:id/edit" element={<DriveFormPage key="edit" />} />
          {/* "*" matches any URL nothing else matched. */}
          <Route
            path="*"
            element={
              <EmptyState title="Page not found" message="That page does not exist.">
                <Link to="/drives" className="btn btn-primary">
                  Go to drives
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
