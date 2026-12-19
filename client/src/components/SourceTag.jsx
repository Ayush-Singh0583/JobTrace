import { sourceLabel } from '../utils/campus'

// A small tag: "Campus" (from the placement office) or "Off-campus" (the student's own).
function SourceTag({ drive }) {
  return <span className={drive.source === 'campus' ? 'source-tag source-tag-campus' : 'source-tag'}>{sourceLabel(drive)}</span>
}

export default SourceTag
