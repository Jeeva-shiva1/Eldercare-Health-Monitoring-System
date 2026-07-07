
const express = require('express');
const router = express.Router();

// Mount sub-routers
router.use('/users', require('./users'));
router.use('/medicines', require('./medicines'));
router.use('/sos', require('./sos'));

module.exports = router;