import { useRef, useState } from 'react'
import { addSetItem, deleteSetItem, updateSetItem } from '../../api/admin'
import { formatLevel, formatTopic } from '../../utils/format'
import ConfirmDialog from '../ConfirmDialog'
import EmptyState from '../EmptyState'
import SetItemForm from './SetItemForm'

function SetQuestions({ id, items, onChanged }) {
  const [editing, setEditing] = useState(null) // an item being edited, 'new' for the add form, or null
  const [itemToRemove, setItemToRemove] = useState(null)
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const removing = useRef(false) // stops two quick clicks removing the same question twice

  async function handleItemSubmit(payload) {
    if (editing === 'new') {
      await addSetItem(id, payload)
    } else {
      await updateSetItem(id, editing._id, payload)
    }
    setEditing(null)
    onChanged(editing === 'new' ? 'Question added.' : 'Question saved.')
  }

  async function handleRemoveItem() {
    if (removing.current) return
    removing.current = true
    setDialogBusy(true)
    setDialogError('')
    try {
      await deleteSetItem(id, itemToRemove._id)
      setItemToRemove(null)
      onChanged('Question removed from the set. Users who already have it keep it.')
    } catch (err) {
      setDialogError(err.message)
    } finally {
      removing.current = false
      setDialogBusy(false)
    }
  }

  return (
    <section className="dashboard-section">
      <div className="page-header">
        <h2>Questions ({items.length})</h2>
        {editing === null && (
          <button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}>
            Add question
          </button>
        )}
      </div>
      <p className="card-note">
        Changing, adding or removing a question here does not change the problems users already received. Use
        "Publish again" to give users the new questions.
      </p>

      {editing !== null && (
        <SetItemForm
          key={editing === 'new' ? 'new' : editing._id}
          item={editing === 'new' ? null : editing}
          onSubmit={handleItemSubmit}
          onCancel={() => setEditing(null)}
        />
      )}

      {items.length === 0 ? (
        <EmptyState title="No questions" message="Add a question, or make a new set from a CSV file." />
      ) : (
        <div className="card table-wrap">
          <table className="problem-table">
            <caption className="visually-hidden">Questions in this set</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Topic</th>
                <th scope="col">Question</th>
                <th scope="col">Difficulty</th>
                <th scope="col" className="col-companies">Companies</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td className="col-number">{item.number ?? ''}</td>
                  <td>{formatTopic(item.topic)}</td>
                  <td className="col-question">
                    {item.link ? (
                      <a href={item.link} target="_blank" rel="noopener noreferrer">
                        {item.title}
                      </a>
                    ) : (
                      item.title
                    )}
                  </td>
                  <td>
                    <span className={`pill pill-${item.level}`}>{formatLevel(item.level)}</span>
                  </td>
                  <td className="col-companies">
                    <div className="cell-clamp" title={item.companies}>
                      {item.companies}
                    </div>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-secondary" onClick={() => setEditing(item)} aria-label={`Edit ${item.title}`}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        onClick={() => { setDialogError(''); setItemToRemove(item) }}
                        aria-label={`Remove ${item.title}`}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        danger
        open={itemToRemove !== null}
        title="Remove this question?"
        message={itemToRemove ? `"${itemToRemove.title}" is removed from the set. Users who already have it keep it.` : ''}
        confirmLabel="Remove question"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleRemoveItem}
        onCancel={() => setItemToRemove(null)}
      />
    </section>
  )
}

export default SetQuestions
