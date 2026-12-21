import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
// Use the same formula engine in standalone practice and server-side marking.
const html=readFileSync(new URL('../SheetSprout.html',import.meta.url),'utf8');
const engine=html.split('<script>')[1]?.split('const paths={')[0];
if(!engine?.includes('function updateRecord(')||engine.includes('document.'))throw Error('Check the shared rules in SheetSprout.html');
mkdirSync(new URL('generated/',import.meta.url),{recursive:true});
writeFileSync(new URL('generated/rules.mjs',import.meta.url),engine+'\nexport {updateRecord,learnerRecord,cleanText,setup,cases,projectBook,translate};\n');
