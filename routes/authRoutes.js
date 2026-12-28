const express = require('express');
const router = express.Router();
const {
  registerPengunjung,
  loginPengunjung,
  registerStaff,
  loginStaff,
  getAllStaff,
  approveStaff,
  createStaffByAdmin,
  deleteStaff
} = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.post('/register', registerPengunjung);
router.post('/login', loginPengunjung);
router.post('/staff-register', registerStaff);
router.post('/staff-login', loginStaff);

router.get('/staff', protect, adminOnly, getAllStaff);
router.post('/staff/create', protect, adminOnly, createStaffByAdmin);
router.patch('/staff/:id/approve', protect, adminOnly, approveStaff);
router.delete('/staff/:id', protect, adminOnly, deleteStaff);

module.exports = router;
