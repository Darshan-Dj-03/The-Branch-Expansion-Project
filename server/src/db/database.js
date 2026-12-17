import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { BRANCHES } from '../../../shared/branches.js';

const databasePath = resolve(process.env.BRANCHSYNC_DB_PATH || 'server/data/branchsync.sqlite');
mkdirSync(dirname(databasePath), { recursive: true });
export const db = new DatabaseSync(databasePath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
const migration = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'migrations/001_checkpoint2.sql'), 'utf8');
if (!db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(migration);
    db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?)').run(new Date().toISOString());
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}

const resourceSeeds = [
  ['meeting-room', 'Meeting rooms', 'Space', 3, 1, 'rooms'],
  ['laptop', 'Laptops', 'Equipment', 18, 11, 'devices'],
  ['projector', 'Projectors', 'Equipment', 5, 2, 'devices'],
  ['ergonomic-chair', 'Ergonomic chairs', 'Furniture', 22, 15, 'chairs'],
];
const insertResource = db.prepare(`INSERT OR IGNORE INTO resources
  (id, branch_id, name, category, total_quantity, allocated_quantity, unit, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
for (const branch of BRANCHES) {
  for (const [id, name, category, total, allocated, unit] of resourceSeeds) {
    insertResource.run(`${branch.id}-${id}`, branch.id, name, category, total, allocated, unit, new Date().toISOString());
  }
}

export function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function createId() { return randomUUID(); }
