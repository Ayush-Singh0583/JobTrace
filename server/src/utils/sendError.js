// Sends an error in the one shape every route uses: { error: { message, details } }.
// details is optional: { fieldName: message }, so a form can show each message under its field.
// It is for errors the code finds itself. Errors thrown by Mongoose (a bad id, a broken rule, a duplicate)
// go to middleware/errorHandler.js, which answers in the same shape.
function sendError(res, status, message, details = null) {
  return res.status(status).json({ error: { message, details } });
}

module.exports = sendError;
