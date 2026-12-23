const sendError = require('../utils/sendError');

// Runs when no route matched the request. It sends the 404 in our standard error shape.
function notFound(req, res) {
  sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
}

module.exports = notFound;
