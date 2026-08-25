/**
 * AI Service
 * Calls Anthropic's Claude API with the user's query plus live weather/heat-risk
 * context so answers are grounded in real numbers instead of generic advice.
 *
 * Falls back to the heuristic keyword-matching responder (aiService.heuristicFallback.js)
 * if ANTHROPIC_API_KEY isn't set, or if the API call fails for any reason —
 * so the /chat endpoint never hard-fails just because the AI provider is down.
 */

const Anthropic = require('@anthropic-ai/sdk');
const heuristicFallback = require('./aiService.heuristicFallback');
const db = require('../db/database');
const { randomUUID: uuidv4 } = require('crypto');

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';

const looksLikePlaceholder = (value) => {
  if (!value) return true;
  return /^your_.*_(key_)?here$/i.test(value.trim());
};

class AIService {
  constructor() {
    this.apiKey = looksLikePlaceholder(process.env.ANTHROPIC_API_KEY) ? null : process.env.ANTHROPIC_API_KEY;
    this.client = this.apiKey ? new Anthropic({ apiKey: this.apiKey }) : null;
  }

  buildSystemPrompt(context) {
    const locName = context?.location?.name || 'the selected location';
    const risk = context?.heatRisk?.riskLevel || 'UNKNOWN';
    const score = context?.heatRisk?.score ?? '--';
    const temp = context?.weather?.temperature ?? '--';
    const apparent = context?.weather?.apparentTemperature ?? '--';
    const humidity = context?.weather?.humidity ?? '--';
    const wind = context?.weather?.windSpeed ?? '--';
    const factors = context?.heatRisk?.mainFactors?.join('; ') || 'not provided';
    const recs = context?.heatRisk?.recommendations?.join('; ') || 'not provided';

    return `You are the HeatShield AI Assistant, embedded in an urban heat-risk monitoring dashboard.
Answer the user's question using ONLY the live data provided below plus general, well-established heat-safety knowledge. Be concise (2-5 sentences unless the user asks for a list), warm but factual, and never invent specific numbers that weren't given to you.

Live context for ${locName}:
- Temperature: ${temp}°C (feels like ${apparent}°C)
- Humidity: ${humidity}%
- Wind speed: ${wind} km/h
- Heat risk score: ${score}/100, level: ${risk}
- Main contributing factors: ${factors}
- Current recommendations: ${recs}

If the context above doesn't contain the information needed to answer, say so honestly rather than guessing. Always include a light disclaimer that this is an estimate, not an official medical or government warning, if the user is asking about safety/precautions.`;
  }

  async generateResponse(query, context, sessionId) {
    let answer;
    let usedFallback = false;

    if (this.client) {
      try {
        const message = await this.client.messages.create({
          model: MODEL,
          max_tokens: 500,
          system: this.buildSystemPrompt(context),
          messages: [{ role: 'user', content: query }]
        });
        answer = message.content
          .filter(block => block.type === 'text')
          .map(block => block.text)
          .join('\n')
          .trim();

        if (!answer) {
          throw new Error('Empty response from Anthropic API');
        }
      } catch (error) {
        console.error('[aiService] Anthropic API call failed, using heuristic fallback:', error.message);
        answer = await heuristicFallback.generateResponse(query, context);
        usedFallback = true;
      }
    } else {
      // No API key configured at all — go straight to fallback, no network call attempted.
      answer = await heuristicFallback.generateResponse(query, context);
      usedFallback = true;
    }

    // Persist chat history (best-effort; don't fail the request if this errors)
    try {
      db.get('chatHistory')
        .push({
          id: uuidv4(),
          sessionId: sessionId || 'anonymous',
          query,
          answer,
          usedFallback,
          timestamp: new Date().toISOString()
        })
        .write();
    } catch (err) {
      console.error('[aiService] Failed to persist chat history:', err.message);
    }

    return { answer, usedFallback };
  }
}

module.exports = new AIService();
