import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

/** Builds a fresh SQLite database from the migrations before the tests run. */
export default function setup() {
  const dir = path.resolve(__dirname, '.tmp');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: `file:${path.join(dir, 'test.db')}` },
    stdio: 'inherit',
  });
}
