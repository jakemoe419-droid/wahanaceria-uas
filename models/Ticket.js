const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  namaTiket: {
    type: String,
    required: [true, 'Nama paket tiket wajib diisi'],
    trim: true
  },
  deskripsi: {
    type: String,
    required: [true, 'Deskripsi wahana/fasilitas wajib diisi']
  },
  harga: {
    type: Number,
    required: [true, 'Harga tiket wajib diisi'],
    min: [0, 'Harga tidak boleh negatif']
  },
  kuotaHarian: {
    type: Number,
    default: 100
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

module.exports = mongoose.model('Ticket', ticketSchema);
