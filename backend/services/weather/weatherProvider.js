const openMeteoProvider = require('./openMeteoProvider');
const openWeatherProvider = require('./openWeatherProvider');
const { ApiError } = require('../../middleware/errorHandler');

class WeatherProvider {
  constructor() {
    this.provider = process.env.WEATHER_PROVIDER || 'openweather';
  }

  async getCurrentWeather(lat, lon) {
    if (this.provider === 'openweather') {
      return await openWeatherProvider.getCurrentWeather(lat, lon);
    } else if (this.provider === 'open-meteo') {
      return await openMeteoProvider.getCurrentWeather(lat, lon);
    } else if (this.provider === 'fortyguard') {
      // A FortyGuard API key IS configured (FORTYGUARD_API_KEY in .env), but the
      // provider itself is still not implemented — FortyGuard's public API docs
      // (docs-api.fortyguard.com) are a JS-rendered SPA that couldn't be read to
      // confirm exact endpoints/response shapes, and the one confirmed example
      // (POST /v1/heatmap) is an async, polygon-based, job-queue API (submit ->
      // activity_id -> poll for result) rather than a simple "give me lat/lon,
      // get back current temperature" call like OpenWeather/Open-Meteo use.
      // Implementing this without verified docs risked wasting paid API credits
      // on malformed requests, so it was deliberately deferred.
      //
      // To finish this: get the real endpoint/response docs (e.g. from the
      // FortyGuard dashboard while logged into the account that owns the key,
      // or a Postman collection), then build services/weather/fortyguardProvider.js
      // following the same interface as openWeatherProvider.js / openMeteoProvider.js
      // (a getCurrentWeather(lat, lon) method returning
      // { temperature, apparentTemperature, humidity, windSpeed, timestamp }),
      // and wire it in below.
      throw new ApiError(501, 'FortyGuard integration not yet implemented (API key is configured, but the provider code has not been written — see comment above). Set WEATHER_PROVIDER=openweather or open-meteo instead.');
    }
    throw new ApiError(500, `Unsupported weather provider configured: ${this.provider}`);
  }
}

module.exports = new WeatherProvider();
