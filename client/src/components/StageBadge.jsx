import { formatStage } from '../utils/format'

// A small coloured label for the stage. The word is always shown, so colour is never the only clue.
// The class (e.g. "badge-applied") picks the colour in index.css.
function StageBadge({ stage }) {
  return <span className={`badge badge-${stage}`}>{formatStage(stage)}</span>
}

export default StageBadge
