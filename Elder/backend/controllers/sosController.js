const SOS = require('../models/SOS');
const User = require('../models/User');

async function getAllSosEvents(req, res, next) {
    try {
        let filter = {};

        if (req.user.role === 'elder') {
            // Elder sees only their own SOS events
            filter = { userId: req.user.userId };
        } else if (req.user.role === 'family') {
            // Family sees SOS events of their elder
            const elder = await User.findOne({
                familyGroupId: req.user.familyGroupId,
                role: 'elder'
            });
            if (elder) {
                filter = { userId: elder._id };
            } else {
                return res.json([]); // No elder in family group
            }
        }

        const events = await SOS.find(filter).sort({ createdAt: -1 });
        res.json(events);
    } catch (err) {
        next(err);
    }
}

async function triggerSosEvent(req, res, next) {
    try {
        const { location, message } = req.body;
        const sosEvent = new SOS({
            userId: req.user.userId,
            location,
            message
        });
        const saved = await sosEvent.save();

        // Emit real-time notification to family members
        const io = req.app.get('io');
        const user = await User.findById(req.user.userId);
        
        if (io && user && user.familyGroupId) {
            const alertData = {
                elderName: user.name,
                elderId: user._id,
                location,
                message: message || "Emergency SOS!",
                timestamp: new Date(),
                familyGroupId: user.familyGroupId
            };
            io.to(`family-${user.familyGroupId}`).emit('sos-alert', alertData);
            console.log(`📡 SOS alert emitted to family-${user.familyGroupId}`);
        }

        res.status(201).json(saved);
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getAllSosEvents,
    triggerSosEvent,
};
