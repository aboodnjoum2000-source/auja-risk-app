import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
rmSync('dist/assets',{recursive:true,force:true});
const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--configLoader','native'],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
const files=readdirSync('dist',{recursive:true}).filter(f=>!f.endsWith('sw.js')&&/\.(js|css|html|svg|png|webmanifest)$/.test(f)).map(f=>'/'+f.replaceAll('\\','/'));
const version=createHash('sha256').update(readFileSync('dist/index.html')).digest('hex').slice(0,12);
const sw=readFileSync('public/sw.js','utf8').replace('__VERSION__',version).replace('__ASSETS__',JSON.stringify(files));writeFileSync('dist/sw.js',sw);
