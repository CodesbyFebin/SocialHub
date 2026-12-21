import type {FastifyInstance} from 'fastify';
import type {DatabaseSync} from 'node:sqlite';
import {parseRequest,byteSize,caps,MAX_USER_BYTES} from '../shared/ultimate-records.ts';
export function attachUltimate(app:FastifyInstance,db:DatabaseSync,owner:(req:any)=>string){
 db.exec(`CREATE TABLE IF NOT EXISTS ultimate_records(
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 collection TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>=0), updated_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,collection,id));`);
 app.post('/api/ultimate/records',async(req,reply)=>{
  const user=owner(req);
  let q;try{q=parseRequest(req.body)}catch(e){return reply.code(400).send({error:e instanceof Error?e.message:'Invalid record'})}
  if(q.action==='records.list'){
   const rows=db.prepare('SELECT id,value FROM ultimate_records WHERE user_id=? AND collection=? ORDER BY updated_at DESC,id').all(user,q.collection) as {id:string;value:string}[];
   return {records:rows.map(r=>({id:r.id,value:JSON.parse(r.value)}))};
  }
  if(q.action==='records.delete'){
   const result=db.prepare('DELETE FROM ultimate_records WHERE user_id=? AND collection=? AND id=?').run(user,q.collection,q.id);
   return result.changes?{ok:true}:reply.code(404).send({error:'Record not found'});
  }
  // No asynchronous work between BEGIN and COMMIT. A duplicate create upserts by natural key.
  db.exec('BEGIN IMMEDIATE');
  try{
   const old=db.prepare('SELECT bytes FROM ultimate_records WHERE user_id=? AND collection=? AND id=?').get(user,q.collection,q.id) as {bytes:number}|undefined;
   if(q.action==='records.replace'&&!old){db.exec('ROLLBACK');return reply.code(404).send({error:'Record not found'})}
   const count=Number(db.prepare('SELECT count(*) AS n FROM ultimate_records WHERE user_id=? AND collection=?').get(user,q.collection)?.n??0);
   const size=byteSize(q.value);
   const used=Number(db.prepare('SELECT coalesce(sum(bytes),0) AS n FROM ultimate_records WHERE user_id=?').get(user)?.n??0);
   if((!old&&count>=caps[q.collection])||used-(old?.bytes??0)+size>MAX_USER_BYTES){db.exec('ROLLBACK');return reply.code(413).send({error:'Workspace records quota reached'})}
   db.prepare('INSERT INTO ultimate_records VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,collection,id) DO UPDATE SET value=excluded.value,bytes=excluded.bytes,updated_at=excluded.updated_at').run(user,q.collection,q.id,JSON.stringify(q.value),size,Date.now());
   db.exec('COMMIT');return {id:q.id,value:q.value};
  }catch(e){db.exec('ROLLBACK');throw e}
 });
}
