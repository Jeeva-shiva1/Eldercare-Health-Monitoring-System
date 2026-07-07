const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { register, login, getFamilyMembers, subscribeToPush } = require('../controllers/userController');
const { authenticateToken } = require('../middleware/auth');

// Validation rules
const registerValidation = [
    body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['elder', 'family']).withMessage('Role must be either elder or family'),
    body('familyGroupName').trim().isLength({ min: 2 }).withMessage('Family group name is required')
];

const loginValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
    body('password').exists().withMessage('Password is required')
];

// Routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.get('/family-members', authenticateToken, getFamilyMembers);
router.post('/subscribe', authenticateToken, subscribeToPush);

module.exports = router;