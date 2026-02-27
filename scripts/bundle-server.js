const fs = require('fs');
const path = require('path');

// Determine the bundle directory based on build type
const buildType = process.argv[2] || 'debug'; // 'debug' or 'release'
const bundleBase = path.join(__dirname, '..', 'src-tauri', 'target', buildType);

// Find the bundle directory (it's in bundle/nsis or bundle/msi)
const bundleDir = path.join(bundleBase, 'bundle');

if (!fs.existsSync(bundleDir)) {
    console.error('Bundle directory not found:', bundleDir);
    process.exit(1);
}

// Find the actual app directory within the bundle
// For NSIS, it's typically in a temp extraction location, so we'll target the resources
const resourcesDir = path.join(bundleBase, '_up_');

// If _up_ doesn't exist, try to find it in the bundle structure
let targetDir = resourcesDir;
if (!fs.existsSync(targetDir)) {
    // Try to find where Tauri puts resources
    // Usually it's in the same directory as the executable
    targetDir = bundleBase;
}

const serverDistSource = path.join(__dirname, '..', 'server-dist');
const serverDistDest = path.join(targetDir, 'server-dist');

console.log('Copying server-dist to bundle...');
console.log('Source:', serverDistSource);
console.log('Destination:', serverDistDest);

if (!fs.existsSync(serverDistSource)) {
    console.error('server-dist source directory not found!');
    process.exit(1);
}

// Create destination if it doesn't exist
if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
}

// Copy server-dist
if (fs.existsSync(serverDistDest)) {
    fs.rmSync(serverDistDest, { recursive: true, force: true });
}

fs.cpSync(serverDistSource, serverDistDest, { recursive: true });

console.log('Server files bundled successfully!');
