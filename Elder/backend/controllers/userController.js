const User = require('../models/User');
const FamilyGroup = require('../models/FamilyGroup');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Generate JWT token
function generateToken(user) {
    return jwt.sign(
        {
            userId: user._id,
            role: user.role,
            familyGroupId: user.familyGroupId
        },
        JWT_SECRET,
        { expiresIn: '24h' }
    );
}

// ================= REGISTER =================
async function register(req, res) {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                error: "Validation failed",
                details: errors.array()
            });
        }

        const { name, email, password, role, familyGroupName } = req.body;

        // Check existing user
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Find or create family group
        let familyGroup = await FamilyGroup.findOne({ name: familyGroupName });
        if (!familyGroup) {
            familyGroup = new FamilyGroup({ name: familyGroupName });
            await familyGroup.save();
        }

        // Create user
        const user = new User({
            name,
            email,
            password, // make sure hashing is handled in model
            role,
            familyGroupId: familyGroup._id
        });

        await user.save();

        // Add to family group
        if (role === 'elder') {
            familyGroup.elders.push(user._id);
        } else {
            familyGroup.familyMembers.push(user._id);
        }

        await familyGroup.save();

        const token = generateToken(user);

        res.status(201).json({
            message: 'Registration successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                familyGroupId: user.familyGroupId
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
}

// ================= LOGIN =================
async function login(req, res) {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                error: "Validation failed",
                details: errors.array()
            });
        }

        const { email, password } = req.body;

        // Find user
        const user = await User.findOne({ email }).populate('familyGroupId');
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Check password
        const isValidPassword = await user.comparePassword(password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = generateToken(user);

        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                familyGroupId: user.familyGroupId
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' }); // ✅ fixed message
    }
}

// ================= GET FAMILY MEMBERS =================
async function getFamilyMembers(req, res) {
    try {
        const userId = req.user.userId;

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const familyGroup = await FamilyGroup.findById(user.familyGroupId)
            .populate('elders', 'name email role')
            .populate('familyMembers', 'name email role');

        if (!familyGroup) {
            return res.status(404).json({ error: 'Family group not found' });
        }

        res.status(200).json({
            familyGroup: {
                name: familyGroup.name,
                elders: familyGroup.elders,
                familyMembers: familyGroup.familyMembers
            }
        });

    } catch (error) {
        console.error('Get family members error:', error);
        res.status(500).json({ error: 'Failed to fetch family members' });
    }
}

// ================= SUBSCRIBE TO PUSH =================
async function subscribeToPush(req, res) {
    try {
        const subscription = req.body;
        await User.findByIdAndUpdate(req.user.userId, { pushSubscription: subscription });
        res.status(201).json({ message: 'Subscription saved successfully.' });
    } catch (err) {
        console.error('Subscribe to push error:', err);
        res.status(500).json({ error: 'Failed to save subscription.' });
    }
}

module.exports = {
    register,
    login,
    getFamilyMembers,
    subscribeToPush
};