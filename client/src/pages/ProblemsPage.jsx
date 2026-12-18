import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createProblem, updateProblem } from '../api/problems'
import ImportPanel from '../components/ImportPanel'
import ProblemForm from '../components/ProblemForm'
import ProblemList from '../components/ProblemList'

// The problem log: add or edit a problem, and browse, filter and delete the list.
// (The counts and weakest topics live on the practice overview, /practice.)
function ProblemsPage() {
  const [editing, setEditing] = useState(null) // the problem being edited, or null
  const [showImport, setShowImport] = useState(false) // the Import CSV panel
  // The list loads its own data. When something is added or edited here, we add 1 to this
  // number; the list watches it and loads again.
  const [refreshKey, setRefreshKey] = useState(0)

  function refresh() {
    setRefreshKey(refreshKey + 1)
  }

  // The form calls this with the cleaned-up data. If it throws, the form shows the error.
  async function handleSubmit(data) {
    if (editing) {
      await updateProblem(editing._id, data)
      setEditing(null) // done editing: the form goes back to "log a new problem"
    } else {
      await createProblem(data)
    }
    refresh()
  }

  function handleEdit(problem) {
    setEditing(problem)
    window.scrollTo(0, 0) // the form is at the top of the page
  }

  // The list tells us a problem was deleted (it already removed the row itself).
  // If it was the one being edited, stop editing it.
  function handleDeleted(id) {
    if (editing && editing._id === id) {
      setEditing(null)
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Problems</h1>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setShowImport(!showImport)}
          aria-expanded={showImport}
        >
          Import CSV
        </button>
      </div>

      {/* After an import that added problems, the list loads again. */}
      {showImport && <ImportPanel onImported={refresh} onClose={() => setShowImport(false)} />}

      <section className="dashboard-section">
        <h2>{editing ? 'Edit problem' : 'Log a problem'}</h2>
        {/* The key gives the form a fresh start whenever we switch to another problem. */}
        <ProblemForm
          key={editing ? editing._id : 'new'}
          problem={editing}
          onSubmit={handleSubmit}
          onCancel={() => setEditing(null)}
        />
      </section>

      <section className="dashboard-section">
        <h2>Problems</h2>
        <ProblemList refreshKey={refreshKey} onEdit={handleEdit} onChanged={handleDeleted} />
      </section>

      <Link to="/practice" className="back-link">
        ← Back to practice overview
      </Link>
    </section>
  )
}

export default ProblemsPage
