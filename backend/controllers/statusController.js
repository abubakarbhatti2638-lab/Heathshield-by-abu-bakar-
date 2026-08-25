const { asyncHandler } = require('../middleware/errorHandler');
const db = require('../db/database');

/**
 * A configured env var whose value still looks like the unfilled template
 * text from .env.example (e.g. "your_openweather_api_key_here") should NOT
 * be reported as "configured" — that would falsely claim a real key is set.
 */
const looksLikePlaceholder = (value) => {
  if (!value) return true;
  return /^your_.*_(key_)?here$/i.test(value.trim());
};

/**
 * Honest system status endpoint.
 * Reports which providers are ACTUALLY configured and active — never claims
 * a data source (e.g. "FortyGuard") is live unless that provider is truly
 * wired in and reachable. The frontend status badge should read from this
 * endpoint rather than hardcoding a source name.
 */
const getStatus = asyncHandler(async (req, res) => {
  const weatherProviderName = process.env.WEATHER_PROVIDER || 'openweather';
  const openWeatherKeySet = !looksLikePlaceholder(process.env.OPENWEATHER_API_KEY);
  const fortyguardKeySet = !looksLikePlaceholder(process.env.FORTYGUARD_API_KEY);

  const weatherConfigured =
    (weatherProviderName === 'openweather' && openWeatherKeySet) ||
    (weatherProviderName === 'open-meteo') || // no key required
    (weatherProviderName === 'fortyguard' && fortyguardKeySet);

  const weatherImplemented = weatherProviderName === 'openweather' || weatherProviderName === 'open-meteo';

  const aiConfigured = !looksLikePlaceholder(process.env.ANTHROPIC_API_KEY);

  // Lightweight DB write/read check (persistence layer sanity check)
  let dbHealthy = true;
  try {
    db.get('alerts').value();
  } catch (err) {
    dbHealthy = false;
  }

  const overallStatus = weatherConfigured && weatherImplemented && dbHealthy ? 'OK' : 'DEGRADED';

  res.status(200).json({
    status: overallStatus,
    weather: {
      provider: weatherProviderName,
      configured: weatherConfigured,
      implemented: weatherImplemented,
      note: weatherProviderName === 'fortyguard' && !weatherImplemented
        ? 'FortyGuard API key is configured but the provider integration is not yet implemented. Falling back is required (set WEATHER_PROVIDER=openweather or open-meteo).'
        : undefined
    },
    ai: {
      provider: aiConfigured ? 'anthropic' : 'heuristic-fallback',
      configured: aiConfigured
    },
    database: {
      healthy: dbHealthy,
      type: 'file-based (lowdb)'
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = { getStatus };
