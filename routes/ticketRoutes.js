const express = require('express');
const router = express.Router();
const ticketCtrl = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/', ticketCtrl.getTickets);
router.get('/trash', protect, authorize('admin'), ticketCtrl.getTrashTickets);
router.post('/', protect, authorize('admin'), ticketCtrl.createTicket);
router.put('/:id', protect, authorize('admin'), ticketCtrl.updateTicket);
router.delete('/:id', protect, authorize('admin'), ticketCtrl.softDeleteTicket);
router.patch('/:id/restore', protect, authorize('admin'), ticketCtrl.restoreTicket);
router.delete('/:id/permanent', protect, authorize('admin'), ticketCtrl.permanentDeleteTicket);

module.exports = router;
