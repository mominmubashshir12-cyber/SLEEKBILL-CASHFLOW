const fs = require('fs');
const path = require('path');

const sourcePublic = path.join(__dirname, '..', 'public');
const destPublic = path.join(__dirname, '..', '.next', 'standalone', 'public');

const sourceStatic = path.join(__dirname, '..', '.next', 'static');
const destStatic = path.join(__dirname, '..', '.next', 'standalone', '.next', 'static');

console.log('Copying public folder...');
if (fs.existsSync(sourcePublic)) {
    fs.cpSync(sourcePublic, destPublic, { recursive: true });
}

console.log('Copying static folder...');
if (fs.existsSync(sourceStatic)) {
    fs.cpSync(sourceStatic, destStatic, { recursive: true });
}

const serverDist = path.join(__dirname, '..', 'server-dist');
console.log('Moving standalone to server-dist...');
if (fs.existsSync(serverDist)) {
    fs.rmSync(serverDist, { recursive: true, force: true });
}
// Copy .next/standalone to server-dist
const standaloneSource = path.join(__dirname, '..', '.next', 'standalone');
fs.cpSync(standaloneSource, serverDist, { recursive: true });

// Copy database to server-dist
console.log('Copying database...');
const dbSource = path.join(__dirname, '..', 'src-tauri', 'data', 'cashflow_new.db');
const dbDest = path.join(serverDist, 'cashflow_new.db');
if (fs.existsSync(dbSource)) {
    fs.copyFileSync(dbSource, dbDest);
}

console.log('Standalone build assembly complete.');
