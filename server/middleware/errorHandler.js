module.exports = function errorHandler(err, _req, res, _next) {
  console.error('Unhandled server error');
  const status = err.status || 500;
  const message = err.message || 'Internal server error';
  res.status(status).json({ error: message });
};
