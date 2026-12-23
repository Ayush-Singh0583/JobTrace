export function toFormValues(item) {
  return {
    title: item?.title ?? '',
    link: item?.link ?? '',
    topic: item?.topic ?? '',
    level: item?.level ?? '',
    number: item?.number != null ? String(item.number) : '',
    companies: item?.companies ?? '',
    notes: item?.notes ?? '',
  }
}

// The same rules as the server (models/ProblemSet.js). Returns { field: message }.
export function validate(values) {
  const errors = {}
  const title = values.title.trim()
  if (!title) errors.title = 'Title is required'
  else if (title.length < 2) errors.title = 'Title must be at least 2 characters'
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters'
  if (values.link.trim() && !/^https?:\/\//.test(values.link.trim())) errors.link = 'Link must start with http:// or https://'
  if (!values.topic) errors.topic = 'Topic is required'
  if (!values.level) errors.level = 'Level is required'
  if (values.number.trim() && !/^[1-9]\d*$/.test(values.number.trim())) errors.number = 'Number must be a whole number, 1 or more'
  if (values.companies.length > 300) errors.companies = 'Companies must be at most 300 characters'
  if (values.notes.length > 500) errors.notes = 'Notes must be at most 500 characters'
  return errors
}

export function toPayload(values) {
  return {
    title: values.title.trim(),
    link: values.link.trim(),
    topic: values.topic,
    level: values.level,
    number: values.number.trim(),
    companies: values.companies.trim(),
    notes: values.notes.trim(),
  }
}
