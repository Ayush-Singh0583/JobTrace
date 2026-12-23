// Copies only the allowed fields from a request body. Everything else is dropped: the owner, fields
// that only the server may set, and MongoDB commands like $set.
// A list of what IS allowed is safer than a list of what is not, because you cannot forget something.
function pickFields(body, allowed) {
  const picked = {};
  for (const field of allowed) {
    if (body?.[field] !== undefined) picked[field] = body[field];
  }
  return picked;
}

module.exports = pickFields;
