const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  kodeTiket: {
    type: String,
    required: true,
    unique: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  namaPemesan: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true
  },
  noWhatsapp: {
    type: String,
    required: true
  },
  tiket: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true
  },
  namaTiketSnapshot: String,
  hargaSatuanSnapshot: Number,
  jumlah: {
    type: Number,
    required: true,
    min: 1
  },
  tanggalKunjungan: {
    type: String,
    required: true
  },
  metodePembayaran: {
    type: String,
    enum: ['QRIS', 'Virtual Account', 'E-Wallet'],
    default: 'QRIS'
  },
  totalBayar: {
    type: Number,
    required: true
  },
  statusPembayaran: {
    type: String,
    enum: ['Lunas', 'Menunggu', 'Dibatalkan'],
    default: 'Lunas'
  },
  sudahDigunakan: {
    type: Boolean,
    default: false
  },
  waktuValidasi: {
    type: Date,
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);