import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
const origin=process.env.RENDER_API_URL?.trim().replace(/\/$/,'')||'';
if(origin){
 const api=new URL(origin);
 if(api.origin!==origin||!(api.protocol==='https:'||api.hostname==='127.0.0.1'&&!process.env.NETLIFY))
   throw Error('RENDER_API_URL must be the HTTPS origin of the Render web service.');
}
const root=new URL('./',import.meta.url);
const from=p=>new URL(p,root);
const dest=from(origin.startsWith('http://127.0.0.1')?'dev-dist/':'dist/');
await mkdir(dest,{recursive:true});
const source=await readFile(from('../SheetSprout.html'),'utf8');
for(const key of ['hosted','solo','classroomLink']){
 if(!source.includes(`const ${key}=false;`))throw Error('Missing mode flag '+key);
}
const practice=source.replace('const solo=false;', 'const solo=true;')
  .replace('const classroomLink=false;',`const classroomLink=${Boolean(origin)};`);
await mkdir(new URL('practice/',dest),{recursive:true});
await writeFile(new URL('practice/index.html',dest),practice);
const markup=source.replace('const hosted=false;', 'const hosted=true;')
  .replace('</head>','<link rel="stylesheet" href="/account.css"></head>')
  .replace('<body>','<body class="signingIn"><div id="entry" aria-live="polite"><div class="loading">Opening SheetSprout…</div></div>')
  .replace('<script>','<script src="/account.js"></script>\n<script>');
await writeFile(new URL('index.html',dest),origin?markup:practice);
await copyFile(from('account.css'),new URL('account.css',dest));
await build({entryPoints:[fileURLToPath(from('account.mjs'))],bundle:true,minify:true,platform:'browser',target:'es2022',outfile:fileURLToPath(new URL('account.js',dest)),define:{SHEET_API:JSON.stringify(origin)}});
console.log('Built SheetSprout in '+fileURLToPath(dest)+(origin?'':'. Set RENDER_API_URL to connect the classroom.'));
