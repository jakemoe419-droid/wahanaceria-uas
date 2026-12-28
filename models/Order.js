const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  kodeTiket: { type: String, required: true, unique: true },
  namaTiketSnapshot: { type: String, required: true },
  hargaSatuan: { type: Number, required: true },
  jumlah: { type: Number, required: true, min: 1 },
  totalBayar: { type: Number, required: true },
  tanggalKunjungan: { type: String, required: true }, // YYYY-MM-DD
  namaPemesan: { type: String, required: true },
  noWhatsapp: { type: String, required: true },
  metodePembayaran: { type: String, default: 'Midtrans Snap' },
  statusPembayaran: {
    type: String,
    enum: ['Menunggu', 'Lunas', 'Dibatalkan', 'Refund'],
    default: 'Menunggu'
  },
  snapToken: { type: String, default: '' },
  snapRedirectUrl: { type: String, default: '' },
  sudahDigunakan: { type: Boolean, default: false },
  waktuValidasi: { type: Date, default: null },
  divalidasiOleh: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
