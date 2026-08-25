/**
 * Persistence Layer
 * Uses lowdb (JSON file-based DB) so the project doesn't need an external
 * database server to run — good for hackathon/demo deployment, but the
 * data access is wrapped behind this module so swapping to Postgres/Mongo
 * later only means changing this file, not every service that uses it.
 *
 * File location is configurable via DB_FILE env var (defaults to db/data.json).
 * On Vercel/serverless, set DB_FILE to a path under /tmp since the filesystem
 * is read-only outside of /tmp — note that /tmp does NOT persist across
 * invocations there, so for real production use, replace this adapter with
 * a hosted DB (see comments below).
 */

const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');
const fs = require('fs');

const dbFile = process.env.DB_FILE || path.join(__dirname, 'data.json');

// Make sure the directory exists before lowdb tries to write to it
const dbDir = path.dirname(dbFile);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const adapter = new FileSync(dbFile);
const db = low(adapter);

// Default schema — only writes to disk if the file is genuinely missing this
// data (first run). Unconditionally calling .write() on every server start
// (even with identical content) updates the file's mtime, which makes tools
// like nodemon think the file "changed" and trigger an infinite restart loop
// if db/ isn't excluded from the watch path — so we guard the write here too.
if (!db.has('alerts').value()) {
  db.defaults({
    alerts: [],
    searchHistory: [],
    chatHistory: [],
    heatmapCache: []
  }).write();
}

module.exports = db;

/**
 * TODO (future): For real production deployment (Vercel serverless etc.),
 * replace this file with a hosted DB adapter, e.g.:
 *   - MongoDB Atlas via mongoose
 *   - PostgreSQL via Prisma/Sequelize (Supabase/Neon work well on serverless)
 * Keep the exported interface (db.get('alerts').push(...).write(), etc.)
 * similar so services don't need to change much.
 */
