import QRCode from 'qrcode';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

/**
 * Constructs the exact viewer URL encoded inside each printed QR code.
 * Format: https://<domain>/view?book=<bookSlug>&page=<pageNumber>
 * @param {string} baseOrigin
 * @param {string} bookSlug
 * @param {number} pageNumber
 * @returns {string}
 */
export function buildViewerUrl(baseOrigin, bookSlug, pageNumber) {
  const cleanOrigin = String(baseOrigin || window.location.origin).replace(/\/+$/, '');
  const params = new URLSearchParams({
    book: String(bookSlug || ''),
    page: String(pageNumber),
  });
  return `${cleanOrigin}/view?${params.toString()}`;
}

/**
 * Formats a clean padded page label such as "P.01" or "page-01".
 * @param {number} pageNumber
 * @param {string} [prefix]
 * @returns {string}
 */
export function formatPageCode(pageNumber, prefix = 'P.') {
  const padded = String(pageNumber).padStart(2, '0');
  return `${prefix}${padded}`;
}

/**
 * Renders a crisp high-DPI PNG QR code (with optional bottom label) as a Data URL.
 * @param {{
 *   url: string,
 *   size?: number,
 *   errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H',
 *   label?: string,
 *   darkColor?: string,
 *   lightColor?: string,
 * }} options
 * @returns {Promise<string>}
 */
export async function generateQrPngDataUrl({
  url,
  size = 512,
  errorCorrectionLevel = 'H',
  label = '',
  darkColor = '#0F172A',
  lightColor = '#FFFFFF',
}) {
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: size,
    margin: 2,
    errorCorrectionLevel,
    color: {
      dark: darkColor,
      light: lightColor,
    },
  });

  if (!label) {
    return qrCanvas.toDataURL('image/png');
  }

  const labelHeight = Math.round(size * 0.14);
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = size;
  finalCanvas.height = size + labelHeight;

  const ctx = finalCanvas.getContext('2d');
  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
  ctx.drawImage(qrCanvas, 0, 0);

  ctx.fillStyle = darkColor;
  const fontSize = Math.max(14, Math.round(size * 0.08));
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Cairo", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, finalCanvas.width / 2, size + labelHeight * 0.38);

  return finalCanvas.toDataURL('image/png');
}

/**
 * Generates an SVG string for a QR code with optional bottom label.
 * @param {{
 *   url: string,
 *   size?: number,
 *   errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H',
 *   label?: string,
 *   darkColor?: string,
 *   lightColor?: string,
 * }} options
 * @returns {Promise<string>}
 */
export async function generateQrSvgString({
  url,
  size = 512,
  errorCorrectionLevel = 'H',
  label = '',
  darkColor = '#0F172A',
  lightColor = '#FFFFFF',
}) {
  const rawSvg = await QRCode.toString(url, {
    type: 'svg',
    width: size,
    margin: 2,
    errorCorrectionLevel,
    color: {
      dark: darkColor,
      light: lightColor,
    },
  });

  if (!label) return rawSvg;

  // Parse viewBox dimensions to cleanly append a vector text footer
  const viewBoxMatch = rawSvg.match(/viewBox="0 0 (\d+) (\d+)"/);
  const vbWidth = viewBoxMatch ? Number(viewBoxMatch[1]) : 45;
  const vbHeight = viewBoxMatch ? Number(viewBoxMatch[2]) : 45;
  const extraVbHeight = Math.max(6, Math.round(vbHeight * 0.14));
  const totalVbHeight = vbHeight + extraVbHeight;
  const displayExtraHeight = Math.round(size * 0.14);

  const safeLabel = String(label)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return rawSvg
    .replace(/width="[^"]*"/, `width="${size}"`)
    .replace(/height="[^"]*"/, `height="${size + displayExtraHeight}"`)
    .replace(
      /viewBox="0 0 \d+ \d+"/,
      `viewBox="0 0 ${vbWidth} ${totalVbHeight}"`
    )
    .replace(
      '</svg>',
      `<rect x="0" y="${vbHeight}" width="${vbWidth}" height="${extraVbHeight}" fill="${lightColor}" />` +
        `<text x="${vbWidth / 2}" y="${vbHeight + extraVbHeight * 0.55}" ` +
        `text-anchor="middle" dominant-baseline="middle" fill="${darkColor}" ` +
        `font-family="Plus Jakarta Sans, Cairo, sans-serif" font-weight="700" ` +
        `font-size="${(vbWidth * 0.085).toFixed(2)}">${safeLabel}</text></svg>`
    );
}

/**
 * Triggers browser download of a single PNG QR code.
 */
export async function downloadSingleQrPng(options, filename) {
  const dataUrl = await generateQrPngDataUrl(options);
  saveAs(dataUrl, filename);
}

/**
 * Triggers browser download of a single SVG QR code.
 */
export async function downloadSingleQrSvg(options, filename) {
  const svgString = await generateQrSvgString(options);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  saveAs(blob, filename);
}

/**
 * Generates QR codes for every page of a book and exports them as a clean ZIP archive
 * containing `page-01.png`, `page-02.png`, etc.
 * @param {{
 *   bookSlug: string,
 *   pages: Array<{ pageNumber: number, title?: string }>,
 *   baseOrigin: string,
 *   size?: number,
 *   errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H',
 *   includeLabel?: boolean,
 *   labelPrefix?: string,
 *   format?: 'png' | 'svg',
 *   onProgress?: (current: number, total: number) => void,
 * }} params
 */
export async function exportAllQrCodesAsZip({
  bookSlug,
  pages,
  baseOrigin,
  size = 512,
  errorCorrectionLevel = 'H',
  includeLabel = true,
  labelPrefix = 'P.',
  format = 'png',
  onProgress,
}) {
  const zip = new JSZip();
  const sortedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);

  for (let i = 0; i < sortedPages.length; i += 1) {
    const page = sortedPages[i];
    const url = buildViewerUrl(baseOrigin, bookSlug, page.pageNumber);
    const label = includeLabel ? formatPageCode(page.pageNumber, labelPrefix) : '';
    const paddedNum = String(page.pageNumber).padStart(2, '0');

    if (format === 'svg') {
      const svg = await generateQrSvgString({
        url,
        size,
        errorCorrectionLevel,
        label,
      });
      zip.file(`page-${paddedNum}.svg`, svg);
    } else {
      const dataUrl = await generateQrPngDataUrl({
        url,
        size,
        errorCorrectionLevel,
        label,
      });
      const base64Data = dataUrl.split(',')[1];
      zip.file(`page-${paddedNum}.png`, base64Data, { base64: true });
    }

    if (typeof onProgress === 'function') {
      onProgress(i + 1, sortedPages.length);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, `${bookSlug}-qr-codes.zip`);
}
