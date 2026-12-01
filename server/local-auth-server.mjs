/**
 * Zero-dependency local ImageKit auth server for development.
 * Reads IMAGEKIT_PRIVATE_KEY from environment or `.env.server` in project root.
 * Run with: npm run auth-server
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImageKitAuthParams } from './imagekit-auth-function.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.resolve(__dirname, '..', '.env.server');

function loadServerEnv() {
  if (!fs.existsSync(serverEnvPath)) return {};
  const result = {};
  const lines = fs.readFileSync(serverEnvPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    result[key] = val;
  }
  return result;
}

const fileEnv = loadServerEnv();
const PORT = Number(process.env.PORT || fileEnv.PORT || 8787);
const PRIVATE_KEY =
  process.env.IMAGEKIT_PRIVATE_KEY || fileEnv.IMAGEKIT_PRIVATE_KEY || '';

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url?.startsWith('/api/imagekit-auth')) {
    if (!PRIVATE_KEY) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'IMAGEKIT_PRIVATE_KEY is missing in environment and .env.server.',
        })
      );
      return;
    }

    try {
      const params = createImageKitAuthParams(PRIVATE_KEY);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(params));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(
    `Local ImageKit auth server running at http://localhost:${PORT}/api/imagekit-auth`
  );
});
