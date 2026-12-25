import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {migrateV5} from './schema-v5.ts';
import {migrateV6} from './schema-v6.ts';
import {migrateV7} from './schema-v7.ts';
export function openDb(path:string){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700});
 const db=new DatabaseSync(path);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
 db.exec(`
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password_hash TEXT,google_sub TEXT UNIQUE,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
 CREATE TABLE IF NOT EXISTS workspaces(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,revision INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL,updated_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS connections(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,provider TEXT NOT NULL,external_id TEXT NOT NULL,label TEXT NOT NULL,encrypted TEXT NOT NULL,paused INTEGER NOT NULL DEFAULT 0,checked_at INTEGER NOT NULL,PRIMARY KEY(user_id,provider));
 CREATE TABLE IF NOT EXISTS oauth_states(hash TEXT PRIMARY KEY,provider TEXT NOT NULL,user_id TEXT REFERENCES users(id) ON DELETE CASCADE,session_hash TEXT NOT NULL,verifier TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,mime TEXT NOT NULL,bytes BLOB NOT NULL,created_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS media_owner ON media(user_id);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL,provider TEXT,detail TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS events_owner ON events(user_id,created_at);
 PRAGMA user_version=1;`);
 migrateV5(db);
 migrateV6(db);
 migrateV7(db);
 return db;
}
