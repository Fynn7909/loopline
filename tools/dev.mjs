// Startet Spielserver und Vite zusammen.
import { spawn } from 'node:child_process';
const kids = [spawn('node', ['--watch', 'server/index.ts'], { stdio: 'inherit' }), spawn('node', ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' })];
const stop = () => { kids.forEach(k => k.kill()); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop); kids.forEach(k => k.on('exit', stop));
