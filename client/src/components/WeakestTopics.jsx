import { formatTopic } from '../utils/format'

// A numbered list of topics, weakest first. The server decides the order and the score;
// this component only shows what it is given.
//   topics  an array like [{ topic: 'graphs', score: 0 }, { topic: 'dp', score: 2 }]
function WeakestTopics({ topics }) {
  return (
    <>
      <ol className="weakest-list">
        {topics.map(({ topic, score }) => (
          <li key={topic}>
            <span className="weakest-topic">{formatTopic(topic)}</span>
            <span className="weakest-score">
              {score === 0 ? 'Nothing solved yet' : `Score ${score}`}
            </span>
          </li>
        ))}
      </ol>
      <p className="field-hint">Score = easy ×1 + medium ×2 + hard ×3, for each problem you solved.</p>
    </>
  )
}

export default WeakestTopics
