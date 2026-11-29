import { attachCardTilt } from './card-tilt.js';

const PORTRAIT_SRC = 'bg.jpg';

const SILHOUETTE_SVG = [
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 140'>",
  '<defs>',
  "<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>",
  "<stop offset='0%' stop-color='#fff3c9'/><stop offset='56%' stop-color='#e8c36b'/><stop offset='100%' stop-color='#8f5b10'/>",
  '</linearGradient>',
  "<radialGradient id='b' cx='50%' cy='35%' r='75%'>",
  "<stop offset='0%' stop-color='#731417'/><stop offset='100%' stop-color='#260507'/>",
  '</radialGradient>',
  '</defs>',
  "<rect width='120' height='140' rx='10' fill='url(#b)'/>",
  "<circle cx='60' cy='68' r='42' fill='#ffffff0d'/>",
  "<path fill='url(#g)' d='M60 18c16 0 30 10 35 24 4 1 8 5 8 11 0 5-2 9-6 11 1 3 2 7 2 10 0 9-4 18-11 25 14 6 24 17 28 33H4c4-16 14-27 28-33-7-7-11-16-11-25 0-3 1-7 2-10-4-2-6-6-6-11 0-6 4-10 8-11 5-14 19-24 35-24z'/>",
  '</svg>',
].join('');

const SILHOUETTE_SRC = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(SILHOUETTE_SVG)}`;

const TIER_KEY_MAP = {
  poem: 'tierPoem',
  original: 'tierOriginal',
  digest: 'tierDigest',
};

const CORNER_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M2 14V2h12M6 10V6h4M2 6h4M6 2v4" />
  </svg>
`;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getQuoteSizeClass(text, htmlLang) {
  const len = (text || '').length;
  const isLatin = ['en', 'fr', 'de'].includes(htmlLang);

  if (isLatin) {
    if (len <= 55) return 'qt--xl';
    if (len <= 95) return 'qt--lg';
    if (len <= 145) return 'qt--md';
    if (len <= 210) return 'qt--sm';
    return 'qt--xs';
  }

  if (len <= 18) return 'qt--xl';
  if (len <= 32) return 'qt--lg';
  if (len <= 52) return 'qt--md';
  if (len <= 85) return 'qt--sm';
  return 'qt--xs';
}

function buildCornerOrnaments() {
  return ['tl', 'tr', 'bl', 'br']
    .map((pos) => `<span class="corner-ornament corner-ornament--${pos}" aria-hidden="true">${CORNER_SVG}</span>`)
    .join('');
}

/**
 * Populate portrait frames in a container with `bg.jpg` and an automatic SVG fallback.
 *
 * @param {ParentNode} root
 * @param {(key: string, params?: Record<string, unknown>) => string} t
 */
export function fillPortraitSlots(root, t) {
  root.querySelectorAll('.card-portrait-inner').forEach((slot) => {
    const existing = slot.querySelector('img');
    if (existing) {
      existing.alt = existing.dataset.fallback === 'true' ? t('silhouetteAlt') : t('portraitAlt');
      return;
    }

    const img = document.createElement('img');
    img.src = PORTRAIT_SRC;
    img.alt = t('portraitAlt');
    img.draggable = false;
    img.addEventListener(
      'error',
      () => {
        const fallback = document.createElement('img');
        fallback.src = SILHOUETTE_SRC;
        fallback.alt = t('silhouetteAlt');
        fallback.draggable = false;
        fallback.dataset.fallback = 'true';
        slot.replaceChildren(fallback);
      },
      { once: true }
    );
    slot.replaceChildren(img);
  });
}

/**
 * Create a collector card DOM element with 4-layer 3D structure (slot -> tilt -> flipper -> faces).
 *
 * @param {{
 *   quoteData: { q: string, s: string, e: string },
 *   meta: { index: number, tier: string, year: string, cardNo: string },
 *   isNew?: boolean,
 *   isDaily?: boolean,
 *   t: (key: string, params?: Record<string, unknown>) => string,
 *   htmlLang: string,
 *   onSelect: (index: number) => void
 * }} config
 * @returns {HTMLDivElement}
 */
