const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    dosage: { type: String, required: true },
    time: { type: String, required: true },
    frequency: { type: String, enum: ['daily', 'weekly', 'needed'], default: 'daily' },
    dayOfWeek: { type: Number, min: 0, max: 6, default: null }, // 0 = Sunday, 1 = Monday, etc.
    status: { type: String, enum: ['pending', 'taken', 'missed'], default: 'pending' },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Medicine', medicineSchema);
