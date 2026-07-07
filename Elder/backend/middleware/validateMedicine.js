function validateMedicineCreate(req, res, next) {
    const { name, dosage, time, frequency } = req.body;
    if (!name || !dosage || !time) {
        return res.status(400).json({ error: 'Name, dosage, and time are required' });
    }
    if (frequency && !['daily', 'weekly', 'needed'].includes(frequency)) {
        return res.status(400).json({ error: 'Invalid frequency value' });
    }
    next();
}

function validateMedicineUpdate(req, res, next) {
    const { name, dosage, time, frequency, status } = req.body;
    if (!name && !dosage && !time && !frequency && !status) {
        return res.status(400).json({ error: 'At least one field is required to update' });
    }

    if (status && !['pending', 'taken', 'missed'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
    }

    if (frequency && !['daily', 'weekly', 'needed'].includes(frequency)) {
        return res.status(400).json({ error: 'Invalid frequency value' });
    }

    next();
}

module.exports = {
    validateMedicineCreate,
    validateMedicineUpdate,
};
