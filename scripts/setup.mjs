import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if(Number(process.versions.node.split('.')[0])!==24){console.error('Install Node.js 24 LTS first.');process.exit(1)}
if(existsSync('.env')){console.log('Existing configuration kept.');process.exit(0)}
const password=randomBytes(18).toString('base64url');
writeFileSync('.env',`ADMIN_EMAIL=aboodnjoum2000@gmail.com\nADMIN_NAME="عبد الرحمن نجوم"\nADMIN_PASSWORD=${password}\nPORT=8080\nAPP_ORIGIN=http://localhost:8080\nPUBLIC_VIEWING=true\nNODE_ENV=development\nDATA_DIR=./data\n`,{mode:0o600});
console.log('Configuration created. Initial administrator email: aboodnjoum2000@gmail.com');
console.log(`Initial password: ${password}`);
console.log('Keep the password privately, then change it inside the app after signing in.');
