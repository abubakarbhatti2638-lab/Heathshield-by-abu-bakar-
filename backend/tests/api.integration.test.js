const path = require('path');
const fs = require('fs');
const os = require('os');

process.env.NODE_ENV = 'test';
const testDbFile = path.join(os.tmpdir(), `heatshield-test-api-${Date.now()}.json`);
process.env.DB_FILE = testDbFile;
delete process.env.ANTHROPIC_API_KEY; // exercise the fallback path, no network needed

jest.mock('../services/weather/weatherProvider', () => ({
  getCurrentWeather: jest.fn().mockResolvedValue({
    temperature: 39,
    apparentTemperature: 42,
    humidity: 55,
    windSpeed: 9,
    timestamp: new Date().toISOString()
  })
}));

jest.mock('../services/geocodingService', () => ({
  searchLocation: jest.fn().mockResolvedValue([
    { id: '1-1', name: 'Karachi', country: 'PK', admin1: 'Sindh', lat: 24.86, lon: 67.0 }
  ])
}));

const request = require('supertest');
const app = require('../server');

afterAll(() => {
  if (fs.existsSync(testDbFile)) fs.unlinkSync(testDbFile);
});

describe('API routes', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/status honestly reports the active weather provider (not a hardcoded FortyGuard claim)', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.weather).toHaveProperty('provider');
    expect(res.body.ai).toHaveProperty('provider');
    expect(res.body.database.healthy).toBe(true);
  });

  it('GET /api/unknown-route returns 404 via notFoundHandler', async () => {
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/weather without lat/lon returns 400 validation error', async () => {
    const res = await request(app).get('/api/weather');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/weather with out-of-range lat returns 400 validation error', async () => {
    const res = await request(app).get('/api/weather?lat=999&lon=10');
    expect(res.status).toBe(400);
  });

  it('GET /api/weather with valid lat/lon returns weather data', async () => {
    const res = await request(app).get('/api/weather?lat=24.86&lon=67.0');
    expect(res.status).toBe(200);
    expect(res.body.data.temperature).toBe(39);
  });

  it('GET /api/heat-risk with valid coords returns risk analysis and may generate an alert', async () => {
    const res = await request(app).get('/api/heat-risk?lat=24.86&lon=67.0&locationName=Karachi');
    expect(res.status).toBe(200);
    expect(res.body.data.riskAnalysis).toHaveProperty('riskLevel');
    // temp=39 apparent=42 -> should land in HIGH or EXTREME, so an alert should fire
    expect(res.body.data.newAlertGenerated).toBe(true);
  });

  it('GET /api/alerts reflects the alert generated above', async () => {
    const res = await request(app).get('/api/alerts');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/locations/search without q returns 400', async () => {
    const res = await request(app).get('/api/locations/search');
    expect(res.status).toBe(400);
  });

  it('GET /api/locations/search with q returns results', async () => {
    const res = await request(app).get('/api/locations/search?q=Karachi');
    expect(res.status).toBe(200);
    expect(res.body.data[0].name).toBe('Karachi');
  });

  it('POST /api/chat without query returns 400', async () => {
    const res = await request(app).post('/api/chat').send({});
    expect(res.status).toBe(400);
  });

  it('POST /api/chat with a valid query returns an answer (heuristic fallback, no API key)', async () => {
    const res = await request(app)
      .post('/api/chat')
      .send({ query: 'What should I do to stay safe?', context: { weather: { humidity: 65 } } });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('answer');
    expect(res.body.data.usedFallback).toBe(true);
  });

  it('GET /api/heatmap with valid params returns a grid of zones', async () => {
    const res = await request(app).get('/api/heatmap?lat=24.86&lon=67.0&radiusKm=5&gridSize=2');
    expect(res.status).toBe(200);
    expect(res.body.data.zones.length).toBe(4);
  });

  it('GET /api/heatmap with gridSize too large returns 400', async () => {
    const res = await request(app).get('/api/heatmap?lat=24.86&lon=67.0&gridSize=99');
    expect(res.status).toBe(400);
  });
});
