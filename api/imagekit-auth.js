import crypto from 'node:crypto';

/**
 * Vercel Serverless Function for ImageKit upload authentication.
 * Route: GET /api/imagekit-auth
 *
 * Requires `IMAGEKIT_PRIVATE_KEY` set in Vercel Project Settings -> Environment Variables
 * (without the `VITE_` prefix so it stays strictly on the server).
 */
export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    return res.status(500).json({
      error: 'IMAGEKIT_PRIVATE_KEY is not configured in Vercel Environment Variables.',
    });
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800;
  const signature = crypto
    .createHmac('sha1', privateKey)
    .update(token + expire)
    .digest('hex');

  return res.status(200).json({ token, expire, signature });
}
