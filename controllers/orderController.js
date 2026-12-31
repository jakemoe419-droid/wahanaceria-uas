const Order = require('../models/Order');
const Ticket = require('../models/Ticket');

const getMidtransAuthHeader = () => {
  const serverKey = process.env.MIDTRANS_SERVER_KEY || '';
  return 'Basic ' + Buffer.from(serverKey + ':').toString('base64');
};

const isMidtransReady = () => {
  return Boolean(process.env.MIDTRANS_SERVER_KEY && process.env.MIDTRANS_CLIENT_KEY);
};

// Konfigurasi publik Midtrans Client Key untuk Frontend
exports.getPaymentConfig = (req, res) => {
  res.json({
    isMidtransConfigured: isMidtransReady(),
    clientKey: process.env.MIDTRANS_CLIENT_KEY || ''
  });
};

// Buat Pesanan Baru + Request Snap Token Midtrans Sandbox
exports.createOrder = async (req, res) => {
  try {
    const { ticketId, jumlah, tanggalKunjungan, namaPemesan, noWhatsapp } = req.body;
    const qty = Number(jumlah);

    if (!ticketId || !qty || qty < 1 || !tanggalKunjungan || !namaPemesan || !noWhatsapp) {
      return res.status(400).json({ message: 'Lengkapi seluruh data pemesanan tiket.' });
    }
if (!/^[A-Za-zÀ-ÿ\s'.-]+$/.test(namaPemesan.trim())) {
      return res.status(400).json({ message: 'Nama pemesan tidak valid, hanya boleh berisi huruf dan spasi.' });
    }

    if (!/^(\+62|62|0)8[1-9][0-9]{7,11}$/.test(noWhatsapp.trim())) {
      return res.status(400).json({ message: 'Nomor WhatsApp tidak valid.' });
    }
    const ticket = await Ticket.findOne({ _id: ticketId, isDeleted: false });
    if (!ticket) {
      return res.status(404).json({ message: 'Paket tiket tidak ditemukan atau sudah tidak tersedia.' });
    }

    // Cek sisa kuota pada tanggal kunjungan (termasuk lintas bulan/tahun)
    const existingOrders = await Order.find({
      ticketId: ticket._id,
      tanggalKunjungan,
      statusPembayaran: { $in: ['Lunas', 'Menunggu'] }
    });
    const terpesan = existingOrders.reduce((sum, item) => sum + item.jumlah, 0);
    if (terpesan + qty > ticket.kuotaHarian) {
      return res.status(400).json({
        message: `Kuota tidak mencukupi pada tanggal tersebut. Sisa kuota: ${Math.max(0, ticket.kuotaHarian - terpesan)} tiket.`
      });
    }

    const dateCompact = tanggalKunjungan.replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    const kodeTiket = `WC-${dateCompact}-${rand}`;
    const totalBayar = ticket.harga * qty;

    let snapToken = '';
    let snapRedirectUrl = '';

    if (isMidtransReady()) {
      const snapRes = await fetch('https://app.sandbox.midtrans.com/snap/v1/transactions', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': getMidtransAuthHeader()
        },
        body: JSON.stringify({
          transaction_details: {
            order_id: kodeTiket,
            gross_amount: totalBayar
          },
          item_details: [{
            id: String(ticket._id),
            price: ticket.harga,
            quantity: qty,
            name: `${ticket.namaTiket} (${tanggalKunjungan})`.slice(0, 50)
          }],
          customer_details: {
            first_name: namaPemesan,
            email: req.user.email,
            phone: noWhatsapp
          }
        })
      });

      const snapData = await snapRes.json();
      if (snapRes.ok && snapData.token) {
        snapToken = snapData.token;
        snapRedirectUrl = snapData.redirect_url || '';
      } else {
        console.error('Midtrans Snap Error:', snapData);
      }
    }

    const order = await Order.create({
      userId: req.user._id,
      ticketId: ticket._id,
      kodeTiket,
      namaTiketSnapshot: ticket.namaTiket,
      hargaSatuan: ticket.harga,
      jumlah: qty,
      totalBayar,
      tanggalKunjungan,
      namaPemesan,
      noWhatsapp,
      metodePembayaran: isMidtransReady() ? 'Midtrans Snap' : 'Simulasi Payment Gateway',
      statusPembayaran: 'Menunggu',
      snapToken,
      snapRedirectUrl
    });

    res.status(201).json({
      message: 'Pesanan dibuat, silakan selesaikan pembayaran.',
      order,
      snapToken,
      isMidtransConfigured: isMidtransReady()
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Konfirmasi / Sinkronisasi Status Pembayaran setelah Popup Midtrans Selesai
exports.confirmPayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });

    if (String(order.userId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Tidak diizinkan mengakses pesanan ini.' });
    }

    if (order.statusPembayaran === 'Lunas') {
      return res.json({ message: 'Pembayaran sudah lunas.', order });
    }

    // Jika Midtrans aktif, cek status ke API Midtrans Sandbox
    if (isMidtransReady() && order.snapToken) {
      try {
        const statusRes = await fetch(`https://api.sandbox.midtrans.com/v2/${encodeURIComponent(order.kodeTiket)}/status`, {
          headers: {
            'Accept': 'application/json',
            'Authorization': getMidtransAuthHeader()
          }
        });
        const statusData = await statusRes.json();
        const txStatus = statusData.transaction_status;

        if (['settlement', 'capture'].includes(txStatus)) {
          order.statusPembayaran = 'Lunas';
          if (statusData.payment_type) {
            order.metodePembayaran = `Midtrans (${statusData.payment_type.toUpperCase()})`;
          }
          await order.save();
          return res.json({ message: 'Pembayaran Midtrans berhasil dikonfirmasi! E-Tiket aktif.', order });
        }

        if (['cancel', 'deny', 'expire'].includes(txStatus)) {
          order.statusPembayaran = 'Dibatalkan';
          await order.save();
          return res.status(400).json({ message: 'Transaksi dibatalkan atau kedaluwarsa di Midtrans.', order });
        }

        return res.status(202).json({
          message: 'Pembayaran masih berstatus Menunggu di Midtrans. Selesaikan pembayaran pada simulator.',
          order
        });
      } catch (e) {
        console.error('Cek status Midtrans gagal:', e.message);
      }
    }

    // Mode Simulasi jika Midtrans belum dikonfigurasi
    order.statusPembayaran = 'Lunas';
    await order.save();
    res.json({ message: 'Pembayaran berhasil dikonfirmasi! E-Tiket QR aktif.', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Webhook Notifikasi Otomatis dari Server Midtrans
exports.midtransNotification = async (req, res) => {
  try {
    const { order_id, transaction_status, payment_type } = req.body;
    const order = await Order.findOne({ kodeTiket: order_id });
    if (!order) return res.status(404).json({ message: 'Order tidak ditemukan.' });

    if (['settlement', 'capture'].includes(transaction_status)) {
      order.statusPembayaran = 'Lunas';
      if (payment_type) order.metodePembayaran = `Midtrans (${payment_type.toUpperCase()})`;
    } else if (['cancel', 'deny', 'expire'].includes(transaction_status)) {
      if (order.statusPembayaran === 'Menunggu') order.statusPembayaran = 'Dibatalkan';
    }
    await order.save();
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Daftar Tiket Milik Pengunjung
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Batalkan Pesanan / Ajukan Refund (Jika Tiket Belum Dipakai)
exports.cancelOrRefundOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });

    if (String(order.userId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Tidak diizinkan membatalkan pesanan ini.' });
    }

    if (order.sudahDigunakan) {
      return res.status(400).json({ message: 'Tiket sudah digunakan masuk gerbang, tidak dapat di-refund.' });
    }

    if (['Dibatalkan', 'Refund'].includes(order.statusPembayaran)) {
      return res.status(400).json({ message: 'Pesanan ini sudah dibatalkan sebelumnya.' });
    }

    if (order.statusPembayaran === 'Menunggu') {
      order.statusPembayaran = 'Dibatalkan';
      await order.save();
      return res.json({
        message: 'Pesanan berhasil dibatalkan dan kuota tanggal kunjungan telah dikembalikan.',
        order
      });
    }

    order.statusPembayaran = 'Refund';
    await order.save();
    res.json({
      message: 'Tiket Lunas berhasil dibatalkan (Status: Refund). Dana akan dikembalikan ke metode pembayaran awal dan kuota telah dilepas.',
      order
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Admin: Semua Pesanan & Statistik Keuangan
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    const lunas = orders.filter(o => o.statusPembayaran === 'Lunas');
    const stats = {
      tiketTerjual: lunas.reduce((s, o) => s + o.jumlah, 0),
      pendapatan: lunas.reduce((s, o) => s + o.totalBayar, 0),
      sudahMasuk: lunas.filter(o => o.sudahDigunakan).reduce((s, o) => s + o.jumlah, 0),
      pesananMenunggu: orders.filter(o => o.statusPembayaran === 'Menunggu').length,
      totalRefund: orders.filter(o => o.statusPembayaran === 'Refund').length
    };
    res.json({ stats, orders });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Admin: Ubah Status Pembayaran Manual
exports.updateOrderStatus = async (req, res) => {
  try {
    const { statusPembayaran } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
    order.statusPembayaran = statusPembayaran;
    await order.save();
    res.json({ message: 'Status pembayaran diperbarui.', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Petugas Gerbang: Validasi QR / Kode Tiket
exports.validateTicket = async (req, res) => {
  try {
    let rawInput = (req.body.kodeTiket || '').trim();
    const match = rawInput.match(/WC-\d{8}-\d+/i);
    const kode = match ? match[0].toUpperCase() : rawInput.toUpperCase();

    if (!kode) {
      return res.status(400).json({ valid: false, message: 'Kode tiket wajib diisi.' });
    }

    const order = await Order.findOne({ kodeTiket: kode });
    if (!order) {
      return res.status(404).json({ valid: false, message: `Kode tiket ${kode} tidak terdaftar di sistem.` });
    }

    if (order.statusPembayaran !== 'Lunas') {
      return res.status(400).json({
        valid: false,
        message: `Tiket ditolak! Status pembayaran masih "${order.statusPembayaran}".`
      });
    }

    if (order.sudahDigunakan) {
      return res.status(400).json({
        valid: false,
        message: `Tiket SUDAH DIGUNAKAN pada ${new Date(order.waktuValidasi).toLocaleString('id-ID')} (Petugas: ${order.divalidasiOleh || 'Gerbang'}).`
      });
    }

    order.sudahDigunakan = true;
    order.waktuValidasi = new Date();
    order.divalidasiOleh = req.user.nama;
    await order.save();

    res.json({
      valid: true,
      message: 'VALIDASI BERHASIL! Pengunjung dipersilakan masuk.',
      order
    });
  } catch (err) {
    res.status(500).json({ valid: false, message: err.message });
  }
};

// Petugas Gerbang: Riwayat Tiket Tervalidasi
exports.getValidatedHistory = async (req, res) => {
  try {
    const list = await Order.find({ sudahDigunakan: true }).sort({ waktuValidasi: -1 }).limit(50);
    res.json(list);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
