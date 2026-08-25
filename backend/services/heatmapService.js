/**
 * Heatmap Service
 * Replaces the old frontend Math.random() heatmap points with a grid of
 * REAL weather lookups around a center coordinate, each scored through the
 * same heatRiskService used everywhere else in the app.
 *
 * Cost control: a gridSize x gridSize grid means gridSize^2 upstream API
 * calls, so gridSize is capped (see middleware/validators.js) and results
 * are cached for CACHE_TTL_MS so panning/zooming the map repeatedly
 * doesn't re-hit the weather API every time.
 *
 * FortyGuard note: FortyGuard's product is specifically built for granular
 * urban heat-island grid data (this is exactly what it's for), so once
 * FORTYGUARD_API_KEY + implementation are available, this service is the
 * right place to swap the per-point weatherProvider.getCurrentWeather call
 * for a single FortyGuard grid request instead of N individual calls.
 */

const weatherProvider = require('./weather/weatherProvider');
const heatRiskService = require('./heatRiskService');
const db = require('../db/database');

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

class HeatmapService {
  cacheKey(lat, lon, radiusKm, gridSize) {
    // Round to reduce cache fragmentation from tiny coordinate differences
    return `${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}:${radiusKm}:${gridSize}`;
  }

  buildGridPoints(centerLat, centerLon, radiusKm, gridSize) {
    const points = [];
    // Rough conversion: 1 degree latitude ~ 111km
    const latSpan = radiusKm / 111;
    // Longitude degrees per km shrinks with latitude
    const lonSpan = radiusKm / (111 * Math.cos((centerLat * Math.PI) / 180) || 1);

    const step = gridSize > 1 ? 2 / (gridSize - 1) : 0;

    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const fracLat = gridSize > 1 ? -1 + i * step : 0;
        const fracLon = gridSize > 1 ? -1 + j * step : 0;
        points.push({
          lat: parseFloat((centerLat + fracLat * latSpan).toFixed(5)),
          lon: parseFloat((centerLon + fracLon * lonSpan).toFixed(5))
        });
      }
    }
    return points;
  }

  async getHeatmap(centerLat, centerLon, radiusKm = 10, gridSize = 4) {
    const key = this.cacheKey(centerLat, centerLon, radiusKm, gridSize);
    const cache = db.get('heatmapCache');
    const cached = cache.find({ key }).value();

    if (cached && (Date.now() - new Date(cached.cachedAt).getTime()) < CACHE_TTL_MS) {
      return { ...cached.data, cached: true };
    }

    const points = this.buildGridPoints(centerLat, centerLon, radiusKm, gridSize);

    // Fetch all grid points in parallel; tolerate individual failures so one
    // bad point doesn't take down the whole heatmap.
    const results = await Promise.allSettled(
      points.map(p => weatherProvider.getCurrentWeather(p.lat, p.lon))
    );

    const zones = results
      .map((result, idx) => {
        if (result.status !== 'fulfilled') return null;
        const weather = result.value;
        const risk = heatRiskService.calculateRisk(
          weather.temperature,
          weather.apparentTemperature,
          weather.humidity,
          weather.windSpeed
        );
        return {
          lat: points[idx].lat,
          lon: points[idx].lon,
          temperature: weather.temperature,
          apparentTemperature: weather.apparentTemperature,
          riskScore: risk.score,
          riskLevel: risk.riskLevel
        };
      })
      .filter(Boolean);

    const failedCount = results.length - zones.length;

    const data = {
      center: { lat: centerLat, lon: centerLon },
      radiusKm,
      gridSize,
      zones,
      pointsRequested: points.length,
      pointsFailed: failedCount,
      generatedAt: new Date().toISOString(),
      isDemoData: false
    };

    // Upsert cache entry
    if (cached) {
      cache.find({ key }).assign({ data, cachedAt: new Date().toISOString() }).write();
    } else {
      cache.push({ key, data, cachedAt: new Date().toISOString() }).write();
    }

    return { ...data, cached: false };
  }
}

module.exports = new HeatmapService();
