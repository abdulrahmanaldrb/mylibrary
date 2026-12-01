import { auth } from './firebase';

export const IMAGEKIT_CONFIG = {
  publicKey: import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY || '',
  urlEndpoint: (import.meta.env.VITE_IMAGEKIT_URL_ENDPOINT || '').replace(/\/+$/, ''),
  authEndpoint: import.meta.env.VITE_IMAGEKIT_AUTH_ENDPOINT || '',
  baseFolder: (import.meta.env.VITE_IMAGEKIT_BASE_FOLDER || '/Mylibrary').replace(/\/+$/, ''),
};

/**
 * Joins path segments onto the configured ImageKit base folder (e.g. `/Mylibrary/book-slug/pages`).
 * @param {...string} segments
 * @returns {string}
 */
export function buildImageKitFolder(...segments) {
  const cleanSegments = segments
    .map((s) => String(s || '').replace(/^\/+|\/+$/g, ''))
    .filter(Boolean);
  const root = IMAGEKIT_CONFIG.baseFolder.startsWith('/')
    ? IMAGEKIT_CONFIG.baseFolder
    : `/${IMAGEKIT_CONFIG.baseFolder}`;
  return [root, ...cleanSegments].join('/');
}

export const isImageKitConfigured = Boolean(
  IMAGEKIT_CONFIG.publicKey &&
    IMAGEKIT_CONFIG.urlEndpoint &&
    IMAGEKIT_CONFIG.authEndpoint
);

/**
 * Builds an optimized ImageKit CDN URL with `?tr=...` transformations.
 * Handles URLs that already contain query parameters or existing `tr=` directives.
 * @param {string} url
 * @param {{ width?: number, quality?: number, format?: string }} [options]
 * @returns {string}
 */
export function buildImageKitUrl(
  url,
  { width = 1080, quality = 85, format = 'auto' } = {}
) {
  if (!url) return '';
  // Skip transformation for non-ImageKit URLs (e.g., data URLs or external URLs)
  const isImageKitDomain =
    url.includes('ik.imagekit.io') ||
    (IMAGEKIT_CONFIG.urlEndpoint && url.startsWith(IMAGEKIT_CONFIG.urlEndpoint));

  if (!isImageKitDomain) return url;

  const trParts = [];
  if (width) trParts.push(`w-${width}`);
  if (quality) trParts.push(`q-${quality}`);
  if (format) trParts.push(`f-${format}`);
  const trValue = trParts.join(',');

  if (!trValue) return url;

  try {
    const parsed = new URL(url);
    parsed.searchParams.set('tr', trValue);
    return parsed.toString();
  } catch {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}tr=${trValue}`;
  }
}

/**
 * Fetches temporary upload signature parameters `{ token, expire, signature }`
 * from the configured ImageKit auth endpoint.
 * Sends the Firebase Auth ID token if an admin is signed in.
 * @param {string} [customAuthEndpoint]
 * @returns {Promise<{ token: string, expire: number | string, signature: string }>}
 */
export async function fetchImageKitAuth(customAuthEndpoint) {
  const endpoint = customAuthEndpoint || IMAGEKIT_CONFIG.authEndpoint;
  if (!endpoint) {
    throw new Error('VITE_IMAGEKIT_AUTH_ENDPOINT is not configured.');
  }

  const headers = {};
  if (auth?.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${idToken}`;
    } catch {
      // Proceed without token if auth token retrieval fails
    }
  }

  const response = await fetch(endpoint, { method: 'GET', headers });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`ImageKit auth failed (${response.status}): ${body || response.statusText}`);
  }

  const data = await response.json();
  if (!data?.token || !data?.expire || !data?.signature) {
    throw new Error('Invalid ImageKit auth payload: expected { token, expire, signature }.');
  }
  return data;
}

/**
 * Uploads an image file directly to ImageKit's Upload API v1 with progress reporting.
 * @param {{
 *   file: File,
 *   fileName?: string,
 *   folder?: string,
 *   onProgress?: (percent: number) => void,
 *   authEndpoint?: string,
 * }} params
 * @returns {Promise<{ url: string, fileId: string, name: string, width?: number, height?: number }>}
 */
export async function uploadToImageKit({
  file,
  fileName,
  folder = IMAGEKIT_CONFIG.baseFolder,
  onProgress,
  authEndpoint,
}) {
  if (!IMAGEKIT_CONFIG.publicKey) {
    throw new Error('VITE_IMAGEKIT_PUBLIC_KEY is not configured.');
  }

  const authParams = await fetchImageKitAuth(authEndpoint);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('fileName', fileName || file.name);
  formData.append('publicKey', IMAGEKIT_CONFIG.publicKey);
  formData.append('signature', authParams.signature);
  formData.append('expire', String(authParams.expire));
  formData.append('token', authParams.token);
  formData.append('folder', folder);
  formData.append('useUniqueFileName', 'true');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://upload.imagekit.io/api/v1/files/upload');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      try {
        const result = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && result.url) {
          resolve({
            url: result.url,
            fileId: result.fileId || '',
            name: result.name || file.name,
            width: result.width,
            height: result.height,
          });
        } else {
          reject(new Error(result.message || `Upload failed with status ${xhr.status}`));
        }
      } catch {
        reject(new Error(`Invalid response from ImageKit (${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading image to ImageKit.'));
    };

    xhr.send(formData);
  });
}
