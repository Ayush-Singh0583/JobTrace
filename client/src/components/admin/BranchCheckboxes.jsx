import { BRANCHES, BRANCH_NAMES } from '../../constants'

function BranchCheckboxes({ values, onChange, error, disabled }) {
  const selected = BRANCHES.filter((code) => values.includes(code))

  function toggle(code, checked) {
    onChange(checked ? [...selected, code] : selected.filter((item) => item !== code))
  }

  return (
    <fieldset className="branches" disabled={disabled} aria-describedby={error ? 'branch-hint branch-error' : 'branch-hint'}>
      <legend>Eligible branches</legend>
      <div className="branch-actions">
        <p id="branch-hint" className="field-hint">No branch ticked means every branch may apply.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" disabled={selected.length === BRANCHES.length && !error} onClick={() => onChange(BRANCHES)}>
            Select all
          </button>
          <button type="button" className="btn btn-secondary" disabled={values.length === 0} onClick={() => onChange([])}>
            Clear
          </button>
        </div>
      </div>
      {error && <p id="branch-error" className="field-error" role="alert">{error}</p>}
      <div className="branch-grid">
        {BRANCHES.map((code) => (
          <label key={code}>
            <input
              type="checkbox"
              name="branches"
              value={code}
              checked={selected.includes(code)}
              onChange={(event) => toggle(code, event.target.checked)}
            />
            <span><strong>{code}</strong> {BRANCH_NAMES[code]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default BranchCheckboxes
