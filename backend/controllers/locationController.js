const geocodingService = require('../services/geocodingService');
const { asyncHandler } = require('../middleware/errorHandler');

const searchLocations = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const locations = await geocodingService.searchLocation(q);
  res.json({ success: true, data: locations });
});

module.exports = { searchLocations };
