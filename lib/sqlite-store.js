const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(process.cwd(), 'data', 'portfolio.db');

function getDatabase() {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS portfolio_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return db;
}

function readPortfolioFromSqlite(seedData) {
  const db = getDatabase();
  try {
    const row = db.prepare('SELECT data_json, updated_at FROM portfolio_state WHERE id = 1').get();
    if (row && row.data_json) {
      return {
        data: JSON.parse(row.data_json),
        updatedAt: row.updated_at
      };
    }
    if (seedData) {
      const now = new Date().toISOString();
      const serialized = JSON.stringify(seedData, null, 2);
      db.prepare('INSERT INTO portfolio_state (id, data_json, updated_at) VALUES (1, ?, ?)').run(serialized, now);
      return { data: seedData, updatedAt: now };
    }
    return null;
  } finally {
    db.close();
  }
}

function writePortfolioToSqlite(data) {
  const db = getDatabase();
  try {
    const now = new Date().toISOString();
    const serialized = JSON.stringify(data, null, 2);
    db.prepare(`
      INSERT INTO portfolio_state (id, data_json, updated_at)
      VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        data_json = excluded.data_json,
        updated_at = excluded.updated_at
    `).run(serialized, now);

    db.prepare('INSERT INTO portfolio_revisions (data_json, created_at) VALUES (?, ?)').run(serialized, now);
    return { updatedAt: now };
  } finally {
    db.close();
  }
}

module.exports = {
  DB_PATH,
  readPortfolioFromSqlite,
  writePortfolioToSqlite
};
