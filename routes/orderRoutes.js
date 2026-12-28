const express = require('express');
const router = express.Router();
const {
  getPaymentConfig,
  createOrder,
  confirmPayment,
  midtransNotification,
  getMyOrders,
  cancelOrRefundOrder,
  getAllOrders,
  updateOrderStatus,
  validateTicket,
  getValidatedHistory
} = require('../controllers/orderController');
const { protect, adminOnly, petugasOnly } = require('../middleware/authMiddleware');

router.get('/payment-config', getPaymentConfig);
router.post('/midtrans-notification', midtransNotification);

router.post('/', protect, createOrder);
router.post('/:id/confirm-payment', protect, confirmPayment);
router.get('/my', protect, getMyOrders);
router.post('/:id/cancel', protect, cancelOrRefundOrder);

router.get('/', protect, adminOnly, getAllOrders);
router.patch('/:id/status', protect, adminOnly, updateOrderStatus);

router.post('/validate', protect, petugasOnly, validateTicket);
router.get('/validated', protect, petugasOnly, getValidatedHistory);

module.exports = router;
