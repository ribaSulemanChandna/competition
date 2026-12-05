
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { SCHEMA_SQL } from './schema.js';

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;

  const dbPath = path.resolve(process.cwd(), env.dbPath);

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  db = new DatabaseSync(dbPath);

  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA_SQL);

  console.log('[DB] SQLite connected successfully:', dbPath);

  
  return db;
}
