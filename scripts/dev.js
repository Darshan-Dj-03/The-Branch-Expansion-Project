import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const vitePackage = require.resolve('vite/package.json');
const viteBin = resolve(dirname(vitePackage), 'bin', 'vite.js');
const processes = [
  spawn(process.execPath, ['--env-file-if-exists=.env', 'server/src/index.js'], { stdio: 'inherit', env: process.env }),
  spawn(process.execPath, [viteBin, '--configLoader', 'runner', '--host', '0.0.0.0'], { stdio: 'inherit', env: process.env }),
];

function stop() {
  for (const child of processes) child.kill('SIGINT');
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of processes) child.on('exit', (code) => {
  if (code && code !== 0) process.exitCode = code;
  stop();
});
