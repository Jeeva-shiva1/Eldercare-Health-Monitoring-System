function notFound(req, res, next) {
    res.status(404).json({ error: 'Endpoint not found' });
}

function errorHandler(err, req, res, next) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
}

module.exports = {
    notFound,
    errorHandler,
};
