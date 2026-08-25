/**
 * Fails fast with a clear message if required env vars are missing,
 * instead of letting the server start and then throwing confusing
 * errors on the first request.
 */

function validateEnv() {
  const looksLikePlaceholder = (value) => {
    if (!value) return true;
    return /^your_.*_(key_)?here$/i.test(value.trim());
  };

  const provider = process.env.WEATHER_PROVIDER || 'openweather';
  const errors = [];

  if (provider === 'openweather' && looksLikePlaceholder(process.env.OPENWEATHER_API_KEY)) {
    errors.push('OPENWEATHER_API_KEY is required when WEATHER_PROVIDER=openweather (currently unset or still the placeholder value)');
  }

  if (provider === 'fortyguard' && looksLikePlaceholder(process.env.FORTYGUARD_API_KEY)) {
    errors.push('FORTYGUARD_API_KEY is required when WEATHER_PROVIDER=fortyguard (currently unset or still the placeholder value)');
  }

  // Location search always uses OpenWeather's geocoding API regardless of
  // the chosen weather provider, so the key is required either way.
  if (provider !== 'openweather' && looksLikePlaceholder(process.env.OPENWEATHER_API_KEY)) {
    errors.push('OPENWEATHER_API_KEY is required for the location search feature (uses OpenWeather Geocoding API) even if WEATHER_PROVIDER is not openweather');
  }

  if (looksLikePlaceholder(process.env.ANTHROPIC_API_KEY)) {
    // Not fatal — aiService falls back to a heuristic responder — but worth a loud warning.
    console.warn('[config] ANTHROPIC_API_KEY not set (or still a placeholder) — AI Assistant will use the heuristic fallback responder instead of a real LLM.');
  }

  if (errors.length > 0) {
    console.error('\n[Startup Error] Missing required environment variables:\n');
    errors.forEach(e => console.error(`  - ${e}`));
    console.error('\nCopy .env.example to .env and fill in the required values.\n');
    process.exit(1);
  }
}

module.exports = validateEnv;
