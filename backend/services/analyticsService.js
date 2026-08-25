/**
 * Analytics Service
 * Pulls REAL hourly forecast/history data from Open-Meteo (free, no API key
 * needed) for the requested location, and scores each hour through the same
 * heatRiskService used everywhere else — replacing the old fully-synthetic
 * random-noise generator.
 *
 * Comparison cities also use real live data (fetched in parallel) instead
 * of hardcoded numbers.
 *
 * Falls back to a clearly-labeled synthetic demo curve only if the live
 * fetch fails (network issue, invalid coords, etc), so the Analytics page
 * never hard-errors.
 */

const axios = require('axios');
const heatRiskService = require('./heatRiskService');

const REFERENCE_CITIES = [
  { city: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { city: 'London', lat: 51.5072, lon: -0.1276 },
  { city: 'Phoenix', lat: 33.4484, lon: -112.0740 },
  { city: 'Singapore', lat: 1.3521, lon: 103.8198 }
];

class AnalyticsService {
  async fetchHourly(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m&past_hours=24&forecast_hours=1&timezone=auto`;
    const response = await axios.get(url, { timeout: 8000 });
    return response.data.hourly;
  }

  scoreHourly(hourly) {
    const points = [];
    const len = hourly.time.length;
    for (let i = 0; i < len; i++) {
      const temp = hourly.temperature_2m[i];
      const apparent = hourly.apparent_temperature[i];
      const humidity = hourly.relative_humidity_2m[i];
      const wind = hourly.wind_speed_10m[i];
      const risk = heatRiskService.calculateRisk(temp, apparent, humidity, wind);
      const time = new Date(hourly.time[i]);
      points.push({
        timestamp: time.toISOString(),
        timeLabel: `${time.getHours().toString().padStart(2, '0')}:00`,
        temperature: temp,
        apparentTemperature: apparent,
        humidity,
        riskScore: risk.score
      });
    }
    return points;
  }

  async getCityComparisonPoint(cityDef) {
    try {
      const hourly = await this.fetchHourly(cityDef.lat, cityDef.lon);
      const scored = this.scoreHourly(hourly);
      const temps = scored.map(p => p.temperature);
      const risks = scored.map(p => p.riskScore);
      return {
        city: cityDef.city,
        avgTemp: parseFloat((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)),
        peakTemp: parseFloat(Math.max(...temps).toFixed(1)),
        avgRisk: Math.round(risks.reduce((a, b) => a + b, 0) / risks.length)
      };
    } catch (error) {
      console.error(`[analyticsService] Failed to fetch comparison data for ${cityDef.city}:`, error.message);
      return null;
    }
  }

  async getTrends(locationName = 'Current Location', lat, lon) {
    if (lat === undefined || lon === undefined) {
      // No coordinates given — can't fetch real data for "current" location.
      return this.getDemoFallback(locationName, 'No coordinates provided');
    }

    try {
      const hourly = await this.fetchHourly(lat, lon);
      const trends24h = this.scoreHourly(hourly);

      const temps = trends24h.map(p => p.temperature);
      const risks = trends24h.map(p => p.riskScore);
      const currentCityComparison = {
        city: locationName,
        avgTemp: parseFloat((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)),
        peakTemp: parseFloat(Math.max(...temps).toFixed(1)),
        avgRisk: Math.round(risks.reduce((a, b) => a + b, 0) / risks.length)
      };

      const otherCities = await Promise.all(REFERENCE_CITIES.map(c => this.getCityComparisonPoint(c)));
      const comparison = [currentCityComparison, ...otherCities.filter(Boolean)];

      return {
        trends24h,
        comparison,
        isDemoData: false
      };
    } catch (error) {
      console.error('[analyticsService] Live data fetch failed, using demo fallback:', error.message);
      return this.getDemoFallback(locationName, error.message);
    }
  }

  /**
   * Clearly-labeled synthetic fallback — only used if the live API call fails,
   * never silently mixed with real data.
   */
  getDemoFallback(locationName, reason) {
    const hourlyData = [];
    const now = new Date();

    for (let i = 24; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 3600000);
      const hour = time.getHours();

      let baseTemp = 25;
      if (hour >= 6 && hour <= 15) {
        baseTemp = 25 + (hour - 6) * 1.5;
      } else if (hour > 15 && hour <= 20) {
        baseTemp = 38.5 - (hour - 15) * 1.2;
      } else if (hour > 20 || hour < 6) {
        baseTemp = 25 - Math.abs(3 - hour) * 0.2;
      }

      const temp = parseFloat((baseTemp + (Math.random() * 1.5 - 0.75)).toFixed(1));
      const humidity = Math.floor(80 - (temp - 20) * 1.5 + (Math.random() * 5 - 2.5));
      const apparentTemp = parseFloat((temp + (humidity > 50 ? (humidity - 50) * 0.2 : 0)).toFixed(1));

      let riskScore = (apparentTemp / 45) * 100;
      riskScore = Math.min(100, Math.max(0, riskScore + (Math.random() * 5 - 2.5)));

      hourlyData.push({
        timestamp: time.toISOString(),
        timeLabel: `${hour.toString().padStart(2, '0')}:00`,
        temperature: temp,
        apparentTemperature: apparentTemp,
        humidity: Math.max(10, Math.min(100, humidity)),
        riskScore: Math.floor(riskScore)
      });
    }

    const comparisonData = [
      { city: locationName, avgTemp: 32.4, peakTemp: 38.5, avgRisk: 65 },
      { city: 'Dubai', avgTemp: 39.1, peakTemp: 46.2, avgRisk: 88 },
      { city: 'London', avgTemp: 22.5, peakTemp: 28.0, avgRisk: 30 },
      { city: 'Phoenix', avgTemp: 36.8, peakTemp: 43.1, avgRisk: 75 },
      { city: 'Singapore', avgTemp: 31.0, peakTemp: 33.5, avgRisk: 60 }
    ];

    return {
      trends24h: hourlyData,
      comparison: comparisonData,
      isDemoData: true,
      demoReason: reason
    };
  }
}

module.exports = new AnalyticsService();
