// Loopback-only classroom for local practice. Never loaded by the production server.
import {PGlite} from '@electric-sql/pglite';
import express from 'express';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createApp} from './express.mjs';
if(process.env.RENDER||process.env.NODE_ENV==='production')throw Error('Local demo only.');
const url='http://127.0.0.1:8792';
process.env.RENDER_API_URL=url;
await import('../netlify-app/build.mjs');
const db=new PGlite();
await db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'));
const accounts=['tutor','learner','second'].map(name=>({
  id:randomUUID(),email:name+'@example.test',email_confirmed_at:new Date().toISOString(),role:'authenticated',aud:'authenticated'
}));
const sessions=new Map();
const app=createApp({origin:url,url,db,publishableKey:'demo',tutorId:accounts[0].id,authenticate:async token=>sessions.get(token)});
app.use(express.static(fileURLToPath(new URL('../netlify-app/dev-dist',import.meta.url))));
app.post('/auth/v1/token',express.json(),(req,res)=>{
 const user=accounts.find(u=>u.email===req.body.email);
 if(!user||req.body.password!=='practice-demo')return res.status(400).json({msg:'Use a demo account and the local practice password.'});
 const token=randomUUID();sessions.set(token,user);
 res.json({access_token:token,refresh_token:randomUUID(),token_type:'bearer',expires_in:7200,user});
});
app.post('/auth/v1/logout',(req,res)=>{
 sessions.delete(req.get('Authorization')?.split(' ')[1]);res.sendStatus(204);
});
app.post('/auth/v1/:action',(req,res)=>res.status(400).json({msg:'Use a demo account. Email delivery is disabled in the local preview.'}));
app.listen(8792,'127.0.0.1',()=>console.log(`Local practice at ${url}\nUse tutor@example.test or learner@example.test with password practice-demo. All changes are temporary.`));
