import {DatabaseSync} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
const names=/\b(users|sessions|assets|jobs|drafts|codeo_projects|automation_runs|publish_attempts|factory_meta)\b/g;
// Only trusted static SQL is rewritten; user values are bound separately.
export function openFactoryDb(root:string,unifiedPath?:string){
 const raw=new DatabaseSync(unifiedPath??join(root,'factory.sqlite'));
 const rewrite=(sql:string)=>unifiedPath?sql.replace(names,n=>'factory_'+n):sql;
 const db={exec:(sql:string)=>raw.exec(rewrite(sql)),prepare:(sql:string)=>raw.prepare(rewrite(sql)),close:()=>raw.close()};
 raw.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 if(unifiedPath)raw.exec('CREATE TABLE IF NOT EXISTS factory_users(id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,created INTEGER NOT NULL)');
 db.exec([
 'CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,info TEXT NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,input TEXT NOT NULL,status TEXT NOT NULL,stage TEXT NOT NULL,progress INTEGER NOT NULL,created INTEGER NOT NULL,result TEXT,error TEXT)',
 'CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,content TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS codeo_projects(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,program TEXT NOT NULL,source TEXT,revision INTEGER NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS factory_codeo_owner ON codeo_projects(user_id,updated)',
 'CREATE INDEX IF NOT EXISTS factory_jobs_owner ON jobs(user_id,created)',
 'CREATE INDEX IF NOT EXISTS factory_assets_owner ON assets(user_id,created)',
 'CREATE TABLE IF NOT EXISTS automation_runs(job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,program TEXT NOT NULL,voice TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS publish_attempts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,job_id TEXT NOT NULL,platform TEXT NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL,scheduled TEXT,profile TEXT NOT NULL,sha256 TEXT NOT NULL,status TEXT NOT NULL,provider_job TEXT,receipt TEXT,updated INTEGER NOT NULL,created INTEGER NOT NULL,UNIQUE(user_id,job_id,platform))',
 'CREATE TABLE IF NOT EXISTS factory_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)'
 ].join(';'));
 if(!db.prepare('PRAGMA table_info(publish_attempts)').all().some(r=>r.name==='approval_json'))db.exec('ALTER TABLE publish_attempts ADD COLUMN approval_json TEXT');
 if(unifiedPath&&existsSync(join(root,'factory.sqlite'))&&!db.prepare("SELECT value FROM factory_meta WHERE key='migration-v3'").get()){
   const legacy=new DatabaseSync(join(root,'factory.sqlite'),{readOnly:true});
   raw.exec('BEGIN IMMEDIATE');
   try{
    for(const u of legacy.prepare("SELECT * FROM users WHERE password='!socialhub-sso'").all()){
     if(!raw.prepare('SELECT id FROM users WHERE id=?').get(u.id))continue;
     db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(u.id,u.email,u.password,u.created);
     for(const [table,columns] of Object.entries({assets:['id','user_id','name','info','bytes','created'],jobs:['id','user_id','input','status','stage','progress','created','result','error'],drafts:['id','user_id','content','created'],codeo_projects:['id','user_id','program','source','revision','created','updated']})){
      for(const row of legacy.prepare('SELECT * FROM '+table+' WHERE user_id=?').all(u.id))db.prepare('INSERT OR IGNORE INTO '+table+' ('+columns.join(',')+') VALUES('+columns.map(()=>'?').join(',')+')').run(...columns.map(c=>row[c]));
     }
    }
    db.prepare("INSERT INTO factory_meta VALUES('migration-v3',?)").run(new Date().toISOString());raw.exec('COMMIT');
   }catch(e){raw.exec('ROLLBACK');raw.close();throw e;}finally{legacy.close();}
 }
 db.exec("UPDATE jobs SET status='failed',stage='Interrupted',error='Server restarted during rendering. Submit again.' WHERE status IN ('queued','running'); UPDATE publish_attempts SET status='unknown' WHERE status='submitting'; DELETE FROM sessions WHERE expires < unixepoch()*1000;");
 return db;
}
