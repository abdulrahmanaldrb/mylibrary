const COLOR_PALETTE = [
  { nameAr: 'أحمر', nameEn: 'Red', rgb: [220, 38, 38] },
  { nameAr: 'وردي', nameEn: 'Pink', rgb: [236, 72, 153] },
  { nameAr: 'برتقالي', nameEn: 'Orange', rgb: [249, 115, 22] },
  { nameAr: 'أصفر', nameEn: 'Yellow', rgb: [250, 204, 21] },
  { nameAr: 'أخضر فاتح', nameEn: 'Light Green', rgb: [132, 204, 22] },
  { nameAr: 'أخضر', nameEn: 'Green', rgb: [22, 163, 74] },
  { nameAr: 'تركواز', nameEn: 'Teal', rgb: [20, 184, 166] },
  { nameAr: 'أزرق سماوي', nameEn: 'Sky Blue', rgb: [56, 189, 248] },
  { nameAr: 'أزرق', nameEn: 'Blue', rgb: [37, 99, 235] },
  { nameAr: 'بنفسجي', nameEn: 'Purple', rgb: [147, 51, 234] },
  { nameAr: 'بني', nameEn: 'Brown', rgb: [146, 64, 14] },
  { nameAr: 'بيج / لحمي', nameEn: 'Beige / Peach', rgb: [253, 213, 177] },
  { nameAr: 'أبيض', nameEn: 'White', rgb: [255, 255, 255] },
  { nameAr: 'رمادي', nameEn: 'Gray', rgb: [148, 163, 184] },
  { nameAr: 'أسود', nameEn: 'Black', rgb: [15, 23, 42] },
];

/**
 * Converts RGB values to a #RRGGBB hex string.
 */
export function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Finds the nearest kid-friendly color name in Arabic and English for a sampled RGB pixel.
 */
export function getClosestColorInfo(r, g, b) {
  let closest = COLOR_PALETTE[0];
  let bestDist = Infinity;

  for (const entry of COLOR_PALETTE) {
    const dr = r - entry.rgb[0];
    const dg = g - entry.rgb[1];
    const db = b - entry.rgb[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      closest = entry;
    }
  }

  return {
    hex: rgbToHex(r, g, b),
    nameAr: closest.nameAr,
    nameEn: closest.nameEn,
  };
}
