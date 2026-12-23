import { percentDone } from '../../utils/format'

function PublishStatus({ job }) {
  if (!job) return null

  if (job.status === 'failed') {
    return (
      <p role="alert" className="notice notice-warn">
        Publishing failed. Using “Publish again” is safe because nobody gets a problem twice.
      </p>
    )
  }

  if (job.status === 'done') {
    return (
      <p className="notice" role="status">
        {`Published to ${job.usersTotal} users: ${job.added} problems added` +
          (job.skipped > 0 ? `, ${job.skipped} skipped because the user already had them.` : '.')}
      </p>
    )
  }

  const percent = percentDone(job.usersDone, job.usersTotal)
  return (
    <div className="notice publish-progress" role="status">
      <span>{`Publishing... ${job.usersDone} of ${job.usersTotal} users`}</span>
      <div className="progress" role="progressbar" aria-label="Publishing" aria-valuenow={percent}>
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export default PublishStatus
