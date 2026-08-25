const path = require('path');
const fs = require('fs');
const os = require('os');

// Point the DB at an isolated temp file BEFORE requiring anything that loads it
const testDbFile = path.join(os.tmpdir(), `heatshield-test-alerts-${Date.now()}.json`);
process.env.DB_FILE = testDbFile;

const alertService = require('../services/alertService');

afterAll(() => {
  if (fs.existsSync(testDbFile)) fs.unlinkSync(testDbFile);
});

describe('AlertService', () => {
  it('does NOT create an alert for LOW/MODERATE risk', () => {
    const result = alertService.recordRiskCheck({
      locationName: 'Testville',
      lat: 10,
      lon: 10,
      weatherData: { temperature: 22, apparentTemperature: 22 },
      riskAnalysis: { riskLevel: 'LOW', score: 15, explanation: 'fine', recommendations: ['relax'] }
    });
    expect(result).toBeNull();
  });

  it('creates a CRITICAL alert for EXTREME risk', () => {
    const result = alertService.recordRiskCheck({
      locationName: 'Furnace City',
      lat: 20,
      lon: 20,
      weatherData: { temperature: 48, apparentTemperature: 52 },
      riskAnalysis: { riskLevel: 'EXTREME', score: 96, explanation: 'dangerous', recommendations: ['stay inside'] }
    });
    expect(result).not.toBeNull();
    expect(result.severity).toBe('CRITICAL');
    expect(result.riskLevel).toBe('EXTREME');
  });

  it('creates a WARNING alert for HIGH risk', () => {
    const result = alertService.recordRiskCheck({
      locationName: 'Hot Town',
      lat: 30,
      lon: 30,
      weatherData: { temperature: 40, apparentTemperature: 41 },
      riskAnalysis: { riskLevel: 'HIGH', score: 80, explanation: 'hot', recommendations: ['hydrate'] }
    });
    expect(result).not.toBeNull();
    expect(result.severity).toBe('WARNING');
  });

  it('does NOT create a duplicate alert for the same location within the cooldown window', () => {
    const payload = {
      locationName: 'Repeat City',
      lat: 40,
      lon: 40,
      weatherData: { temperature: 45, apparentTemperature: 47 },
      riskAnalysis: { riskLevel: 'EXTREME', score: 92, explanation: 'dangerous', recommendations: ['stay inside'] }
    };

    const first = alertService.recordRiskCheck(payload);
    const second = alertService.recordRiskCheck(payload);

    expect(first).not.toBeNull();
    expect(second).toBeNull(); // deduped
  });

  it('getAlerts returns alerts sorted by most recent first', () => {
    const alerts = alertService.getAlerts();
    expect(Array.isArray(alerts)).toBe(true);
    for (let i = 1; i < alerts.length; i++) {
      const prevTime = new Date(alerts[i - 1].time).getTime();
      const currTime = new Date(alerts[i].time).getTime();
      expect(prevTime).toBeGreaterThanOrEqual(currTime);
    }
  });
});
