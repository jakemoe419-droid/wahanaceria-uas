require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');

const app = express();
connectDB();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/tickets', require('./routes/ticketRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));

app.get('/api/weather', async (req, res) => {
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=-7.8685&longitude=111.4620&current_weather=true&timezone=Asia%2FJakarta';
    const response = await fetch(url);
    const data = await response.json();

    const code = data.current_weather?.weathercode ?? 0;
    let kondisi = 'Cerah';
    if (code >= 1 && code <= 3) kondisi = 'Cerah Berawan';
    else if (code >= 45 && code <= 48) kondisi = 'Berkabut';
    else if (code >= 51 && code <= 67) kondisi = 'Hujan Ringan - Sedang';
    else if (code >= 80 && code <= 99) kondisi = 'Hujan Lebat / Badai Petir';

    res.json({
      lokasi: 'Area Taman WahanaCeria',
      suhu: data.current_weather?.temperature ?? 29,
      kecepatanAngin: data.current_weather?.windspeed ?? 5,
      kondisi,
      sumber: 'Open-Meteo External API'
    });
  } catch (err) {
    res.json({
      lokasi: 'Area Taman WahanaCeria',
      suhu: 29,
      kecepatanAngin: 5,
      kondisi: 'Cerah Berawan (Offline Fallback)',
      sumber: 'Fallback'
    });
  }
});

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
