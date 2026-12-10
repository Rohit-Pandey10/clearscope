import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const procs = [
  spawn(npm, ['-w', 'backend', 'run', 'dev'], { stdio: 'inherit' }),
  spawn(npm, ['-w', 'frontend', 'run', 'dev'], { stdio: 'inherit' }),
];

let closing = false;
function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  for (const p of procs) {
    if (!p.killed) p.kill('SIGTERM');
  }
  process.exit(code);
}

for (const p of procs) {
  p.on('exit', (code) => {
    if (!closing) shutdown(code ?? 0);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
