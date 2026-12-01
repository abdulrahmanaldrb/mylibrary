/**
 * Lightweight ImageKit Authentication Endpoint Examples
 * -----------------------------------------------------
 * ImageKit client-side uploads require a short-lived HMAC-SHA1 signature
 * generated on a trusted backend using your ImageKit PRIVATE KEY.
 * Never expose IMAGEKIT_PRIVATE_KEY in your Vite frontend (.env).
 *
 * Option A: Firebase Cloud Functions (Gen 2)
 * Option B: Standalone Node.js / Express / Vercel Serverless Function
 */

import crypto from 'node:crypto';

/**
 * Generates ImageKit authentication parameters { token, expire, signature }.
 * @param {string} privateKey - Your ImageKit private_... key
 * @returns {{ token: string, expire: number, signature: string }}
 */
export function createImageKitAuthParams(privateKey) {
  if (!privateKey) {
    throw new Error('IMAGEKIT_PRIVATE_KEY is missing.');
  }
  const token = crypto.randomUUID();
  // Expire within 30 minutes (ImageKit requires < 1 hour in the future)
  const expire = Math.floor(Date.now() / 1000) + 1800;
  const signature = crypto
    .createHmac('sha1', privateKey)
    .update(token + expire)
    .digest('hex');

  return { token, expire, signature };
}

/* ============================================================================
 * OPTION A: Firebase Cloud Functions (v2) - functions/index.js
 * ============================================================================
 *
 * import { onRequest } from 'firebase-functions/v2/https';
 * import { defineSecret } from 'firebase-functions/params';
 * import { initializeApp } from 'firebase-admin/app';
 * import { getAuth } from 'firebase-admin/auth';
 * import crypto from 'node:crypto';
 *
 * initializeApp();
 * const imagekitPrivateKey = defineSecret('IMAGEKIT_PRIVATE_KEY');
 *
 * export const imagekitAuth = onRequest(
 *   { cors: true, secrets: [imagekitPrivateKey] },
 *   async (req, res) => {
 *     try {
 *       // Optional: verify Firebase ID token sent in Authorization: Bearer <token>
 *       const authHeader = req.headers.authorization || '';
 *       if (authHeader.startsWith('Bearer ')) {
 *         const idToken = authHeader.slice(7);
 *         await getAuth().verifyIdToken(idToken);
 *       }
 *
 *       const token = crypto.randomUUID();
 *       const expire = Math.floor(Date.now() / 1000) + 1800;
 *       const signature = crypto
 *         .createHmac('sha1', imagekitPrivateKey.value())
 *         .update(token + expire)
 *         .digest('hex');
 *
 *       res.status(200).json({ token, expire, signature });
 *     } catch (err) {
 *       res.status(401).json({ error: 'Unauthorized', message: err.message });
 *     }
 *   }
 * );
 */

/* ============================================================================
 * OPTION B: Express / Node.js Microservice
 * ============================================================================
 *
 * import express from 'express';
 * import cors from 'cors';
 * import { createImageKitAuthParams } from './imagekit-auth-function.js';
 *
 * const app = express();
 * app.use(cors());
 *
 * app.get('/api/imagekit-auth', (_req, res) => {
 *   const params = createImageKitAuthParams(process.env.IMAGEKIT_PRIVATE_KEY);
 *   res.json(params);
 * });
 *
 * app.listen(8787, () => console.log('ImageKit auth server listening on :8787'));
 */
