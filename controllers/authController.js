const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// 1. Registrasi Publik (Khusus Pengunjung, Langsung Aktif Tanpa OTP)
exports.registerPengunjung = async (req, res) => {
  try {
    const { nama, email, password } = req.body;
    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi.' });
    }
if (!/^[A-Za-zÀ-ÿ\s'.-]+$/.test(nama.trim())) {
      return res.status(400).json({ message: 'Nama lengkap hanya boleh berisi huruf dan spasi, tidak boleh angka.' });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(400).json({ message: 'Email sudah terdaftar.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      nama,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: 'pengunjung',
      isApproved: true
    });

    res.status(201).json({
      message: 'Registrasi pengunjung berhasil!',
      token: generateToken(user._id),
      user: { id: user._id, nama: user.nama, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 2. Login Pengunjung
exports.loginPengunjung = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Email atau password salah.' });
    }

    if (user.role !== 'pengunjung') {
      return res.status(403).json({
        message: 'Akun ini adalah akun Staff. Silakan masuk melalui Portal Staff (Admin / Petugas).'
      });
    }

    res.json({
      token: generateToken(user._id),
      user: { id: user._id, nama: user.nama, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 3. Registrasi Staff (Petugas Gerbang / Admin dengan Kode Master)
exports.registerStaff = async (req, res) => {
  try {
    const { nama, email, password, role, adminCode } = req.body;
    if (!nama || !email || !password || !role) {
      return res.status(400).json({ message: 'Semua data wajib diisi.' });
    }
    if (!['petugas', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Peran staff tidak valid.' });
    }
if (!/^[A-Za-zÀ-ÿ\s'.-]+$/.test(nama.trim())) {
      return res.status(400).json({ message: 'Nama lengkap hanya boleh berisi huruf dan spasi, tidak boleh angka.' });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(400).json({ message: 'Email sudah digunakan.' });
    }

    let isApproved = false;
    if (role === 'admin') {
      const masterCode = process.env.ADMIN_SECRET_CODE || 'WAHANA-ADMIN-2026';
      if (adminCode !== masterCode) {
        return res.status(403).json({ message: 'Kode Otorisasi Master Admin salah!' });
      }
      isApproved = true;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const staff = await User.create({
      nama,
      email: email.toLowerCase(),
      password: hashedPassword,
      role,
      isApproved
    });

    if (role === 'petugas') {
      return res.status(201).json({
        pending: true,
        message: 'Pendaftaran Petugas Gerbang berhasil! Akun Anda berstatus Menunggu Verifikasi Admin.'
      });
    }

    res.status(201).json({
      pending: false,
      message: 'Akun Admin berhasil dibuat dan langsung aktif!',
      token: generateToken(staff._id),
      user: { id: staff._id, nama: staff.nama, email: staff.email, role: staff.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 4. Login Staff (Admin & Petugas Gerbang)
exports.loginStaff = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Email atau password staff salah.' });
    }

    if (!['admin', 'petugas'].includes(user.role)) {
      return res.status(403).json({
        message: 'Akun pengunjung tidak dapat masuk lewat Portal Staff.'
      });
    }

    if (!user.isApproved) {
      return res.status(403).json({
        message: 'Akun Petugas Gerbang Anda belum diverifikasi oleh Admin. Hubungi pengelola untuk aktivasi.'
      });
    }

    res.json({
      token: generateToken(user._id),
      user: { id: user._id, nama: user.nama, email: user.email, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Admin: Lihat Daftar Staff (Admin & Petugas)
exports.getAllStaff = async (req, res) => {
  try {
    const staffList = await User.find({ role: { $in: ['admin', 'petugas'] } })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(staffList);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 6. Admin: Setujui Akun Petugas Gerbang
exports.approveStaff = async (req, res) => {
  try {
    const staff = await User.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Akun staff tidak ditemukan.' });
    staff.isApproved = true;
    await staff.save();
    res.json({ message: `Akun ${staff.nama} (${staff.role}) berhasil diverifikasi!` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 7. Admin: Tambah Akun Staff Baru Langsung
exports.createStaffByAdmin = async (req, res) => {
  try {
    const { nama, email, password, role } = req.body;
    if (!nama || !email || !password || !['admin', 'petugas'].includes(role)) {
      return res.status(400).json({ message: 'Data staff tidak lengkap.' });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(400).json({ message: 'Email sudah terdaftar.' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await User.create({
      nama,
      email: email.toLowerCase(),
      password: hashedPassword,
      role,
      isApproved: true
    });

    res.status(201).json({ message: `Akun ${role} atas nama ${nama} berhasil dibuat.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 8. Admin: Hapus Akun Staff
exports.deleteStaff = async (req, res) => {
  try {
    if (req.params.id === String(req.user._id)) {
      return res.status(400).json({ message: 'Tidak dapat menghapus akun sendiri.' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Akun staff berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
