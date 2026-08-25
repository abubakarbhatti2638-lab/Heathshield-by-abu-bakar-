const weatherProvider = require('../services/weather/weatherProvider');
const heatRiskService = require('../services/heatRiskService');
const alertService = require('../services/alertService');
const db = require('../db/database');
const { randomUUID: uuidv4 } = require('crypto');
const { asyncHandler } = require('../middleware/errorHandler');

const getHeatRisk = asyncHandler(async (req, res) => {
  const { lat, lon, locationName } = req.query;

  // Fetch current weather data to base the risk upon
  const weatherData = await weatherProvider.getCurrentWeather(lat, lon);

  // Calculate heat risk
  const riskAnalysis = heatRiskService.calculateRisk(
    weatherData.temperature,
    weatherData.apparentTemperature,
    weatherData.humidity,
    weatherData.windSpeed
  );

  // Real alert generation: creates a persisted alert if risk is HIGH/EXTREME
  // and no duplicate alert for this location was created recently.
  const newAlert = alertService.recordRiskCheck({
    locationName,
    lat,
    lon,
    weatherData,
    riskAnalysis
  });

  // Best-effort search/lookup history for analytics use later
  try {
    db.get('searchHistory')
      .push({
        id: uuidv4(),
        lat,
        lon,
        locationName: locationName || null,
        riskLevel: riskAnalysis.riskLevel,
        score: riskAnalysis.score,
        timestamp: new Date().toISOString()
      })
      .write();
  } catch (err) {
    console.error('[heatRiskController] Failed to persist search history:', err.message);
  }

  res.json({
    success: true,
    data: {
      location: { lat, lon, name: locationName || null },
      weather: {
        temperature: weatherData.temperature,
        apparentTemperature: weatherData.apparentTemperature,
        humidity: weatherData.humidity,
        windSpeed: weatherData.windSpeed,
        timestamp: weatherData.timestamp
      },
      riskAnalysis,
      newAlertGenerated: !!newAlert
    }
  });
});

module.exports = { getHeatRisk };
