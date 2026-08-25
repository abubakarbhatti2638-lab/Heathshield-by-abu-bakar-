/**
 * Rate limiters.
 * Weather/geocoding calls hit paid/quota-limited upstream APIs, and the AI
 * chat endpoint costs tokens — all three get tighter limits than general
 * read endpoints like /alerts.
 */

const rateLimit = require('express-rate-limit');

const makeLimiter = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: message }
});

// General purpose: 100 requests / 15 min per IP
const generalLimiter = makeLimiter(15 * 60 * 1000, 100, 'Too many requests, please try again later.');

// Upstream weather/geocoding/heatmap calls: 30 requests / 15 min per IP
const weatherLimiter = makeLimiter(15 * 60 * 1000, 30, 'Too many weather/location requests, please slow down.');

// AI chat: 20 requests / 15 min per IP (token cost control)
const chatLimiter = makeLimiter(15 * 60 * 1000, 20, 'Too many assistant requests, please wait a few minutes.');

module.exports = { generalLimiter, weatherLimiter, chatLimiter };
