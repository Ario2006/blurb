const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const cors = require('cors');
const prisma = require('./config/db');
const routes = require('./routes');

const app = express();

const allowedOrigins = [
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'https://blurb-theta.vercel.app',
  'https://blurb-theta.vercel.app/login',
  'https://blurb-theta.vercel.app/signup',
  process.env.FRONTEND_URL,
].filter(Boolean);

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', routes);

app.get('/health', async (req, res) => {
  try {
    await prisma.$connect();
    res.status(200).json({ status: 'ok', message: 'Blurb API is running', database: 'connected' });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(500).json({ status: 'error', message: 'Database connection failed' });
  }
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

module.exports = app;