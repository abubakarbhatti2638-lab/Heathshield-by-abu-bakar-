const path = require('path');
const fs = require('fs');
const os = require('os');

const testDbFile = path.join(os.tmpdir(), `heatshield-test-ai-${Date.now()}.json`);
process.env.DB_FILE = testDbFile;

// Ensure no real Anthropic key is picked up from the environment for this test file,
// so we deterministically exercise the heuristic fallback path without network calls.
delete process.env.ANTHROPIC_API_KEY;

const aiService = require('../services/aiService');

afterAll(() => {
  if (fs.existsSync(testDbFile)) fs.unlinkSync(testDbFile);
});

describe('AIService (no ANTHROPIC_API_KEY configured)', () => {
  it('falls back to the heuristic responder and flags usedFallback:true', async () => {
    const { answer, usedFallback } = await aiService.generateResponse(
      'What is the heat risk right now?',
      {
        location: { name: 'Test City' },
        weather: { temperature: 40, apparentTemperature: 44, humidity: 55, windSpeed: 8 },
        heatRisk: { riskLevel: 'HIGH', score: 78 }
      },
      'test-session'
    );

    expect(usedFallback).toBe(true);
    expect(typeof answer).toBe('string');
    expect(answer.length).toBeGreaterThan(0);
    expect(answer).toContain('Test City');
  });

  it('handles missing context gracefully without throwing', async () => {
    const { answer } = await aiService.generateResponse('stay safe tips?', undefined, 'test-session-2');
    expect(typeof answer).toBe('string');
    expect(answer.length).toBeGreaterThan(0);
  });

  it('persists chat history to the DB', async () => {
    const db = require('../db/database');
    await aiService.generateResponse('humidity check', { weather: { humidity: 70 } }, 'session-history-check');
    const history = db.get('chatHistory').value();
    expect(history.length).toBeGreaterThan(0);
    expect(history[history.length - 1].query).toBe('humidity check');
  });
});
