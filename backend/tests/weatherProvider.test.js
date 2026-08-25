jest.mock('axios');
const axios = require('axios');
const weatherProvider = require('../services/weather/weatherProvider');

describe('WeatherProvider', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fetches from OpenWeather when WEATHER_PROVIDER=openweather and key is set', async () => {
    weatherProvider.provider = 'openweather';
    process.env.OPENWEATHER_API_KEY = 'fake-key';

    axios.get.mockResolvedValueOnce({
      data: {
        main: { temp: 35, feels_like: 38, humidity: 45 },
        wind: { speed: 5 }, // m/s
        dt: 1700000000
      }
    });

    const result = await weatherProvider.getCurrentWeather(24.8, 67.0);

    expect(result.temperature).toBe(35);
    expect(result.apparentTemperature).toBe(38);
    expect(result.humidity).toBe(45);
    expect(result.windSpeed).toBeCloseTo(18, 0); // 5 m/s * 3.6 ≈ 18 km/h
  });

  it('throws a 500 ApiError when OPENWEATHER_API_KEY is missing', async () => {
    weatherProvider.provider = 'openweather';
    delete process.env.OPENWEATHER_API_KEY;

    await expect(weatherProvider.getCurrentWeather(24.8, 67.0)).rejects.toMatchObject({ statusCode: 500 });
  });

  it('throws a 502 ApiError when the upstream OpenWeather call fails', async () => {
    weatherProvider.provider = 'openweather';
    process.env.OPENWEATHER_API_KEY = 'fake-key';
    axios.get.mockRejectedValueOnce(new Error('network down'));

    await expect(weatherProvider.getCurrentWeather(24.8, 67.0)).rejects.toMatchObject({ statusCode: 502 });
  });

  it('fetches from Open-Meteo when WEATHER_PROVIDER=open-meteo', async () => {
    weatherProvider.provider = 'open-meteo';

    axios.get.mockResolvedValueOnce({
      data: {
        current: {
          temperature_2m: 30,
          apparent_temperature: 33,
          relative_humidity_2m: 50,
          wind_speed_10m: 12,
          time: '2026-08-21T12:00'
        },
        hourly: { temperature_2m: Array(24).fill(30) },
        daily: { temperature_2m_max: [36], temperature_2m_min: [24] }
      }
    });

    const result = await weatherProvider.getCurrentWeather(24.8, 67.0);
    expect(result.temperature).toBe(30);
    expect(result.windSpeed).toBe(12);
  });

  it('throws a 501 ApiError for the fortyguard provider (not implemented)', async () => {
    weatherProvider.provider = 'fortyguard';
    await expect(weatherProvider.getCurrentWeather(24.8, 67.0)).rejects.toMatchObject({ statusCode: 501 });
  });

  it('throws a 500 ApiError for an unsupported provider value', async () => {
    weatherProvider.provider = 'not-a-real-provider';
    await expect(weatherProvider.getCurrentWeather(24.8, 67.0)).rejects.toMatchObject({ statusCode: 500 });
  });
});
