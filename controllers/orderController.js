const Order = require('../models/Order');
const Ticket = require('../models/Ticket');

exports.createOrder = async (req, res) => {
  try {
    const { tiketId, namaPemesan, email, noWhatsapp, jumlah, tanggalKunjungan, metodePembayaran } = req.body;
    if (!tiketId || !namaPemesan || !email || !noWhatsapp || !jumlah || !tanggalKunjungan) {
      return res.status(400).json({ message: 'Semua data pemesanan wajib diisi.' });
    }
    const qty = Number(jumlah);
    if (qty < 1) return res.status(400).json({ message: 'Jumlah tiket minimal 1.' });

    const ticket = await Ticket.findOne({ _id: tiketId, isDeleted: false });
    if (!ticket) return res.status(404).json({ message: 'Jenis tiket tidak tersedia.' });

    const existingOrders = await Order.find({
      tiket: tiketId,
      tanggalKunjungan,
      statusPembayaran: { $ne: 'Dibatalkan' },
      isDeleted: false
    });
    const sudahTerpesan = existingOrders.reduce((sum, item) => sum + item.jumlah, 0);
    const sisaKuota = ticket.kuotaHarian - sudahTerpesan;

    if (qty > sisaKuota) {
      return res.status(400).json({
        message: `Kuota tidak mencukupi! Sisa kuota ${ticket.namaTiket} pada ${tanggalKunjungan} tinggal ${Math.max(0, sisaKuota)} tiket.`
      });
    }

    const tglCompact = tanggalKunjungan.replace(/-/g, '');
    const acak = Math.floor(1000 + Math.random() * 9000);
    const kodeTiket = `WC-${tglCompact}-${acak}`;
    const totalBayar = (ticket.harga * qty) + 2500;

    const order = await Order.create({
      kodeTiket,
      user: req.user.id,
      namaPemesan,
      email,
      noWhatsapp,
      tiket: ticket._id,
      namaTiketSnapshot: ticket.namaTiket,
      hargaSatuanSnapshot: ticket.harga,
      jumlah: qty,
      tanggalKunjungan,
      metodePembayaran: metodePembayaran || 'QRIS',
      totalBayar,
      statusPembayaran: 'Lunas'
    });

    res.status(201).json({ message: 'Pembayaran berhasil! E-Tiket QR telah diterbitkan.', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id, isDeleted: false }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find({ isDeleted: false })
      .populate('user', 'nama username')
      .sort({ createdAt: -1 });

    const lunasOrders = orders.filter(o => o.statusPembayaran === 'Lunas');
    const stats = {
      tiketTerjual: lunasOrders.reduce((sum, o) => sum + o.jumlah, 0),
      pendapatan: lunasOrders.reduce((sum, o) => sum + o.totalBayar, 0),
      sudahMasuk: orders.filter(o => o.sudahDigunakan).reduce((sum, o) => sum + o.jumlah, 0),
      pesananMenunggu: orders.filter(o => o.statusPembayaran === 'Menunggu').length
    };
    res.json({ stats, orders });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { statusPembayaran } = req.body;
    if (!['Lunas', 'Menunggu', 'Dibatalkan'].includes(statusPembayaran)) {
      return res.status(400).json({ message: 'Status tidak valid.' });
    }
    const order = await Order.findByIdAndUpdate(req.params.id, { statusPembayaran }, { new: true });
    if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
    res.json({ message: 'Status pesanan diperbarui.', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.validateTicket = async (req, res) => {
  try {
    const { kodeTiket } = req.body;
    if (!kodeTiket) return res.status(400).json({ message: 'Kode tiket wajib dimasukkan.' });

    const order = await Order.findOne({ kodeTiket: kodeTiket.trim().toUpperCase(), isDeleted: false });
    if (!order) {
      return res.status(404).json({ valid: false, message: 'Tiket DITOLAK: Kode tiket tidak ditemukan.' });
    }
    if (order.statusPembayaran !== 'Lunas') {
      return res.status(400).json({
        valid: false,
        message: `Tiket DITOLAK: Status pesanan masih "${order.statusPembayaran}".`
      });
    }
    if (order.sudahDigunakan) {
      const waktu = new Date(order.waktuValidasi).toLocaleString('id-ID');
      return res.status(400).json({
        valid: false,
        message: `Tiket DITOLAK: Tiket ini sudah pernah digunakan pada ${waktu}.`
      });
    }

    const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    if (order.tanggalKunjungan !== hariIni) {
      return res.status(400).json({
        valid: false,
        message: `Tiket DITOLAK: Tanggal kunjungan (${order.tanggalKunjungan}) tidak sesuai dengan hari ini (${hariIni}).`
      });
    }

    order.sudahDigunakan = true;
    order.waktuValidasi = new Date();
    await order.save();

    res.json({ valid: true, message: 'VALIDASI BERHASIL! Pengunjung dipersilakan masuk.', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getValidatedHistory = async (req, res) => {
  try {
    const history = await Order.find({ sudahDigunakan: true, isDeleted: false })
      .sort({ waktuValidasi: -1 })
      .limit(30);
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
