import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'guild-config.json');

export function createDefaultGuildConfig(guildId) {
  return {
    guildId,
    language: config.defaultLang,
    news: {
      enabled: false,
      channelId: null,
      roleId: null,
      lastNewsGid: null,
      statusAlerts: true,
      relayChannelId: null,
    },
    wipe: {
      enabled: false,
      channelId: null,
      messageId: null,
      roleId: null,
      stateName: 'EU-01',
      region: 'EU',
      wipeAt: null, // Unix timestamp in ms
      cycleDays: 7,
      autoRepeat: true,
      sentAlerts: [], // e.g. [1440, 360, 60, 15, 0]
    },
    guide: {
      channelId: null,
      messageId: null,
    },
  };
}

function mergeWithDefaults(guildId, raw = {}) {
  const base = createDefaultGuildConfig(guildId);
  return {
    guildId,
    language: raw.language || base.language,
    news: { ...base.news, ...(raw.news || {}) },
    wipe: {
      ...base.wipe,
      ...(raw.wipe || {}),
      sentAlerts: Array.isArray(raw.wipe?.sentAlerts) ? raw.wipe.sentAlerts : [],
    },
    guide: { ...base.guide, ...(raw.guide || {}) },
  };
}

class Store {
  constructor() {
    this.pool = null;
    this.cache = new Map();
    this.mode = 'json';
    this.writeQueue = Promise.resolve();
  }

  async init() {
    if (config.databaseUrl) {
      try {
        const useSsl = !config.databaseUrl.includes('localhost') && !config.databaseUrl.includes('127.0.0.1');
        this.pool = new Pool({
          connectionString: config.databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
        });

        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS robrun_guild_configs (
            guild_id TEXT PRIMARY KEY,
            data JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);

        const { rows } = await this.pool.query('SELECT guild_id, data FROM robrun_guild_configs');
        for (const row of rows) {
          this.cache.set(row.guild_id, mergeWithDefaults(row.guild_id, row.data));
        }

        this.mode = 'postgres';
        console.log(`[Store] Connected to PostgreSQL (${this.cache.size} guilds loaded).`);
        return;
      } catch (err) {
        console.error('[Store] PostgreSQL connection failed, falling back to local JSON:', err.message);
        this.pool = null;
      }
    }

    this.mode = 'json';
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      const content = await fs.readFile(DATA_FILE, 'utf8');
      const parsed = JSON.parse(content);
      for (const [guildId, raw] of Object.entries(parsed)) {
        this.cache.set(guildId, mergeWithDefaults(guildId, raw));
      }
      console.log(`[Store] Loaded local JSON storage (${this.cache.size} guilds).`);
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn('[Store] Failed reading local JSON, starting fresh:', err.message);
      } else {
        console.log('[Store] Local JSON storage initialized (new file).');
      }
    }
  }

  getGuild(guildId) {
    if (!this.cache.has(guildId)) {
      this.cache.set(guildId, createDefaultGuildConfig(guildId));
    }
    return this.cache.get(guildId);
  }

  getAllGuilds() {
    return Array.from(this.cache.values());
  }

  async updateGuild(guildId, updater) {
    const current = this.getGuild(guildId);
    const updated = typeof updater === 'function' ? updater(structuredClone(current)) : { ...current, ...updater };
    const normalized = mergeWithDefaults(guildId, updated);
    this.cache.set(guildId, normalized);
    await this.persistGuild(guildId, normalized);
    return normalized;
  }

  async persistGuild(guildId, data) {
    if (this.mode === 'postgres' && this.pool) {
      await this.pool.query(
        `INSERT INTO robrun_guild_configs (guild_id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (guild_id)
         DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [guildId, JSON.stringify(data)]
      );
      return;
    }

    this.writeQueue = this.writeQueue
      .then(async () => {
        const serialized = Object.fromEntries(this.cache.entries());
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(DATA_FILE, JSON.stringify(serialized, null, 2), 'utf8');
      })
      .catch((err) => {
        console.error('[Store] Failed writing local JSON:', err.message);
      });

    await this.writeQueue;
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

export const store = new Store();
