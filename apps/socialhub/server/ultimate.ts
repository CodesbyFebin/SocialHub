import type {FastifyInstance} from 'fastify';
import type {DatabaseSync} from 'node:sqlite';
import {parseRequest,byteSize,caps,MAX_USER_BYTES,type Collection} from '../shared/ultimate-records.ts';
import {isOpsCollection,opsCollections,resolveProposal,assertOpsMutation} from '../shared/operations.ts';
export function attachUltimate(app:FastifyInstance,db:DatabaseSync,owner:(req:any)=>string){
 db.exec(`CREATE TABLE IF NOT EXISTS ultimate_records(
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 collection TEXT NOT NULL,id TEXT NOT NULL,value TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>=0),updated_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,collection,id));`);
 app.post('/api/ultimate/records',async(req,reply)=>{
  const user=owner(req);
  let q;try{q=parseRequest(req.body)}catch(e){return reply.code(400).send({error:e instanceof Error?e.message:'Invalid record'})}
  const read=(collection:Collection,id:string)=>{
   const r=db.prepare('SELECT value FROM ultimate_records WHERE user_id=? AND collection=? AND id=?').get(user,collection,id);
   return r?JSON.parse(String(r.value)):undefined;
  };
  const write=(collection:Collection,id:string,value:Record<string,any>)=>{
   const old=db.prepare('SELECT bytes FROM ultimate_records WHERE user_id=? AND collection=? AND id=?').get(user,collection,id);
   const count=Number(db.prepare('SELECT count(*) AS n FROM ultimate_records WHERE user_id=? AND collection=?').get(user,collection)?.n??0);
   const size=byteSize(value),used=Number(db.prepare('SELECT coalesce(sum(bytes),0) AS n FROM ultimate_records WHERE user_id=?').get(user)?.n??0);
   if((!old&&count>=caps[collection])||used-Number(old?.bytes??0)+size>MAX_USER_BYTES)throw Object.assign(Error('Workspace records quota reached'),{statusCode:413});
   db.prepare('INSERT INTO ultimate_records VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,collection,id) DO UPDATE SET value=excluded.value,bytes=excluded.bytes,updated_at=excluded.updated_at').run(user,collection,id,JSON.stringify(value),size,Date.now());
  };
  const references=(collection:Collection,value:Record<string,any>)=>{
   if(isOpsCollection(collection)&&collection!=='ops_brands'&&!read('ops_brands',value.brandId))throw Object.assign(Error('Brand not found'),{statusCode:404});
   if(collection==='ops_drafts'&&value.characterId){const c=read('ops_characters',value.characterId);if(!c||c.brandId!==value.brandId)throw Object.assign(Error('Character not found in this brand'),{statusCode:404});}
  };
  if(q.action==='records.list_operations'){
   const records:Record<string,any[]>=Object.fromEntries(opsCollections.map(c=>[c,[]]));
   const rows=db.prepare("SELECT collection,value FROM ultimate_records WHERE user_id=? AND collection IN ("+opsCollections.map(()=>'?').join(',')+") ORDER BY updated_at DESC,id").all(user,...opsCollections);
   for(const r of rows)records[String(r.collection)].push(JSON.parse(String(r.value)));
   return {records};
  }
  if(q.action==='records.list'){
   const rows=db.prepare('SELECT id,value FROM ultimate_records WHERE user_id=? AND collection=? ORDER BY updated_at DESC,id').all(user,q.collection) as {id:string;value:string}[];
   return {records:rows.map(r=>({id:r.id,value:JSON.parse(r.value)}))};
  }
  // Every decision and its actual resulting record share a single SQLite transaction.
  db.exec('BEGIN IMMEDIATE');
  try{
   const old=read(q.collection,q.id);
   if(q.action==='records.execute'||q.action==='records.reject'){
    if(!old)throw Object.assign(Error('Proposal not found'),{statusCode:404});
    if(old.status!=='pending'){if(q.action==='records.execute'&&old.status==='executed'){db.exec('COMMIT');return {id:q.id,value:old};}throw Object.assign(Error('Proposal has already been decided'),{statusCode:409});}
    let result:Record<string,any>|null=null;
    if(q.action==='records.execute'){
     const effect=resolveProposal(old,read);references(effect.collection,effect.value);
     if(old.proposal.tool==='create_draft'&&read(effect.collection,effect.id))throw Object.assign(Error('Draft identifier already exists'),{statusCode:409});
     write(effect.collection,effect.id,effect.value);result={collection:effect.collection,id:effect.id};
    }
    const value={...old,status:result?'executed':'rejected',decidedAt:new Date().toISOString(),result};
    write(q.collection,q.id,value);db.exec('COMMIT');return {id:q.id,value};
   }
   if(q.action==='records.delete'){
    if(!old)throw Object.assign(Error('Record not found'),{statusCode:404});
    if(q.collection==='ops_brands'||q.collection==='ops_characters'){
     const collections=q.collection==='ops_brands'?opsCollections.filter(x=>x!=='ops_brands'):['ops_drafts'];
     for(const c of collections){const rows=db.prepare('SELECT value FROM ultimate_records WHERE user_id=? AND collection=?').all(user,c);if(rows.some(r=>JSON.parse(String(r.value))[q.collection==='ops_brands'?'brandId':'characterId']===q.id))throw Object.assign(Error('Remove dependent records before deleting'),{statusCode:409});}
    }
    db.prepare('DELETE FROM ultimate_records WHERE user_id=? AND collection=? AND id=?').run(user,q.collection,q.id);db.exec('COMMIT');return {ok:true};
   }
   if(q.action==='records.replace'&&!old)throw Object.assign(Error('Record not found'),{statusCode:404});
   if(q.collection==='ops_requests'&&old){
    // Never overwrite an approved/rejected request or change an already reviewed proposal.
    if(JSON.stringify(q.value)===JSON.stringify(old)){db.exec('COMMIT');return {id:q.id,value:old};}
    throw Object.assign(Error('Proposal is immutable; create a new request'),{statusCode:409});
   }
   references(q.collection,q.value!);
   if(old&&isOpsCollection(q.collection)&&q.collection!=='ops_brands'&&old.brandId!==q.value!.brandId)throw Object.assign(Error('Record brand cannot change'),{statusCode:409});
   if(isOpsCollection(q.collection))assertOpsMutation(q.collection,q.value!,old);
   write(q.collection,q.id,q.value!);db.exec('COMMIT');return {id:q.id,value:q.value};
  }catch(e){db.exec('ROLLBACK');return reply.code((e as any).statusCode??400).send({error:e instanceof Error?e.message:'Record operation failed'});}
 });
}
