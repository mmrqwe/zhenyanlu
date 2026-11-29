const KEYS = {
  collected: 'zhenyanlu:collected:v1',
  history: 'zhenyanlu:history:v1',
  muted: 'zhenyanlu:muted:v1',
  dailyDate: 'zhenyanlu:daily-date:v1',
};

const MAX_HISTORY = 12;

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Return the set of collected quote indices persisted in localStorage.
 *
 * @returns {Set<number>}
 */
export function getCollectedSet() {
  const arr = readJson(KEYS.collected, []);
  if (!Array.isArray(arr)) {
    return new Set();
  }
  return new Set(arr.filter((n) => Number.isInteger(n) && n >= 0));
}

/**
 * Mark a quote index as collected and report whether it is newly unlocked.
 *
 * @param {number} index
 * @returns {boolean} True if this index was not previously collected.
 */
export function markCollected(index) {
  const set = getCollectedSet();
  const isNew = !set.has(index);
  if (isNew) {
    set.add(index);
    writeJson(KEYS.collected, [...set]);
  }
  return isNew;
}

/**
 * Return recent drawn quote indices (most recent last).
 *
 * @returns {number[]}
 */
export function getHistory() {
  const arr = readJson(KEYS.history, []);
  return Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n) && n >= 0) : [];
}

/**
 * Push a quote index to recent draw history without adjacent duplicates.
 *
 * @param {number} index
 * @returns {number[]}
 */
export function pushHistory(index) {
  const list = getHistory().filter((item) => item !== index);
  list.push(index);
  const trimmed = list.slice(-MAX_HISTORY);
  writeJson(KEYS.history, trimmed);
  return trimmed;
}

/**
 * Read sound mute preference.
 *
 * @returns {boolean}
 */
export function getSoundMuted() {
  try {
    return window.localStorage.getItem(KEYS.muted) === '1';
  } catch {
    return false;
  }
}

/**
 * Persist sound mute preference.
 *
 * @param {boolean} muted
 */
export function setSoundMuted(muted) {
  try {
    window.localStorage.setItem(KEYS.muted, muted ? '1' : '0');
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Compute a deterministic daily quote index for the local calendar day via FNV-1a hash.
 *
 * @param {number} totalCount
 * @returns {number}
 */
export function getDailyQuoteIndex(totalCount) {
  if (!totalCount || totalCount <= 0) {
    return 0;
  }
  const dateStr = `zhenyanlu-${getTodayKey()}`;
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i += 1) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % totalCount;
}

/**
 * Check whether the user has already drawn today's daily card.
 *
 * @returns {boolean}
 */
export function hasDrawnDailyToday() {
  try {
    return window.localStorage.getItem(KEYS.dailyDate) === getTodayKey();
  } catch {
    return false;
  }
}

/**
 * Mark today's daily card as drawn.
 */
export function markDailyDrawnToday() {
  try {
    window.localStorage.setItem(KEYS.dailyDate, getTodayKey());
  } catch {
    // Ignore storage access errors.
  }
}
