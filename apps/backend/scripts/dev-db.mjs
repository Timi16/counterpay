// Runs a local Postgres for development. Data is kept in apps/backend/.pgdata.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const databaseDir = fileURLToPath(new URL('../.pgdata', import.meta.url));
const isNew = !existsSync(databaseDir);
const postgres = new EmbeddedPostgres({
  databaseDir,
  port: 54329,
  user: 'postgres',
  password: 'postgres',
  persistent: true,
  onLog: () => {},
});
if (isNew) await postgres.initialise();
await postgres.start();
if (isNew) await postgres.createDatabase('counterpay');
console.log('Postgres is ready at postgres://postgres:postgres@127.0.0.1:54329/counterpay');
const stop = async () => {
  await postgres.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
