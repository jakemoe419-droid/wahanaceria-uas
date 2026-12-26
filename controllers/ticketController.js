const Ticket = require('../models/Ticket');

exports.getTickets = async (req, res) => {
  try {
    const totalAll = await Ticket.countDocuments();
    if (totalAll === 0) {
      await Ticket.insertMany([
        {
          namaTiket: 'Tiket Reguler',
          deskripsi: 'Akses semua wahana dasar seharian penuh (1 orang)',
          harga: 75000,
          kuotaHarian: 100
        },
        {
          namaTiket: 'Tiket Terusan',
          deskripsi: 'Akses semua wahana termasuk wahana ekstrem + 1 minuman (1 orang)',
          harga: 120000,
          kuotaHarian: 80
        },
        {
          namaTiket: 'Paket Keluarga',
          deskripsi: '4 tiket (2 dewasa & 2 anak) akses semua wahana dasar, hemat 15%',
          harga: 250000,
          kuotaHarian: 50
        }
      ]);
    }
    const tickets = await Ticket.find({ isDeleted: false }).sort({ harga: 1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTrashTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ isDeleted: true }).sort({ deletedAt: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createTicket = async (req, res) => {
  try {
    const { namaTiket, deskripsi, harga, kuotaHarian } = req.body;
    if (!namaTiket || !deskripsi || harga === undefined) {
      return res.status(400).json({ message: 'Nama tiket, deskripsi, dan harga wajib diisi.' });
    }
    const ticket = await Ticket.create({
      namaTiket,
      deskripsi,
      harga: Number(harga),
      kuotaHarian: Number(kuotaHarian) || 100
    });
    res.status(201).json({ message: 'Paket tiket berhasil ditambahkan', ticket });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateTicket = async (req, res) => {
  try {
    const { namaTiket, deskripsi, harga, kuotaHarian } = req.body;
    const ticket = await Ticket.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { namaTiket, deskripsi, harga: Number(harga), kuotaHarian: Number(kuotaHarian) },
      { new: true, runValidators: true }
    );
    if (!ticket) return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
    res.json({ message: 'Paket tiket berhasil diperbarui', ticket });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.softDeleteTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
    if (!ticket) return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
    res.json({ message: 'Tiket dipindahkan ke Tempat Sampah (Soft Delete).' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.restoreTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { isDeleted: false, deletedAt: null },
      { new: true }
    );
    if (!ticket) return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
    res.json({ message: 'Tiket berhasil dipulihkan!', ticket });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.permanentDeleteTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndDelete(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
    res.json({ message: 'Tiket dihapus permanen dari database.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