export function buildCardElement({ quoteData, meta, isNew = false, isDaily = false, t, htmlLang, onSelect }) {
  const slot = document.createElement('div');
  slot.className = 'card-slot';
  slot.tabIndex = 0;
  slot.lang = htmlLang;
  slot.dataset.quoteIndex = String(meta.index);
  slot.dataset.tier = meta.tier;
  slot.dataset.isNew = isNew ? '1' : '0';
  slot.dataset.isDaily = isDaily ? '1' : '0';
  slot.setAttribute('role', 'button');
  slot.setAttribute('aria-label', t('cardAriaLabel', { quote: quoteData.q }));

  const badgeHtml = [
    isDaily ? `<span class="cf-badge cf-badge--daily" data-role="badge-daily">${escapeHtml(t('badgeDaily'))}</span>` : '',
    isNew ? `<span class="cf-badge cf-badge--new" data-role="badge-new">${escapeHtml(t('badgeNew'))}</span>` : '',
  ].join('');

  const sizeClass = getQuoteSizeClass(quoteData.q, htmlLang);
  const tierLabel = t(TIER_KEY_MAP[meta.tier] || 'tierOriginal');

  slot.innerHTML = `
    <div class="card-tilt">
      <div class="card-flipper">
        <div class="card-face card-back">
          <div class="card-back-pattern" aria-hidden="true"></div>
          ${buildCornerOrnaments()}
          <div class="card-foil" aria-hidden="true"></div>
          <div class="card-glare" aria-hidden="true"></div>
          <span class="card-back-stars" aria-hidden="true">★ ★ ★ ★ ★</span>
          <div class="card-portrait-frame">
            <div class="card-portrait-inner"></div>
          </div>
          <span class="card-back-name" data-role="deck-name">${escapeHtml(t('deckName'))}</span>
          <span class="card-back-series" data-role="deck-series">— ${escapeHtml(t('deckSeries'))} —</span>
        </div>
        <div class="card-face card-front">
          ${buildCornerOrnaments()}
          <div class="card-foil" aria-hidden="true"></div>
          <div class="card-glare" aria-hidden="true"></div>
          <div class="cf-head">
            <span class="cf-tier" data-role="tier-label">${escapeHtml(tierLabel)}</span>
            <span class="cf-meta-right">
              ${badgeHtml}
              <span data-role="card-no">${escapeHtml(meta.cardNo)}</span>
              ${meta.year ? `<span data-role="card-year">· ${escapeHtml(meta.year)}</span>` : ''}
            </span>
          </div>
          <div class="cf-body">
            <div class="cf-quote-mark" aria-hidden="true">❝</div>
            <div class="qt ${sizeClass}" data-role="quote-text">${escapeHtml(quoteData.q)}</div>
            <div class="cf-quote-mark cf-quote-mark--end" aria-hidden="true">❞</div>
          </div>
          <div class="cf-foot">
            <div class="cf-source-row">
              <div class="qs" data-role="quote-source">${escapeHtml(`${t('sourceLabel')}: ${quoteData.s}`)}</div>
              <span class="seal-stamp" data-role="seal-text">${escapeHtml(t('sealText'))}</span>
            </div>
            <div class="tap-hint" data-role="tap-hint">${escapeHtml(t('tapHint'))}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  fillPortraitSlots(slot, t);

  const tiltEl = slot.querySelector('.card-tilt');
  const detachTilt = attachCardTilt(tiltEl);
  slot._cleanupTilt = detachTilt;

  slot.addEventListener('click', () => onSelect(meta.index));
  slot.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(meta.index);
    }
  });

  return slot;
}

/**
 * Update an already-rendered card DOM node when the UI locale changes.
 *
 * @param {HTMLElement} slot
 * @param {{ q: string, s: string, e: string }} quoteData
 * @param {{ index: number, tier: string, year: string, cardNo: string }} meta
 * @param {(key: string, params?: Record<string, unknown>) => string} t
 * @param {string} htmlLang
 */
export function updateCardLocale(slot, quoteData, meta, t, htmlLang) {
  slot.lang = htmlLang;
  slot.setAttribute('aria-label', t('cardAriaLabel', { quote: quoteData.q }));

  const deckName = slot.querySelector('[data-role="deck-name"]');
  const deckSeries = slot.querySelector('[data-role="deck-series"]');
  const tierEl = slot.querySelector('[data-role="tier-label"]');
  const quoteEl = slot.querySelector('[data-role="quote-text"]');
  const sourceEl = slot.querySelector('[data-role="quote-source"]');
  const sealEl = slot.querySelector('[data-role="seal-text"]');
  const tapEl = slot.querySelector('[data-role="tap-hint"]');
  const newBadge = slot.querySelector('[data-role="badge-new"]');
  const dailyBadge = slot.querySelector('[data-role="badge-daily"]');

  if (deckName) deckName.textContent = t('deckName');
  if (deckSeries) deckSeries.textContent = `— ${t('deckSeries')} —`;
  if (tierEl) tierEl.textContent = t(TIER_KEY_MAP[meta.tier] || 'tierOriginal');
  if (quoteEl) {
    quoteEl.textContent = quoteData.q;
    quoteEl.className = `qt ${getQuoteSizeClass(quoteData.q, htmlLang)}`;
  }
  if (sourceEl) sourceEl.textContent = `${t('sourceLabel')}: ${quoteData.s}`;
  if (sealEl) sealEl.textContent = t('sealText');
  if (tapEl) tapEl.textContent = t('tapHint');
  if (newBadge) newBadge.textContent = t('badgeNew');
  if (dailyBadge) dailyBadge.textContent = t('badgeDaily');

  fillPortraitSlots(slot, t);
}

export function buildStaticDeckMarkup(t) {
  return `
    <div class="deck-aura" aria-hidden="true"></div>
    ${[0, 1, 2]
      .map(
        () => `
        <div class="deck-card card-face card-back" aria-hidden="true">
          <div class="card-back-pattern"></div>
          ${buildCornerOrnaments()}
          <span class="card-back-stars">★ ★ ★ ★ ★</span>
          <div class="card-portrait-frame">
            <div class="card-portrait-inner"></div>
          </div>
          <span class="card-back-name" data-role="deck-name">${escapeHtml(t('deckName'))}</span>
          <span class="card-back-series" data-role="deck-series">— ${escapeHtml(t('deckSeries'))} —</span>
        </div>`
      )
      .join('')}
    <span class="deck-hint" id="deckHint">${escapeHtml(t('deckHint'))}</span>
  `;
}
