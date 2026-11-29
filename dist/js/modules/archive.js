import { getQuoteMeta } from '../data/quote-meta.js';
import { getQuoteByIndex, getQuoteCount } from '../data/quotes.js';

const TIER_KEY_MAP = {
  poem: 'tierPoem',
  original: 'tierOriginal',
  digest: 'tierDigest',
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Create and manage the Collector Archive drawer UI.
 *
 * @param {{
 *   overlayEl: HTMLElement,
 *   titleEl: HTMLElement,
 *   progressEl: HTMLElement,
 *   progressBarEl: HTMLElement,
 *   tabsEl: HTMLElement,
 *   searchInputEl: HTMLInputElement,
 *   gridEl: HTMLElement,
 *   emptyEl: HTMLElement,
 *   emptyTextEl: HTMLElement,
 *   clearBtnEl: HTMLButtonElement,
 *   closeBtnEl: HTMLButtonElement,
 *   getLocale: () => string,
 *   getCollectedSet: () => Set<number>,
 *   t: (key: string, params?: Record<string, unknown>) => string,
 *   onSelectCard: (index: number, filteredCollectedIndices: number[]) => void
 * }} config
 */
export function createArchiveController(config) {
  let activeFilter = 'all';
  let searchQuery = '';
  let isOpen = false;
  let searchTimer = 0;

  const FILTER_DEFS = [
    { id: 'all', key: 'filterAll' },
    { id: 'collected', key: 'filterCollected' },
    { id: 'poem', key: 'filterPoem' },
    { id: 'original', key: 'filterOriginal' },
    { id: 'digest', key: 'filterDigest' },
  ];

  function renderTabs() {
    config.tabsEl.innerHTML = FILTER_DEFS.map(
      ({ id, key }) =>
        `<button type="button" class="archive-tab${activeFilter === id ? ' is-active' : ''}" data-filter="${id}">${escapeHtml(
          config.t(key)
        )}</button>`
    ).join('');
  }

  function renderGrid() {
    const total = getQuoteCount();
    const collected = config.getCollectedSet();
    const locale = config.getLocale();
    const qLower = searchQuery.trim().toLowerCase();

    config.titleEl.textContent = config.t('archiveTitle');
    config.progressEl.textContent = config.t('archiveProgress', {
      collected: collected.size,
      total,
    });
    const percent = total > 0 ? (collected.size / total) * 100 : 0;
    config.progressBarEl.style.width = `${percent.toFixed(1)}%`;
    config.searchInputEl.placeholder = config.t('searchPlaceholder');
    config.emptyTextEl.textContent = config.t('emptySearch');
    config.clearBtnEl.textContent = config.t('clearFilters');
    config.closeBtnEl.setAttribute('aria-label', config.t('closeLabel'));

    const cards = [];
    const collectedFilteredIndices = [];

    for (let index = 0; index < total; index += 1) {
      const quoteData = getQuoteByIndex(locale, index);
      if (!quoteData) continue;
      const meta = getQuoteMeta(index, quoteData.s);
      const isCollected = collected.has(index);

      if (activeFilter === 'collected' && !isCollected) continue;
      if (['poem', 'original', 'digest'].includes(activeFilter) && meta.tier !== activeFilter) continue;

      if (qLower) {
        if (!isCollected) continue;
        const haystack = `${quoteData.q} ${quoteData.s} ${meta.year} ${meta.cardNo}`.toLowerCase();
        if (!haystack.includes(qLower)) continue;
      }

      if (isCollected) {
        collectedFilteredIndices.push(index);
        cards.push(`
          <button type="button" class="archive-card" data-index="${index}" data-tier="${meta.tier}">
            <div class="archive-card-top">
              <span class="archive-card-no">${escapeHtml(meta.cardNo)}</span>
              <span class="archive-card-tier">${escapeHtml(config.t(TIER_KEY_MAP[meta.tier]))}</span>
            </div>
            <div class="archive-card-quote">${escapeHtml(quoteData.q)}</div>
            <div class="archive-card-year">${escapeHtml(meta.year || '')}</div>
          </button>
        `);
      } else {
        cards.push(`
          <div class="archive-card is-locked" aria-disabled="true">
            <div class="archive-card-top">
              <span class="archive-card-no">${escapeHtml(meta.cardNo)}</span>
              <span class="archive-card-tier">${escapeHtml(config.t(TIER_KEY_MAP[meta.tier]))}</span>
            </div>
            <div class="archive-card-locked-label">✦ ${escapeHtml(config.t('lockedCard'))}</div>
            <div class="archive-card-year">${escapeHtml(meta.year || '')}</div>
          </div>
        `);
      }
    }

    if (cards.length === 0) {
      config.gridEl.innerHTML = '';
      config.emptyEl.hidden = false;
    } else {
      config.emptyEl.hidden = true;
      config.gridEl.innerHTML = cards.join('');
    }

    config.gridEl.dataset.collectedList = JSON.stringify(collectedFilteredIndices);
  }

  function refresh() {
    renderTabs();
    if (isOpen) {
      renderGrid();
    } else {
      const total = getQuoteCount();
      const collected = config.getCollectedSet();
      config.titleEl.textContent = config.t('archiveTitle');
      config.progressEl.textContent = config.t('archiveProgress', {
        collected: collected.size,
        total,
      });
    }
  }

  function open() {
    isOpen = true;
    renderTabs();
    renderGrid();
    config.overlayEl.classList.add('is-active');
    config.overlayEl.setAttribute('aria-hidden', 'false');
  }

  function close() {
    isOpen = false;
    config.overlayEl.classList.remove('is-active');
    config.overlayEl.setAttribute('aria-hidden', 'true');
  }

  function resetFilters() {
    activeFilter = 'all';
    searchQuery = '';
    config.searchInputEl.value = '';
    renderTabs();
    renderGrid();
  }

  config.tabsEl.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-filter]');
    if (!tab) return;
    activeFilter = tab.dataset.filter;
    renderTabs();
    renderGrid();
  });

  config.searchInputEl.addEventListener('input', (event) => {
    searchQuery = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderGrid, 120);
  });

  config.clearBtnEl.addEventListener('click', resetFilters);

  config.gridEl.addEventListener('click', (event) => {
    const cardBtn = event.target.closest('button.archive-card[data-index]');
    if (!cardBtn) return;
    const index = Number(cardBtn.dataset.index);
    let navList = [index];
    try {
      const parsed = JSON.parse(config.gridEl.dataset.collectedList || '[]');
      if (Array.isArray(parsed) && parsed.length) {
        navList = parsed;
      }
    } catch {
      // fallback to single index
    }
    config.onSelectCard(index, navList);
  });

  config.overlayEl.addEventListener('click', (event) => {
    if (event.target === config.overlayEl) {
      close();
    }
  });

  config.closeBtnEl.addEventListener('click', close);

  return {
    open,
    close,
    refresh,
    isOpen: () => isOpen,
  };
}
