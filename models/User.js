const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  nama: {
    type: String,
    required: [true, 'Nama lengkap wajib diisi'],
    trim: true
  },
  username: {
    type: String,
    required: [true, 'Username wajib diisi'],
    unique: true,
    minlength: [3, 'Username minimal 3 karakter'],
    trim: true
  },
  password: {
    type: String,
    required: [true, 'Password wajib diisi'],
    minlength: [6, 'Password minimal 6 karakter']
  },
  role: {
    type: String,
    enum: ['pengunjung', 'admin', 'petugas'],
    default: 'pengunjung'
  }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);