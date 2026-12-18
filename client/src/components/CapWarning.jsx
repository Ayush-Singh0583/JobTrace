import { PLACEMENT_CAP_LPA } from '../constants'

// The yellow warning for drives paying at or above the college cap.
// It is words in a box, not only a colour, so it also works for colour-blind users.
// role="note" tells screen readers this is side information.
function CapWarning() {
  return (
    <p className="cap-warning" role="note">
      <strong>{PLACEMENT_CAP_LPA} LPA or more.</strong> If you get placed here, you can&apos;t sit
      later drives.
    </p>
  )
}

export default CapWarning
