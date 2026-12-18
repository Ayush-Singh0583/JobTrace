// Runs when no route matched the request. It sends the 404 in our standard error shape.
function notFound(req, res) {
  res.status(404).json({
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      details: null,
    },
  });
}

module.exports = notFound;
