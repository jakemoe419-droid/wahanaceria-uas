const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { nama, username, password, role } = req.body;
    if (!nama || !username || !password || password.length < 6) {
      return res.status(400).json({ message: 'Nama, username, & password (min. 6 karakter) wajib diisi' });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: 'Username sudah digunakan' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      nama,
      username,
      password: hashedPassword,
      role: ['pengunjung', 'admin', 'petugas'].includes(role) ? role : 'pengunjung'
    });

    res.status(201).json({ message: 'Registrasi berhasil! Silakan login.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ message: 'Username atau password salah' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Username atau password salah' });

    const token = jwt.sign(
      { id: user._id, username: user.username, nama: user.nama, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      message: 'Login berhasil',
      token,
      user: { id: user._id, nama: user.nama, username: user.username, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};