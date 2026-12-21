import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { createApp } from './express.mjs';
function env(name){
 const v=process.env[name]?.trim();
 if(!v)throw new Error(`Missing ${name}. See the deployment instructions.`);
 return v;
}
function httpsOrigin(name){
 const url=new URL(env(name));
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
   throw Error(`Set ${name} to the site's HTTPS origin.`);
 return url.origin;
}
const origin=httpsOrigin('APP_ORIGIN'),url=httpsOrigin('SUPABASE_URL');
const publishableKey=env('SUPABASE_PUBLISHABLE_KEY');
if(!publishableKey.startsWith('sb_publishable_'))throw Error('Use the Supabase publishable key. Never use a secret key.');
const tutorId=env('TUTOR_USER_ID').toLowerCase();
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(tutorId))throw Error('Use the tutor UUID in Supabase Authentication.');
const connection=new URL(env('DATABASE_URL'));
if(!['postgres:','postgresql:'].includes(connection.protocol))throw Error('Use the Postgres connection URI.');
// Avoid connection-string options overriding certificate verification.
connection.search='';
const ca=process.env.SUPABASE_DB_CA?.replace(/\\n/g,'\n');
const db=new pg.Pool({connectionString:connection.href,ssl:{rejectUnauthorized:true,...(ca?{ca}:{})},max:4,connectionTimeoutMillis:12000,idleTimeoutMillis:20000});
db.on('error',err=>console.error('Postgres connection interrupted',err.code));
await db.query(readFileSync(new URL('schema.sql',import.meta.url),'utf8'));
const supabase=createClient(url,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
async function authenticate(token){
 const {data,error}=await supabase.auth.getUser(token);
 if(error&&error.status>=500)throw error;
 return error?null:data.user;
}
const app=createApp({db,authenticate,origin,tutorId,url,publishableKey,emailLinks:process.env.EMAIL_LINKS_ENABLED==='true'});
const server=app.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('SheetSprout API ready.'));
process.on('SIGTERM',()=>server.close(()=>db.end()));
