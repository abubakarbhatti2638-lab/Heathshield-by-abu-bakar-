const express = require('express');
const router = express.Router();

const weatherController = require('../controllers/weatherController');
const heatRiskController = require('../controllers/heatRiskController');
const locationController = require('../controllers/locationController');
const chatController = require('../controllers/chatController');
const alertController = require('../controllers/alertController');
const analyticsController = require('../controllers/analyticsController');
const heatmapController = require('../controllers/heatmapController');
const statusController = require('../controllers/statusController');

const { latLonValidation, locationSearchValidation, chatValidation, heatmapValidation } = require('../middleware/validators');
const { generalLimiter, weatherLimiter, chatLimiter } = require('../middleware/rateLimiters');

// Health Check
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'HeatShield AI API is running' });
});

// System Status — honest report of which providers are actually active
// (never claims a data source is live unless it's genuinely wired in)
router.get('/status', statusController.getStatus);

// Location Routes
router.get('/locations/search', weatherLimiter, locationSearchValidation, locationController.searchLocations);

// Weather Routes
router.get('/weather', weatherLimiter, latLonValidation, weatherController.getWeather);

// Heat Risk Routes
router.get('/heat-risk', weatherLimiter, latLonValidation, heatRiskController.getHeatRisk);

// Heatmap Routes (real grid data, replacing frontend Math.random())
router.get('/heatmap', weatherLimiter, heatmapValidation, heatmapController.getHeatmap);

// AI Chat Routes
router.post('/chat', chatLimiter, chatValidation, chatController.askAssistant);

// Alerts Routes
router.get('/alerts', generalLimiter, alertController.getAlerts);

// Analytics Routes
router.get('/analytics/trends', generalLimiter, analyticsController.getAnalytics);

module.exports = router;
