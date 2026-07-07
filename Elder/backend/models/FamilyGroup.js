const mongoose = require('mongoose');

const familyGroupSchema = new mongoose.Schema({
    name: { type: String, required: true },
    elders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    familyMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('FamilyGroup', familyGroupSchema);