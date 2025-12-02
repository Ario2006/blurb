const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const videoRoutes = require('./video.routes');

// Mount routes
router.use('/auth', authRoutes);
router.use('/videos', videoRoutes);
module.exports = router;