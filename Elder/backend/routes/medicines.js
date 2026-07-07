const express = require('express');
const {
    getAllMedicines,
    getMedicineById,
    createMedicine,
    updateMedicine,
    deleteMedicine,
} = require('../controllers/medicineController');
const {
    validateMedicineCreate,
    validateMedicineUpdate,
} = require('../middleware/validateMedicine');
const { authenticateToken, requireElder } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, getAllMedicines);
router.get('/:id', authenticateToken, getMedicineById);
router.post('/', authenticateToken, validateMedicineCreate, createMedicine);
router.put('/:id', authenticateToken, validateMedicineUpdate, updateMedicine);
router.delete('/:id', authenticateToken, deleteMedicine);

module.exports = router;
