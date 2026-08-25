const weatherProvider = require('../services/weather/weatherProvider');
const { asyncHandler } = require('../middleware/errorHandler');

const getWeather = asyncHandler(async (req, res) => {
  const { lat, lon } = req.query;
  const weatherData = await weatherProvider.getCurrentWeather(lat, lon);
  res.json({ success: true, data: weatherData });
});

module.exports = { getWeather };
