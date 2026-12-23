import { LEVELS, TOPICS } from '../constants'
import { formatLevel, formatTopic } from '../utils/format'
import FormField from './FormField'

// The same sheet columns appear in the practice log and in the office's set editor.
// Only the student's form inserts a status and date between them.
function QuestionFields({ fieldProps, titleRef, children }) {
  return (
    <>
      <FormField label="Title" ref={titleRef} {...fieldProps('title')} />
      <FormField label="Link" inputMode="url" {...fieldProps('link')} hint="Optional. Starts with http:// or https://" />

      <FormField label="Topic" as="select" {...fieldProps('topic')}>
        <option value="">Choose a topic</option>
        {TOPICS.map((topic) => (
          <option key={topic} value={topic}>
            {formatTopic(topic)}
          </option>
        ))}
      </FormField>

      <FormField label="Level" as="select" {...fieldProps('level')}>
        <option value="">Choose a level</option>
        {LEVELS.map((level) => (
          <option key={level} value={level}>
            {formatLevel(level)}
          </option>
        ))}
      </FormField>

      {children}

      <FormField label="#" inputMode="numeric" {...fieldProps('number')} hint="Optional. The number in the sheet." />
      <FormField label="Companies" {...fieldProps('companies')} hint="Optional. Up to 300 characters." />
      <FormField label="Remarks" as="textarea" rows="2" {...fieldProps('notes')} hint="Optional. Up to 500 characters." />
    </>
  )
}

export default QuestionFields
