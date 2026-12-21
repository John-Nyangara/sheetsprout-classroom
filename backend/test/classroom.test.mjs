import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../express.mjs';
import {setup,projectBook,cases,translate} from '../generated/rules.mjs';
const users=Object.fromEntries(['teacher','alex','sam','unknown','unverified'].map(name=>[name,{
 id:randomUUID(),email:name+'@example.test',email_confirmed_at:name==='unverified'?null:new Date().toISOString()
}]));
let db,server,url;
const origin='https://class.example.test';
before(async()=>{
 db=new PGlite();
 const sql=readFileSync(new URL('../schema.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 const app=createApp({origin,db,authenticate:async name=>users[name],tutorId:users.teacher.id});
 await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve)});
 url='http://127.0.0.1:'+server.address().port+'/api/classroom';
});
after(async()=>{server?.close();await db?.close()});
function fixture(){
 const reset=db.query('TRUNCATE TABLE sheetsprout.learners');
 return async(name,action,status=200)=>{
  await reset;
  const headers={Origin:origin,'Content-Type':'application/json','X-SheetSprout':'classroom'};
  if(name)headers.Authorization='Bearer '+name;
  const response=await fetch(url,{headers,method:action?'POST':'GET',body:action?JSON.stringify(action):undefined});
  const result=await response.json();
  assert.equal(response.status,status,result.error);
  return result;
 };
}
test('Only confirmed accounts and the configured UI origin are accepted',async()=>{
 const api=fixture();
 await api('unverified',null,401);
 const response=await fetch(url,{headers:{Origin:'https://other.example.test',Authorization:'Bearer teacher'}});
 assert.equal(response.status,403);
 assert.deepEqual((await api('unknown')).profiles,[]);
});
const key='test-assignment';
test('Signed-in learners receive only their records. Only tutors can assign, review or edit other records.',async()=>{
 const api=fixture();
 await api(null,null,401);
 const p=await api('teacher',{action:'add',email:'alex@example.test',name:'Alex'});
 await api('teacher',{action:'add',email:'sam@example.test',name:'Sam'});
 assert.equal((await api('teacher')).profiles.length,2);
 assert.deepEqual((await api('alex')).profiles.map(p=>p.name),['Alex']);
 assert.deepEqual((await api('sam')).profiles.map(p=>p.name),['Sam']);
 await api('sam',{action:'save',id:p.id,version:0,data:p.model},403);
 for(const action of ['assign','add','review','feedback','rename','cancel'])await api('alex',{action,id:p.id,version:0},403);
});
test('Stale changes are rejected. Grading survives further edits and a returned submission can be revised.',async()=>{
 const api=fixture();
 let p=await api('teacher',{action:'add',email:'alex@example.test',name:'Alex'});
 const act=async(name,action,data={},status=200)=>api(name,{id:p.id,version:p.version,key,action,...data},status);
 p=await act('teacher','assign',{target:0,due:'2027-01-01',instructions:'Fill in C4.'});
 assert.equal((await api('alex')).profiles[0].id,p.id);
 await act('alex','save',{version:0,data:p.model},409);
 await act('alex','submit',{},400);
 p.model.books[0]=setup(0);p.model.done=[0];
 p=await act('alex','save',{data:p.model});
 await act('alex','submit',{},400);
 p.model.books[0].sheets[0].data.C4='18';
 p=await act('alex','save',{data:p.model});
 p=await act('alex','submit');
 p=await act('teacher','review',{status:'returned',feedback:'Check again.',grade:70});
 p=await act('alex','submit');
 p=await act('teacher','review',{status:'reviewed',feedback:'Correct.',grade:100});
 p.model.books[0].sheets[0].data.C4='22';
 p=await act('alex','save',{data:p.model});
 assert.equal(p.homework[0].grade,100);
 assert.equal(p.homework[0].evidence[3][2],'18');
 assert.equal(p.homework[0].attempts,2);
});
test('The server checks the project workbook and calculates the score from quiz responses.',async()=>{
 const api=fixture();
 let p=await api('teacher',{action:'add',email:'alex@example.test',name:'Alex'});
 p=await api('teacher',{id:p.id,version:0,key,action:'assign',target:-4,due:'2027-01-01',instructions:''});
 assert.equal((await api('alex')).profiles[0].id,p.id);
 const record=p.model;
 const sheet=(record.books[-4]=projectBook(2)).sheets[0];
 record.projects[2]={stage:2,draft:[],levels:[0,0,0],tries:1,hints:0,checks:1,note:'Reorder markers.',submission:{answers:[0,2,0],note:'Reorder markers.'}};
 for(let r=2;r<=9;r++)sheet.data['E'+r]=translate(cases[2].tasks[0][4],r-2,0);
 sheet.filter={col:4,value:'Order'};sheet.data.E10='=COUNTIF(E2:E9,"Hold")';
 p=await api('alex',{id:p.id,version:p.version,action:'save',data:record});
 await api('alex',{id:p.id,version:p.version,action:'submit',key},400);
 sheet.data.E10='=COUNTIF(E2:E9,"Order")';
 p=await api('alex',{id:p.id,version:p.version,action:'save',data:record});
 p=await api('alex',{id:p.id,version:p.version,action:'submit',key,score:100});
 assert.equal(p.homework[0].score,67);
});
