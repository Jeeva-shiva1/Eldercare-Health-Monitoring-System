const Medicine = require('../models/Medicine');
const User = require('../models/User');

async function getAllMedicines(req, res, next) {
    try {
        let filter = {};

        if (req.user.role === 'elder') {
            // Elder sees only their own medicines
            filter = { userId: req.user.userId };
        } else if (req.user.role === 'family') {
            // Family sees medicines of their elder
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

        const medicines = await Medicine.find(filter).sort({ createdAt: -1 });
        res.json(medicines);
    } catch (err) {
        next(err);
    }
}

async function getMedicineById(req, res, next) {
    try {
        const medicine = await Medicine.findById(req.params.id);
        if (!medicine) {
            return res.status(404).json({ error: 'Medicine not found' });
        }
        res.json(medicine);
    } catch (err) {
        next(err);
    }
}

async function createMedicine(req, res, next) {
    try {
        const { name, dosage, time, frequency, dayOfWeek } = req.body;
        let targetUserId = req.user.userId;

        // If a family member is adding medicine, associate it with the elder in their group
        if (req.user.role.toLowerCase() === 'family') {
            const elder = await User.findOne({
                familyGroupId: req.user.familyGroupId,
                role: 'elder'
            });
            if (!elder) {
                return res.status(404).json({ error: 'No elder found in your family group to add medicine for.' });
            }
            targetUserId = elder._id;
        }

        const newMedicine = new Medicine({
            userId: targetUserId,
            name,
            dosage,
            time,
            frequency,
            dayOfWeek
        });

        const saved = await newMedicine.save();
        res.status(201).json(saved);
    } catch (err) {
        next(err);
    }
}

async function updateMedicine(req, res, next) {
    try {
        const { name, dosage, time, frequency, status } = req.body;
        
        // Find medicine first to check ownership/group
        const medicine = await Medicine.findById(req.params.id);
        if (!medicine) {
            return res.status(404).json({ error: 'Medicine not found' });
        }

        // Authorization check: Must be the elder themselves or a family member in the same group
        const elder = await User.findById(medicine.userId);
        if (!elder || (elder._id.toString() !== req.user.userId.toString() && 
            elder.familyGroupId.toString() !== req.user.familyGroupId.toString())) {
            return res.status(403).json({ error: 'Unauthorized to update this medicine' });
        }

        const updateData = {};
        if (name) updateData.name = name;
        if (dosage) updateData.dosage = dosage;
        if (time) updateData.time = time;
        if (frequency) updateData.frequency = frequency;
        if (status) updateData.status = status;

        const updated = await Medicine.findByIdAndUpdate(req.params.id, updateData, { new: true });
        res.json(updated);
    } catch (err) {
        next(err);
    }
}

async function deleteMedicine(req, res, next) {
    try {
        const medicine = await Medicine.findById(req.params.id);
        if (!medicine) {
            return res.status(404).json({ error: 'Medicine not found' });
        }

        // Authorization check
        const elder = await User.findById(medicine.userId);
        if (!elder || (elder._id.toString() !== req.user.userId.toString() && 
            elder.familyGroupId.toString() !== req.user.familyGroupId.toString())) {
            return res.status(403).json({ error: 'Unauthorized to delete this medicine' });
        }

        await Medicine.findByIdAndDelete(req.params.id);
        res.json({ message: 'Medicine deleted successfully' });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getAllMedicines,
    getMedicineById,
    createMedicine,
    updateMedicine,
    deleteMedicine,
};
