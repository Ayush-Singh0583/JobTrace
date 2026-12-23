// A label, the input and the hint or error under it.
// htmlFor/id connect the label to the input, so clicking the label focuses the input.
// aria-invalid / aria-describedby tell screen readers about the error under the field.
function FormField({ as: Control = 'input', name, id = name, label, hint, error, type, ...props }) {
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        name={name}
        type={Control === 'input' ? type || 'text' : undefined}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={messageId}
        {...props}
      />
      {error && <p className="field-error" role="alert" id={messageId}>{error}</p>}
      {hint && !error && <p className="field-hint" id={messageId}>{hint}</p>}
    </div>
  )
}

export default FormField
