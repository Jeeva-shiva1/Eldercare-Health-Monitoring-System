function validateSosTrigger(req, res, next) {
    const { location } = req.body;
    if (!location || location.lat == null || location.lng == null) {
        return res.status(400).json({ error: 'Valid location is required' });
    }

    next();
}

module.exports = {
    validateSosTrigger,
};
