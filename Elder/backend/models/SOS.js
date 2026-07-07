const mongoose = require('mongoose');

const sosSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    location: {
        lat: { type: mongoose.Schema.Types.Mixed, required: true },
        lng: { type: mongoose.Schema.Types.Mixed, required: true }
    },
    message: { type: String, default: 'SOS triggered' },
    status: {
        type: String,
        enum: ['pending', 'acknowledged', 'resolved'],
        default: 'pending'
    },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('SOS', sosSchema);
