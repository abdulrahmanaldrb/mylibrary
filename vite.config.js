import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { createImageKitAuthParams } from './server/imagekit-auth-function.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readPrivateKeyFromServerEnv() {
  if (process.env.IMAGEKIT_PRIVATE_KEY) {
    return process.env.IMAGEKIT_PRIVATE_KEY;
  }
  const serverEnvPath = path.resolve(__dirname, '.env.server');
  if (!fs.existsSync(serverEnvPath)) return '';
  const match = fs
    .readFileSync(serverEnvPath, 'utf8')
    .match(/^IMAGEKIT_PRIVATE_KEY=(.+)$/m);
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
}

function imagekitDevAuthPlugin() {
  const middleware = (req, res, next) => {
    if (!req.url?.startsWith('/api/imagekit-auth')) {
      return next();
    }
    const privateKey = readPrivateKeyFromServerEnv();
    if (!privateKey) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: 'IMAGEKIT_PRIVATE_KEY is missing in .env.server',
        })
      );
      return;
    }
    const params = createImageKitAuthParams(privateKey);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(params));
  };

  return {
    name: 'imagekit-local-auth-middleware',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), imagekitDevAuthPlugin()],
});
