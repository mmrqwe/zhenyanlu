const POEM_INDICES = new Set([
  17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 34, 35, 36, 37, 190,
]);

const DIGEST_START = 47;
const DIGEST_END = 179;
const YEAR_PATTERN = /19\d\d/g;

/**
 * Determine card tier, publication year, and formatted card number for a quote.
 *
 * @param {number} index - Zero-based quote index.
 * @param {string} [sourceText=''] - Localized source citation string.
 * @returns {{ index: number, tier: 'poem' | 'original' | 'digest', year: string, cardNo: string }}
 */
export function getQuoteMeta(index, sourceText = '') {
  let tier = 'original';
  if (POEM_INDICES.has(index)) {
    tier = 'poem';
  } else if (index >= DIGEST_START && index <= DIGEST_END) {
    tier = 'digest';
  }

  const yearMatches = typeof sourceText === 'string' ? sourceText.match(YEAR_PATTERN) : null;
  const year = yearMatches ? yearMatches[yearMatches.length - 1] : '';

  return {
    index,
    tier,
    year,
    cardNo: formatCardNo(index),
  };
}

/**
 * Format a zero-based quote index into a three-digit collector card number.
 *
 * @param {number} index - Zero-based quote index.
 * @returns {string}
 */
export function formatCardNo(index) {
  return `#${String(index + 1).padStart(3, '0')}`;
}
