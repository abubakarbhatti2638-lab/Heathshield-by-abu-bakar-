const path = require('path');
const fs = require('fs');
const os = require('os');

const testDbFile = path.join(os.tmpdir(), `heatshield-test-heatmap-${Date.now()}.json`);
process.env.DB_FILE = testDbFile;

jest.mock('../services/weather/weatherProvider', () => ({
  getCurrentWeather: jest.fn()
}));

const weatherProvider = require('../services/weather/weatherProvider');
const heatmapService = require('../services/heatmapService');

afterAll(() => {
  if (fs.existsSync(testDbFile)) fs.unlinkSync(testDbFile);
});

describe('HeatmapService', () => {
  afterEach(() => jest.clearAllMocks());

  it('builds a grid and scores each point through heatRiskService', async () => {
    weatherProvider.getCurrentWeather.mockResolvedValue({
      temperature: 40,
      apparentTemperature: 43,
      humidity: 40,
      windSpeed: 10
    });

    const result = await heatmapService.getHeatmap(24.86, 67.0, 10, 2);

    expect(result.zones).toHaveLength(4); // 2x2 grid
    expect(result.zones[0]).toHaveProperty('riskLevel');
    expect(result.zones[0]).toHaveProperty('riskScore');
    expect(result.cached).toBe(false);
    expect(result.isDemoData).toBe(false);
  });

  it('returns cached results on a second call within the TTL window', async () => {
    weatherProvider.getCurrentWeather.mockResolvedValue({
      temperature: 30,
      apparentTemperature: 31,
      humidity: 50,
      windSpeed: 8
    });

    await heatmapService.getHeatmap(10, 10, 5, 2);
    weatherProvider.getCurrentWeather.mockClear();

    const second = await heatmapService.getHeatmap(10, 10, 5, 2);
    expect(second.cached).toBe(true);
    expect(weatherProvider.getCurrentWeather).not.toHaveBeenCalled();
  });

  it('tolerates individual point failures without failing the whole heatmap', async () => {
    let callCount = 0;
    weatherProvider.getCurrentWeather.mockImplementation(() => {
      callCount += 1;
      // Fail every other call so some points succeed and some fail
      if (callCount % 2 === 0) {
        return Promise.reject(new Error('upstream failure'));
      }
      return Promise.resolve({ temperature: 35, apparentTemperature: 37, humidity: 45, windSpeed: 6 });
    });

    const result = await heatmapService.getHeatmap(50, 50, 5, 2);
    expect(result.pointsRequested).toBe(4);
    expect(result.pointsFailed).toBe(2);
    expect(result.zones.length).toBe(2);
  });
});
