const express = require('express');
const router = express.Router();
const {
  getTickets,
  getTrashTickets,
  createTicket,
  updateTicket,
  softDeleteTicket,
  restoreTicket,
  permanentDeleteTicket
} = require('../controllers/ticketController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', getTickets);
router.get('/trash', protect, adminOnly, getTrashTickets);
router.post('/', protect, adminOnly, createTicket);
router.put('/:id', protect, adminOnly, updateTicket);
router.delete('/:id', protect, adminOnly, softDeleteTicket);
router.patch('/:id/restore', protect, adminOnly, restoreTicket);
router.delete('/:id/permanent', protect, adminOnly, permanentDeleteTicket);

module.exports = router;
