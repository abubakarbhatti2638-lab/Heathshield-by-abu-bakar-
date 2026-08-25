const analyticsService = require('../services/analyticsService');
const { asyncHandler } = require('../middleware/errorHandler');

const getAnalytics = asyncHandler(async (req, res) => {
  const { location, lat, lon } = req.query;
  const analyticsData = await analyticsService.getTrends(
    location || 'Current Location',
    lat !== undefined ? parseFloat(lat) : undefined,
    lon !== undefined ? parseFloat(lon) : undefined
  );

  res.status(200).json({ success: true, data: analyticsData });
});

module.exports = { getAnalytics };
