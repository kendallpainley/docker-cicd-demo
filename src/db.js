const { Pool } = require('pg');

const pool = new Pool();
pool.on('error', (err) => {
    console.error('Idle database client error:', err.message);
});

async function init() {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

module.exports = { pool, init };