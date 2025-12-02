const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const prisma = require('./config/db');
const routes = require('./routes');

const app = express();

// Allowed origins for CORS
const allowedOrigins = [
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  process.env.FRONTEND_URL,
].filter(Boolean);

// Middleware
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically with CORS headers
app.use('/uploads', (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Range');
  res.header('Access-Control-Expose-Headers', 'Content-Length, Content-Range');
  next();
}, express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api', routes);

// Health check route
app.get('/health', async (req, res) => {
  try {
    // Test database connection
    await prisma.$connect();
    res.status(200).json({ 
      status: 'ok', 
      message: 'Blurb API is running',
      database: 'connected'
    });
  } catch (error) {
    console.error('Health check DB error:', error);
    res.status(500).json({ 
      status: 'error', 
      message: 'Database connection failed',
      database: 'disconnected'
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = process.env.PORT||8080;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;