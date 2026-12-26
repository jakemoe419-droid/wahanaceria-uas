const express = require('express');
const router = express.Router();
const orderCtrl = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.post('/', protect, orderCtrl.createOrder);
router.get('/my', protect, orderCtrl.getMyOrders);
router.get('/', protect, authorize('admin'), orderCtrl.getAllOrders);
router.patch('/:id/status', protect, authorize('admin'), orderCtrl.updateOrderStatus);
router.post('/validate', protect, authorize('petugas', 'admin'), orderCtrl.validateTicket);
router.get('/validated', protect, authorize('petugas', 'admin'), orderCtrl.getValidatedHistory);

module.exports = router;
