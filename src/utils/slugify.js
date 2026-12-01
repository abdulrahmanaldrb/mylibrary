const ARABIC_TO_LATIN = {
  أ: 'a',
  إ: 'e',
  آ: 'a',
  ا: 'a',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  ة: 'a',
  و: 'w',
  ي: 'y',
  ى: 'a',
  ئ: 'y',
  ؤ: 'w',
  ء: '',
};

/**
 * Generates a URL-friendly lowercase slug from English or Arabic titles.
 * @param {string} input
 * @returns {string}
 */
export function slugify(input = '') {
  const normalized = String(input)
    .trim()
    // Remove Arabic tashkeel/diacritics
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .split('')
    .map((ch) => ARABIC_TO_LATIN[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

  return normalized;
}

/**
 * Extracts a positive integer page number from a filename such as
 * "01.jpg", "page-12.png", or "hero_5.webp". Returns null if none found.
 * @param {string} filename
 * @returns {number | null}
 */
export function extractPageNumberFromFilename(filename = '') {
  const stem = String(filename).replace(/\.[^/.]+$/, '');
  // Prefer an exact integer stem first (e.g. "005" -> 5)
  if (/^\d+$/.test(stem.trim())) {
    const n = Number.parseInt(stem.trim(), 10);
    return n > 0 ? n : null;
  }
  const matches = stem.match(/\d+/g);
  if (!matches || matches.length === 0) return null;
  const parsed = Number.parseInt(matches[matches.length - 1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Formats a clean human title from an uploaded image filename.
 * @param {string} filename
 * @returns {string}
 */
export function titleFromFilename(filename = '') {
  const stem = String(filename)
    .replace(/\.[^/.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!stem || /^\d+$/.test(stem)) return '';
  return stem.replace(/\b\w/g, (c) => c.toUpperCase());
}
