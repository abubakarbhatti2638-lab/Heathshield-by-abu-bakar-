jest.mock('axios');
const axios = require('axios');
const geocodingService = require('../services/geocodingService');

describe('GeocodingService', () => {
  afterEach(() => jest.clearAllMocks());

  it('throws a 500 ApiError when OPENWEATHER_API_KEY is missing', async () => {
    delete process.env.OPENWEATHER_API_KEY;
    await expect(geocodingService.searchLocation('Karachi')).rejects.toMatchObject({ statusCode: 500 });
  });

  it('returns mapped location results on success', async () => {
    process.env.OPENWEATHER_API_KEY = 'fake-key';
    axios.get.mockResolvedValueOnce({
      data: [{ name: 'Karachi', country: 'PK', state: 'Sindh', lat: 24.86, lon: 67.0 }]
    });

    const results = await geocodingService.searchLocation('Karachi');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ name: 'Karachi', country: 'PK', admin1: 'Sindh' });
  });

  it('returns an empty array when no matches are found', async () => {
    process.env.OPENWEATHER_API_KEY = 'fake-key';
    axios.get.mockResolvedValueOnce({ data: [] });
    const results = await geocodingService.searchLocation('Nowhereville');
    expect(results).toEqual([]);
  });

  it('throws a 502 ApiError when the upstream call fails', async () => {
    process.env.OPENWEATHER_API_KEY = 'fake-key';
    axios.get.mockRejectedValueOnce(new Error('timeout'));
    await expect(geocodingService.searchLocation('Karachi')).rejects.toMatchObject({ statusCode: 502 });
  });
});
