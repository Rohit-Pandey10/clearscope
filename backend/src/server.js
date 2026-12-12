import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './bootstrap.js';

const here = dirname(fileURLToPath(import.meta.url));
// Support both backend/.env and repo-root .env without overriding shell variables.
dotenv.config({ path: resolve(here, '../.env') });
dotenv.config({ path: resolve(here, '../../.env') });

const env = process.env;
const distDir = resolve(here, '../../frontend/dist');
const staticDir = env.SERVE_STATIC !== 'false' && existsSync(distDir) ? distDir : '';
const port = Number(env.PORT) || 3000;

const app = await buildApp({ env, staticDir });
app.listen(port, '0.0.0.0', () => {
  console.log(`ClearScope API on :${port}${staticDir ? ' (serving frontend/dist)' : ''}`);
});
