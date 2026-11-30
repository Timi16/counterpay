// Starts everything for local use: Postgres, migrations, API, worker and website.
// pnpm build && pnpm start
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const envFile = at('apps/backend/.env');
if (!existsSync(envFile)) {
  const example = readFileSync(at('apps/backend/.env.example'), 'utf8');
  writeFileSync(envFile, example.replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${randomBytes(32).toString('hex')}`));
  console.log('Wrote apps/backend/.env with a new login secret.');
}

const children = [];
let stopping = false;
const stop = (code) => {
  if (stopping) return;
  stopping = true;
  // Postgres goes last.
  for (const child of children.slice(1)) child.kill('SIGTERM');
  setTimeout(() => children[0]?.kill('SIGTERM'), 1500);
  setTimeout(() => process.exit(code), 4000);
};
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

function run(name, dir, args) {
  const child = spawn(process.execPath, args, { cwd: at(dir), stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (data) => process.stdout.write(String(data).replace(/^(?=.)/gm, `${name.padEnd(7)} `)));
  }
  return child;
}
const says = (child, text) =>
  new Promise((resolve, reject) => {
    child.stdout.on('data', (data) => String(data).includes(text) && resolve());
    child.once('exit', (code) => reject(new Error(`stopped with code ${code}`)));
  });
const ends = (child) =>
  new Promise((resolve, reject) => child.once('exit', (code) => (code ? reject(new Error(`failed with code ${code}`)) : resolve())));

try {
  await says(run('db', 'apps/backend', ['scripts/dev-db.mjs']), 'ready');
  await ends(run('migrate', 'apps/backend', ['dist/migrate.js']));
  for (const [name, dir, args] of [
    ['api', 'apps/backend', ['dist/main.js']],
    ['worker', 'apps/backend', ['dist/worker.js']],
    ['web', 'apps/web', ['node_modules/next/dist/bin/next', 'start', '-p', '3000']],
  ]) {
    run(name, dir, args).once('exit', (code) => {
      if (!stopping) console.error(`${name} stopped with code ${code}.`);
      stop(1);
    });
  }
  console.log('\nCounterPay is starting at http://localhost:3000\n');
} catch (error) {
  console.error('Could not start:', error.message);
  stop(1);
}
