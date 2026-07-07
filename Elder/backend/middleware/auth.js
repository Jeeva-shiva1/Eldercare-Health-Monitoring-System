const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// JWT Authentication middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, async (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }

        try {
            const user = await User.findById(decoded.userId);
            if (!user) {
                return res.status(401).json({ error: 'User not found' });
            }

            req.user = {
                userId: user._id,
                role: user.role,
                familyGroupId: user.familyGroupId
            };
            next();
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });
}

// Role-based access control
function requireElder(req, res, next) {
    if (!req.user || !req.user.role || req.user.role.toLowerCase() !== 'elder') {
        return res.status(403).json({ error: 'Forbidden: Elder access required' });
    }
    next();
}

function requireFamily(req, res, next) {
    if (!req.user || !req.user.role || req.user.role.toLowerCase() !== 'family') {
        return res.status(403).json({ error: 'Forbidden: Family access required' });
    }
    next();
}

// Legacy auth function for backward compatibility (can be removed later)
function auth(req, res, next) {
    const role = req.headers['x-user-role'];
    if (!role || !['elder', 'family'].includes(role)) {
        return res.status(401).json({ error: 'Unauthorized: Invalid or missing user role' });
    }
    req.userRole = role;
    next();
}

module.exports = {
    authenticateToken,
    requireElder,
    requireFamily,
    auth // Keep for backward compatibility
};