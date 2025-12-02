const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const videoRoutes = require('./video.routes');
const captionDirectRoutes = require('./captionDirect.routes');

// Mount routes
router.use('/auth', authRoutes);
router.use('/videos', videoRoutes);
router.use('/captions', captionDirectRoutes);
module.exports = router;