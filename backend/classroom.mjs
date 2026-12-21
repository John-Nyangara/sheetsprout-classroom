import { updateRecord, learnerRecord, cleanText } from './generated/rules.mjs';
import { randomUUID } from 'node:crypto';

export { Problem };
export async function classroom(db,user,tutorId,body){
 const tutor=user.id===tutorId;
 if(body===undefined)return list(db,user,tutor);
 if(!body||typeof body.action!=='string')throw new Problem(400,'Choose an action.');
 const {id,action,version}=body;
 if(!tutor&&!['save','submit'].includes(action))throw new Problem(403,'Tutor access required.');
 if(action==='add')return add(db,user,body);
 if(!validId(id))throw invalid();
 const {rows:[row]}=await db.query('SELECT version,record FROM sheetsprout.learners WHERE id=$1 AND ($2::boolean OR member=$3)',[id,tutor,user.id]);
 if(!row)throw invalid();
 if(row.version!==version)throw conflict();
 let record;
 try{record=updateRecord(row.record,body,tutor,new Date().toISOString())}
 catch(e){throw new Problem(400,e instanceof TypeError?'Invalid classroom data.':e.message)}
 const json=JSON.stringify(record);
 if(Buffer.byteLength(json)>1450000)throw new Problem(413,'Profile storage limit reached. Reduce extra workbook data.');
 const result=await db.query('UPDATE sheetsprout.learners SET version=$1,record=$2 WHERE id=$3 AND version=$4 AND ($5::boolean OR member=$6) RETURNING id',[record.version,json,id,version,tutor,user.id]);
 if(!result.rows.length)throw conflict();
 return record;
}
class Problem extends Error {
 constructor(status,message){ super(message);this.status=status }
}
function requireField(value,max){
 try{return cleanText(value,max)}catch{throw new Problem(400,'Check your name or email.')}
}
const conflict=()=>new Problem(409,'This record changed on another device. Refresh before continuing.');
const invalid=()=>new Problem(403,'Profile unavailable.');
async function list(db,user,tutor){
 if(tutor){
   const {rows}=await db.query('SELECT record FROM sheetsprout.learners ORDER BY created_at,id');
   return {tutor,profiles:rows.map(row=>row.record)};
 }
 // An email can claim an assigned profile once. Later reads and writes use the immutable user ID.
 let {rows}=await db.query('SELECT record FROM sheetsprout.learners WHERE member=$1',[user.id]);
 if(!rows.length){
   const claim=await db.query('UPDATE sheetsprout.learners SET member=$1 WHERE email=$2 AND member IS NULL RETURNING record',[user.id,user.email.trim().toLowerCase()]);
   rows=claim.rows;
   if(!rows.length)({rows}=await db.query('SELECT record FROM sheetsprout.learners WHERE member=$1',[user.id]));
 }
 return {tutor,profiles:rows.map(row=>row.record)};
}
async function add(db,user,body){
 const name=requireField(body.name,48),email=requireField(body.email,240).toLowerCase();
 if(!name||email===user.email.toLowerCase()||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
   throw new Problem(400,'Enter a learner name and a different email, or leave the email empty.');
 const person=learnerRecord(randomUUID(),name,email);
 const {rows}=await db.query('INSERT INTO sheetsprout.learners (id,email,record) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[person.id,email||null,JSON.stringify(person)]);
 if(!rows.length)throw new Problem(409,'A learner with that email already exists.');
 return person;
}
function validId(value){return typeof value==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)}
