const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Atlas Terhubung: ${conn.connection.host}`);

    const User = require('../models/User');
    const Ticket = require('../models/Ticket');

    // Auto-seed Super Admin pertama jika belum ada akun admin sama sekali
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('admin123', salt);
      await User.create({
        nama: 'Super Admin WahanaCeria',
        email: 'admin@wahanaceria.com',
        password: hashedPassword,
        role: 'admin',
        isApproved: true
      });
      console.log('Super Admin awal dibuat: admin@wahanaceria.com / admin123');
    }

    // Auto-seed paket tiket awal jika koleksi tiket masih kosong
    const ticketCount = await Ticket.countDocuments();
    if (ticketCount === 0) {
      await Ticket.insertMany([
        {
          namaTiket: 'Tiket Reguler Weekday',
          deskripsi: 'Akses seluruh wahana keluarga & taman bermain (Senin - Jumat).',
          harga: 75000,
          kuotaHarian: 150
        },
        {
          namaTiket: 'Tiket Terusan Weekend',
          deskripsi: 'Akses sepuasnya semua wahana ekstrem, waterpark & pertunjukan akhir pekan.',
          harga: 120000,
          kuotaHarian: 200
        },
        {
          namaTiket: 'Tiket VIP Fast-Track',
          deskripsi: 'Bebas antre jalur prioritas di semua wahana + gratis loker & minuman.',
          harga: 200000,
          kuotaHarian: 50
        }
      ]);
    }
  } catch (error) {
    console.error(`Error Koneksi MongoDB: ${error.message}`);
    if (!process.env.VERCEL) process.exit(1);
  }
};

module.exports = connectDB;
