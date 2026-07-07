const express = require('express');
const { getAllSosEvents, triggerSosEvent } = require('../controllers/sosController');
const { validateSosTrigger } = require('../middleware/validateSOS');
const { authenticateToken, requireElder, requireFamily } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, getAllSosEvents);
router.post('/trigger', authenticateToken, requireElder, validateSosTrigger, triggerSosEvent);

module.exports = router;
