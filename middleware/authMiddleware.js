const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'Pengguna tidak ditemukan.' });
      }
      if (!req.user.isApproved) {
        return res.status(403).json({ message: 'Akun staff belum diverifikasi oleh Admin.' });
      }
      return next();
    } catch (error) {
      return res.status(401).json({ message: 'Sesi berakhir atau token tidak valid.' });
    }
  }
  return res.status(401).json({ message: 'Akses ditolak, silakan login terlebih dahulu.' });
};

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ message: 'Akses khusus Admin / Pengelola.' });
};

const petugasOnly = (req, res, next) => {
  if (req.user && req.user.role === 'petugas') {
    return next();
  }
  return res.status(403).json({ message: 'Akses khusus Petugas Gerbang.' });
};

module.exports = { protect, adminOnly, petugasOnly };
