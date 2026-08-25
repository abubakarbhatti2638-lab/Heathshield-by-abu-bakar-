require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const apiRoutes = require('./routes/api');
const validateEnv = require('./config/validateEnv');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

// Fail fast if required env vars are missing (skip during automated tests,
// which set their own env vars and shouldn't be able to exit the process)
if (process.env.NODE_ENV !== 'test') {
  validateEnv();
}

const app = express();
const PORT = process.env.PORT || 5000;

// Security headers
app.use(helmet({
  contentSecurityPolicy: false // frontend is a separate SPA build; CSP handled at hosting layer
}));

// Request logging (skip during tests to keep test output clean)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// CORS: restrict to configured origin(s) in production, allow all in dev
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
  : true; // true = reflect request origin (fine for local dev)

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '100kb' })); // small limit; this API doesn't need large payloads

// API Routes
app.use('/api', apiRoutes);
app.use('/api', notFoundHandler);

// Serve Static Frontend (for deployment)
app.use(express.static(path.join(__dirname, '../frontend/dist')));
app.get('*splat', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

// Centralized error handler — must be registered last
app.use(errorHandler);

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`HeatShield AI backend running on port ${PORT}`);
  });
}

module.exports = app;
