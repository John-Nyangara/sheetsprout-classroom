import express from 'express';
import { classroom, Problem } from './classroom.mjs';
// Authentication is supplied by Supabase. Browser headers never determine the user's role.
export function createApp({db,authenticate,origin,tutorId,url,publishableKey,emailLinks=false}){
 const app=express();
 app.disable('x-powered-by');
 app.use((req,res,next)=>{
   res.set('Cache-Control','private, no-store');
   res.set('X-Content-Type-Options','nosniff');
   res.vary('Origin');
   if(req.get('Origin')){
     if(req.get('Origin')!==origin)return res.status(403).json({error:'Use the classroom website.'});
     res.set('Access-Control-Allow-Origin',origin);
     res.set('Access-Control-Allow-Headers','Authorization, Content-Type, X-SheetSprout');
     res.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
   }
   if(req.method==='OPTIONS')return res.sendStatus(204);
   next();
 });
 app.get('/health',async(req,res)=>{
   await db.query('SELECT 1 FROM sheetsprout.learners LIMIT 1');
   res.json({ok:true});
 });
 app.get('/api/config',(req,res)=>res.json({url,publishableKey,emailLinks}));
 app.all('/api/classroom',async(req,res,next)=>{
   if(!['GET','POST'].includes(req.method))return res.sendStatus(405);
   if(req.method==='POST'&&(!req.is('application/json')||req.get('X-SheetSprout')!=='classroom'))return res.status(400).json({error:'Invalid submission.'});
   const token=req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
   const user=token?await authenticate(token):null;
   if(!user?.id||!user.email||!user.email_confirmed_at)return res.status(401).json({error:'Sign in with a verified email address.'});
   res.locals.user=user;
   next();
 },express.json({limit:'900kb'}),async(req,res)=>{
   const result=await classroom(db,res.locals.user,tutorId,req.method==='POST'?req.body:undefined);
   res.json(result);
 });
 app.use((e,req,res,next)=>{
   if(e instanceof Problem)return res.status(e.status).json({error:e.message});
   if(e.type==='entity.too.large')return res.status(413).json({error:'This workbook is too large. Remove extra sheets.'});
   if(e.type==='entity.parse.failed')return res.status(400).json({error:'Invalid submission.'});
   console.error('Classroom operation failed',e.code||e.name);
   res.status(503).json({error:'Classroom temporarily unavailable. Try again shortly.'});
 });
 return app;
}
