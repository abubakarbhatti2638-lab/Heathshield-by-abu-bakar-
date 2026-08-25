const axios = require('axios');
const { ApiError } = require('../middleware/errorHandler');

class GeocodingService {
  async searchLocation(query) {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      throw new ApiError(500, 'Location search is not configured (missing OPENWEATHER_API_KEY on the server)');
    }

    try {
      const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${apiKey}`;
      const response = await axios.get(url, { timeout: 8000 });

      if (!response.data || response.data.length === 0) {
        return [];
      }

      return response.data.map(loc => ({
        id: `${loc.lat}-${loc.lon}`, // OpenWeather geo doesn't return a unique ID, generating one
        name: loc.name,
        country: loc.country,
        admin1: loc.state, // state/province
        lat: loc.lat,
        lon: loc.lon
      }));
    } catch (error) {
      if (error.isApiError) throw error;
      console.error('Error fetching geocoding data:', error.response?.data || error.message);
      throw new ApiError(502, 'Failed to search for location (upstream geocoding API error)');
    }
  }
}

module.exports = new GeocodingService();
