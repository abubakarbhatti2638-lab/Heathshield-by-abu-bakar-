/**
 * Alert Service
 * Real logic: when a heat-risk lookup comes back HIGH or EXTREME, an alert
 * record is created and persisted. Alerts are de-duplicated per-location
 * within a cooldown window so one location doesn't spam a new alert on
 * every single request.
 *
 * getAlerts() reads from the persisted store (empty on first run — this is
 * intentional, replacing the old hardcoded Dubai/Phoenix/Delhi mock list).
 * seedDemoAlerts() is kept separately so a demo/hackathon judge can still
 * see example data without it being presented as "real" history.
 */

const db = require('../db/database');
const { randomUUID: uuidv4 } = require('crypto');

const ALERT_LEVELS = new Set(['HIGH', 'EXTREME']);
const DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

class AlertService {
  /**
   * Called by heatRiskController after every risk calculation.
   * Creates a new alert only if risk is HIGH/EXTREME AND no alert for the
   * same location was created within the cooldown window.
   */
  recordRiskCheck({ locationName, lat, lon, weatherData, riskAnalysis }) {
    if (!ALERT_LEVELS.has(riskAnalysis.riskLevel)) return null;

    const alerts = db.get('alerts');
    const locationKey = locationName || `${lat},${lon}`;
    const now = Date.now();

    const recentDuplicate = alerts
      .value()
      .find(a => a.locationKey === locationKey && (now - new Date(a.time).getTime()) < DEDUP_WINDOW_MS);

    if (recentDuplicate) return null;

    const severity = riskAnalysis.riskLevel === 'EXTREME' ? 'CRITICAL' : 'WARNING';

    const alert = {
      id: uuidv4(),
      severity,
      location: locationName || `${lat}, ${lon}`,
      locationKey,
      lat,
      lon,
      temperature: weatherData.temperature,
      apparentTemperature: weatherData.apparentTemperature,
      riskLevel: riskAnalysis.riskLevel,
      score: riskAnalysis.score,
      time: new Date().toISOString(),
      explanation: riskAnalysis.explanation,
      recommendedAction: riskAnalysis.recommendations?.[0] || 'Follow local heat-safety guidance.',
      isDemo: false
    };

    alerts.push(alert).write();
    return alert;
  }

  getAlerts() {
    return db.get('alerts')
      .orderBy(['time'], ['desc'])
      .value();
  }

  /**
   * Adds a few illustrative alerts so an empty demo instance isn't blank.
   * Clearly flagged with isDemo:true so the frontend/judges can distinguish
   * them from real generated alerts. Not called automatically on startup.
   */
  seedDemoAlerts() {
    const alerts = db.get('alerts');
    const demoAlerts = [
      {
        id: uuidv4(),
        severity: 'CRITICAL',
        location: 'Dubai, UAE',
        locationKey: 'demo-dubai',
        temperature: 46.5,
        riskLevel: 'EXTREME',
        score: 95,
        time: new Date(Date.now() - 3600000 * 2).toISOString(),
        explanation: 'Extreme heat combining with 60% humidity creating life-threatening conditions.',
        recommendedAction: 'Immediate danger. Cease all outdoor activities. Stay in air-conditioned environments.',
        isDemo: true
      },
      {
        id: uuidv4(),
        severity: 'WARNING',
        location: 'Phoenix, USA',
        locationKey: 'demo-phoenix',
        temperature: 42.1,
        riskLevel: 'HIGH',
        score: 78,
        time: new Date(Date.now() - 3600000 * 5).toISOString(),
        explanation: 'Prolonged high temperatures with very low humidity increasing dehydration risks.',
        recommendedAction: 'Drink water frequently. Limit outdoor exposure.',
        isDemo: true
      }
    ];
    alerts.push(...demoAlerts).write();
    return demoAlerts;
  }
}

module.exports = new AlertService();
