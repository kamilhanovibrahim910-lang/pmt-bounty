import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createStorage({ dataDir }) {
  const cache = new Map();
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  let pool = null;
  let pgReady = false;
  let writeChain = Promise.resolve();

  function filePathFor(key) {
    return path.join(dataDir, `${key}.json`);
  }

  function readLocalFile(key) {
    const file = filePathFor(key);
    if (!fs.existsSync(file)) return null;
    try {
      return JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch {
      return null;
    }
  }

  function writeLocalFile(key, value) {
    fs.mkdirSync(dataDir, { recursive: true });
    const file = filePathFor(key);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, file);
  }

  function enqueuePgUpsert(key, value) {
    if (!pool || !pgReady) return;
    const serialized = JSON.stringify(value);
    writeChain = writeChain
      .then(() =>
        pool.query(
          `INSERT INTO app_store (key, value, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (key)
           DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [key, serialized]
        )
      )
      .catch((err) => {
        console.error(`[storage] Failed to persist "${key}" to PostgreSQL:`, err.message);
      });
  }

  async function init() {
    fs.mkdirSync(dataDir, { recursive: true });

    for (const file of fs.readdirSync(dataDir)) {
      if (!file.endsWith('.json')) continue;
      const key = file.slice(0, -5);
      const localVal = readLocalFile(key);
      if (localVal !== null) {
        cache.set(key, localVal);
      }
    }

    if (!databaseUrl) {
      return;
    }

    const isLocalDb = /localhost|127\.0\.0\.1/i.test(databaseUrl);
    pool = new Pool({
      connectionString: databaseUrl,
      ssl: isLocalDb ? false : { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 15000,
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_store (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const { rows } = await pool.query('SELECT key, value FROM app_store');
    const existingKeys = new Set();
    for (const row of rows) {
      existingKeys.add(row.key);
      cache.set(row.key, row.value);
      writeLocalFile(row.key, row.value);
    }

    pgReady = true;

    for (const [key, value] of cache.entries()) {
      if (!existingKeys.has(key)) {
        enqueuePgUpsert(key, value);
      }
    }

    await writeChain;
  }

  function readJson(key, createDefault) {
    if (!cache.has(key)) {
      const local = readLocalFile(key);
      if (local !== null) {
        cache.set(key, local);
        enqueuePgUpsert(key, local);
      } else if (typeof createDefault === 'function') {
        const created = cloneJson(createDefault());
        cache.set(key, created);
        writeLocalFile(key, created);
        enqueuePgUpsert(key, created);
      } else {
        return null;
      }
    }
    return structuredClone(cache.get(key));
  }

  function writeJson(key, value) {
    const clean = cloneJson(value);
    cache.set(key, clean);
    writeLocalFile(key, clean);
    enqueuePgUpsert(key, clean);
  }

  function getMode() {
    return {
      driver: pgReady ? 'postgres' : 'file',
      persistentCloud: pgReady,
    };
  }

  return {
    init,
    readJson,
    writeJson,
    getMode,
  };
}
