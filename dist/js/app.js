import { getQuoteMeta } from './data/quote-meta.js';
import {
  ensureQuoteLocale,
  getQuoteByIndex,
  getQuoteCount,
  getQuoteSummary,
} from './data/quotes.js';
import {
  detectLocale,
  ensureMessages,
  getMessages,
  getSupportedLocales,
  normalizeLocale,
  saveLocale,
  translate,
} from './i18n/index.js';
import { createArchiveController } from './modules/archive.js';
import { createCanvasFx } from './modules/canvas-fx.js';
import {
  buildCardElement,
  buildStaticDeckMarkup,
  fillPortraitSlots,
  updateCardLocale,
} from './modules/card-view.js';
import { downloadQuotePoster } from './modules/poster.js';
import {
  isMuted,
  playClick,
  playFlip,
  playLaunch,
  playShuffle,
  toggleMute,
} from './modules/sound.js';
import {
  getCollectedSet,
  getDailyQuoteIndex,
  getHistory,
  hasDrawnDailyToday,
  markCollected,
  markDailyDrawnToday,
  pushHistory,
} from './modules/storage.js';

const TIER_KEY_MAP = {
  poem: 'tierPoem',
  original: 'tierOriginal',
  digest: 'tierDigest',
};

const ui = {};

let busy = false;
let localeLoading = false;
let currentLocale = detectLocale();
let messages = null;
let allQuoteIndices = [];
let recentDraws = getHistory();
let collectedSet = getCollectedSet();
let currentMode = 'idle'; // 'idle' | 'single' | 'five' | 'daily'
let currentCards = []; // Array<{ index: number, el: HTMLElement }>
let activeModalIndex = null;
let modalNavList = [];
let localeRequestToken = 0;
let toastTimer = 0;
let fxEngine = null;
let archiveCtrl = null;
const activeTimers = new Set();

function t(key, params) {
  return messages ? translate(messages, key, params) : key;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function scheduleTimeout(fn, delay) {
  const id = setTimeout(() => {
    activeTimers.delete(id);
    fn();
  }, delay);
  activeTimers.add(id);
  return id;
}

function clearDrawTimers() {
  activeTimers.forEach((id) => clearTimeout(id));
  activeTimers.clear();
}

function cacheUi() {
  ui.bgCanvas = document.getElementById('bgCanvas');
  ui.fxCanvas = document.getElementById('fxCanvas');
  ui.archiveBtn = document.getElementById('archiveBtn');
  ui.archiveBtnLabel = document.getElementById('archiveBtnLabel');
  ui.archiveCountPill = document.getElementById('archiveCountPill');
  ui.soundBtn = document.getElementById('soundBtn');
  ui.soundIcon = document.getElementById('soundIcon');
  ui.soundLabel = document.getElementById('soundLabel');
  ui.languageLabel = document.getElementById('languageLabel');
  ui.langSelect = document.getElementById('langSelect');
  ui.heroTitle = document.getElementById('heroTitle');
  ui.heroSubtitle = document.getElementById('heroSubtitle');
  ui.stage = document.getElementById('stage');
  ui.deck = document.getElementById('deck');
  ui.drawnStage = document.getElementById('drawnStage');
  ui.drawFiveBtn = document.getElementById('drawFiveBtn');
  ui.mainBtn = document.getElementById('mainBtn');
  ui.dailyBtn = document.getElementById('dailyBtn');
  ui.resetBtn = document.getElementById('resetBtn');
  ui.history = document.getElementById('history');
  ui.quoteCount = document.getElementById('quoteCount');
  ui.keyboardHint = document.getElementById('keyboardHint');

  ui.explainOverlay = document.getElementById('explainOverlay');
  ui.explainBox = document.getElementById('explainBox');
  ui.closeExplainBtn = document.getElementById('closeExplainBtn');
  ui.explainTier = document.getElementById('explainTier');
  ui.explainNo = document.getElementById('explainNo');
  ui.explainYear = document.getElementById('explainYear');
  ui.explainTitle = document.getElementById('explainTitle');
  ui.explainQuote = document.getElementById('explainQuote');
  ui.explainSource = document.getElementById('explainSource');
  ui.explainText = document.getElementById('explainText');
  ui.copyQuoteBtn = document.getElementById('copyQuoteBtn');
  ui.savePosterBtn = document.getElementById('savePosterBtn');
  ui.explainNav = document.getElementById('explainNav');
  ui.prevCardBtn = document.getElementById('prevCardBtn');
  ui.nextCardBtn = document.getElementById('nextCardBtn');

  ui.archiveOverlay = document.getElementById('archiveOverlay');
  ui.closeArchiveBtn = document.getElementById('closeArchiveBtn');
  ui.archiveTitle = document.getElementById('archiveTitle');
  ui.archiveProgressText = document.getElementById('archiveProgressText');
  ui.archiveProgressFill = document.getElementById('archiveProgressFill');
  ui.archiveTabs = document.getElementById('archiveTabs');
  ui.archiveSearch = document.getElementById('archiveSearch');
  ui.archiveGrid = document.getElementById('archiveGrid');
  ui.archiveEmpty = document.getElementById('archiveEmpty');
  ui.archiveEmptyText = document.getElementById('archiveEmptyText');
  ui.archiveClearBtn = document.getElementById('archiveClearBtn');

  ui.toast = document.getElementById('toast');
}

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast.classList.remove('is-visible');
  }, 2200);
}

function renderLanguageOptions() {
  const options = getSupportedLocales();
  ui.langSelect.innerHTML = options
    .map(({ code, nativeName }) => `<option value="${code}">${nativeName}</option>`)
    .join('');
}

function applyCardDimensions() {
  let width = 288;
  let height = 420;
  if (['en', 'fr', 'de'].includes(currentLocale)) {
    width = 316;
    height = 456;
  } else if (['ja', 'ko'].includes(currentLocale)) {
    width = 302;
    height = 436;
  }
  document.documentElement.style.setProperty('--card-w', `${width}px`);
  document.documentElement.style.setProperty('--card-h', `${height}px`);
}

function syncActionState() {
  const disabled = busy || localeLoading;
  ui.mainBtn.disabled = disabled;
  ui.drawFiveBtn.disabled = disabled;
  ui.dailyBtn.disabled = disabled;
  ui.resetBtn.disabled = disabled;
  ui.langSelect.disabled = localeLoading;
  ui.resetBtn.hidden = currentCards.length === 0;
  ui.dailyBtn.classList.toggle('is-done', hasDrawnDailyToday());
  ui.mainBtn.textContent = currentCards.length > 0 ? t('drawAgain') : t('drawOne');
}

function syncSoundUi() {
  const muted = isMuted();
  ui.soundBtn.setAttribute('aria-pressed', String(!muted));
  ui.soundBtn.classList.toggle('is-muted', muted);
  ui.soundIcon.textContent = muted ? '✕' : '♪';
  ui.soundLabel.textContent = muted ? t('soundOff') : t('soundOn');
}

function syncCollectionPill() {
  const total = getQuoteCount();
  ui.archiveCountPill.textContent = `${collectedSet.size} / ${total}`;
  if (archiveCtrl) {
    archiveCtrl.refresh();
  }
}

function renderDeck() {
  ui.deck.innerHTML = buildStaticDeckMarkup(t);
  ui.deck.setAttribute('aria-label', t('drawOne'));
  fillPortraitSlots(ui.deck, t);
}

function updateHistoryUi() {
  const items = recentDraws.slice(-8).reverse();
  ui.history.setAttribute('aria-label', t('historyLabel'));
  ui.history.innerHTML = items
    .map((index) => {
      const quoteData = getQuoteByIndex(currentLocale, index);
      if (!quoteData) return '';
      const meta = getQuoteMeta(index, quoteData.s);
      const summary = getQuoteSummary(currentLocale, index);
      return `<button type="button" class="chip" data-history-index="${index}" title="${escapeHtml(
        quoteData.q
      )}" aria-label="${escapeHtml(t('historyItemLabel', { quote: quoteData.q }))}">
        <span class="chip-dot" data-tier="${meta.tier}" aria-hidden="true"></span>
        <span class="chip-text">${escapeHtml(summary)}</span>
      </button>`;
    })
    .join('');
}

function getStageCenter() {
  const rect = ui.stage.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function getElementCenter(el) {
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function computeFanSlots(count) {
  const stageWidth = ui.stage.clientWidth || window.innerWidth;
  const mobile = window.innerWidth < 680;

  ui.drawnStage.classList.toggle('is-multi', count > 1);
  if (count <= 1 || mobile) {
    return Array.from({ length: count }, (_, idx) => ({
      x: 0,
      y: 0,
      rot: 0,
      scale: 1,
      z: 22 + idx,
    }));
  }

  const baseW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--card-w')) || 288;
  const maxSpan = Math.max(320, stageWidth - 64);
  const spread = Math.min(baseW * 0.56, (maxSpan - baseW * 0.85) / (count - 1));
  const scale = Math.min(0.88, Math.max(0.68, (maxSpan / (baseW + spread * (count - 1))) * 0.94));
  const middle = (count - 1) / 2;

  return Array.from({ length: count }, (_, idx) => {
    const offset = idx - middle;
    const depth = Math.abs(offset);
    return {
      x: Math.round(offset * spread),
      y: Math.round(depth * depth * 7 - 12),
      rot: Number((offset * 4.2).toFixed(2)),
      scale: Number(scale.toFixed(3)),
      z: 26 - Math.round(depth * 2),
    };
  });
}

function applyFanGeometry(slot, geom) {
  slot.style.setProperty('--fan-x', `${geom.x}px`);
  slot.style.setProperty('--fan-y', `${geom.y}px`);
  slot.style.setProperty('--fan-rot', `${geom.rot}deg`);
  slot.style.setProperty('--fan-scale', String(geom.scale));
  slot.style.setProperty('--fan-z', String(geom.z));
}

function refreshMultiCardLayout() {
  if (currentMode !== 'five' && currentCards.length <= 1) {
    ui.drawnStage.classList.remove('is-multi');
    return;
  }
  const geoms = computeFanSlots(Math.max(currentCards.length, currentMode === 'five' ? 5 : 1));
  currentCards.forEach((item, idx) => {
    applyFanGeometry(item.el, geoms[idx]);
  });
}

function attachMultiCardHover(slot) {
  const enter = () => {
    if (currentCards.length <= 1) return;
    slot.classList.add('is-focused');
    ui.drawnStage.classList.add('has-hover');
  };
  const leave = () => {
    slot.classList.remove('is-focused');
    ui.drawnStage.classList.remove('has-hover');
  };
  slot.addEventListener('mouseenter', enter);
  slot.addEventListener('mouseleave', leave);
  slot.addEventListener('focus', enter);
  slot.addEventListener('blur', leave);
}

function clearStageCards() {
  ui.drawnStage.classList.remove('has-hover', 'is-multi');
  const existing = [...currentCards];
  currentCards = [];
  existing.forEach(({ el }) => {
    el.classList.add('is-leaving');
    if (typeof el._cleanupTilt === 'function') {
      el._cleanupTilt();
    }
    setTimeout(() => el.remove(), 420);
  });
}

function pickRandomIndices(count) {
  const recentSet = new Set(recentDraws.slice(-10));
  let pool = allQuoteIndices.filter((idx) => !recentSet.has(idx));
  if (pool.length < count) {
    pool = [...allQuoteIndices];
  }

  const picked = [];
  const used = new Set();
  while (picked.length < count && used.size < pool.length) {
    const candidate = pool[Math.floor(Math.random() * pool.length)];
    if (!used.has(candidate)) {
      used.add(candidate);
      picked.push(candidate);
    }
  }
  return picked;
}

function recordDraw(index) {
  const isNew = markCollected(index);
  if (isNew) {
    collectedSet.add(index);
  }
  recentDraws = pushHistory(index);
  return isNew;
}

function drawSingle({ forcedIndex = null, isDaily = false } = {}) {
  if (busy || localeLoading || allQuoteIndices.length === 0) return;

  clearDrawTimers();
  busy = true;
  currentMode = isDaily ? 'daily' : 'single';
  syncActionState();

  const index = forcedIndex !== null ? forcedIndex : pickRandomIndices(1)[0];
  const quoteData = getQuoteByIndex(currentLocale, index);
  const meta = getQuoteMeta(index, quoteData.s);
  const isNew = recordDraw(index);
  if (isDaily) {
    markDailyDrawnToday();
  }

  updateHistoryUi();
  syncCollectionPill();

  clearStageCards();
  ui.deck.classList.remove('is-receded');
  ui.deck.classList.add('is-charging');

  const stageCenter = getStageCenter();
  playShuffle();
  if (fxEngine) {
    fxEngine.triggerCharge(stageCenter.x, stageCenter.y);
  }

  scheduleTimeout(() => {
    ui.deck.classList.remove('is-charging');
    ui.deck.classList.add('is-receded');

    const slot = buildCardElement({
      quoteData,
      meta,
      isNew,
      isDaily,
      t,
      htmlLang: messages.htmlLang || currentLocale,
      onSelect: (selectedIdx) => openExplainModal(selectedIdx, [selectedIdx]),
    });

    applyFanGeometry(slot, { x: 0, y: 0, rot: 0, scale: 1, z: 24 });
    ui.drawnStage.appendChild(slot);
    currentCards = [{ index, el: slot }];

    playLaunch();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        slot.classList.add('is-entered');
      });
    });

    scheduleTimeout(() => {
      slot.classList.add('is-flipped');
      playFlip(meta.tier);
      if (fxEngine) {
        const cardPos = getElementCenter(slot);
        fxEngine.triggerRevealBurst(cardPos.x, cardPos.y, meta.tier, 1);
      }
    }, 460);

    scheduleTimeout(() => {
      busy = false;
      syncActionState();
    }, 1050);
  }, 200);
}

function drawFive() {
  if (busy || localeLoading || allQuoteIndices.length === 0) return;

  clearDrawTimers();
  busy = true;
  currentMode = 'five';
  syncActionState();

  const indices = pickRandomIndices(5);
  const cardMetaFlags = indices.map((idx) => ({
    index: idx,
    isNew: recordDraw(idx),
  }));

  updateHistoryUi();
  syncCollectionPill();

  clearStageCards();
  ui.deck.classList.remove('is-receded');
  ui.deck.classList.add('is-charging');

  const stageCenter = getStageCenter();
  playShuffle();
  if (fxEngine) {
    fxEngine.triggerCharge(stageCenter.x, stageCenter.y);
  }

  scheduleTimeout(() => {
    ui.deck.classList.remove('is-charging');
    ui.deck.classList.add('is-receded');

    const geoms = computeFanSlots(indices.length);

    cardMetaFlags.forEach(({ index, isNew }, cardPosIndex) => {
      scheduleTimeout(() => {
        const quoteData = getQuoteByIndex(currentLocale, index);
        const meta = getQuoteMeta(index, quoteData.s);
        const slot = buildCardElement({
          quoteData,
          meta,
          isNew,
          isDaily: false,
          t,
          htmlLang: messages.htmlLang || currentLocale,
          onSelect: (selectedIdx) => openExplainModal(selectedIdx, indices),
        });

        applyFanGeometry(slot, geoms[cardPosIndex]);
        attachMultiCardHover(slot);
        ui.drawnStage.appendChild(slot);
        currentCards.push({ index, el: slot });

        playLaunch();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            slot.classList.add('is-entered');
            if (window.innerWidth < 680 && cardPosIndex === 0) {
              ui.drawnStage.scrollTo({ left: 0, behavior: 'smooth' });
            }
          });
        });

        scheduleTimeout(() => {
          slot.classList.add('is-flipped');
          playFlip(meta.tier);
          if (fxEngine) {
            const center = getElementCenter(slot);
            fxEngine.triggerRevealBurst(center.x, center.y, meta.tier, 0.72);
          }
        }, 420);
      }, cardPosIndex * 140);
    });

    scheduleTimeout(() => {
      busy = false;
      syncActionState();
    }, 1550);
  }, 200);
}

function drawDaily() {
  const index = getDailyQuoteIndex(getQuoteCount());
  drawSingle({ forcedIndex: index, isDaily: true });
}

function resetToDeck() {
  if (busy) return;
  playClick();
  clearDrawTimers();
  clearStageCards();
  currentMode = 'idle';
  ui.deck.classList.remove('is-receded', 'is-charging');
  syncActionState();
}

function renderExplainModal(index) {
  const quoteData = getQuoteByIndex(currentLocale, index);
  if (!quoteData) return;

  const meta = getQuoteMeta(index, quoteData.s);
  activeModalIndex = index;

  ui.explainTier.textContent = t(TIER_KEY_MAP[meta.tier] || 'tierOriginal');
  ui.explainNo.textContent = meta.cardNo;
  ui.explainYear.textContent = meta.year ? `· ${meta.year}` : '';
  ui.explainTitle.textContent = t('explainTitle');
  ui.explainQuote.textContent = quoteData.q;
  ui.explainSource.textContent = `${t('sourceLabel')}: ${quoteData.s}`;
  ui.explainText.textContent = quoteData.e || t('defaultExplanation');
  ui.copyQuoteBtn.textContent = t('copyQuote');
  ui.savePosterBtn.textContent = t('savePoster');
  ui.prevCardBtn.textContent = t('prevCard');
  ui.nextCardBtn.textContent = t('nextCard');
  ui.closeExplainBtn.setAttribute('aria-label', t('closeLabel'));

  const showNav = modalNavList.length > 1;
  ui.explainNav.hidden = !showNav;
  if (showNav) {
    const pos = modalNavList.indexOf(index);
    ui.prevCardBtn.disabled = pos <= 0;
    ui.nextCardBtn.disabled = pos === -1 || pos >= modalNavList.length - 1;
  }
}

function openExplainModal(index, navList = [index]) {
  playClick();
  modalNavList = Array.isArray(navList) && navList.length ? navList : [index];
  renderExplainModal(index);
  ui.explainOverlay.classList.add('is-active');
  ui.explainOverlay.setAttribute('aria-hidden', 'false');
}

function closeExplainModal() {
  ui.explainOverlay.classList.remove('is-active');
  ui.explainOverlay.setAttribute('aria-hidden', 'true');
  activeModalIndex = null;
}

function stepExplainModal(delta) {
  if (activeModalIndex === null || modalNavList.length <= 1) return;
  const pos = modalNavList.indexOf(activeModalIndex);
  const nextPos = pos + delta;
  if (nextPos >= 0 && nextPos < modalNavList.length) {
    playClick();
    renderExplainModal(modalNavList[nextPos]);
  }
}

async function copyActiveQuote() {
  if (activeModalIndex === null) return;
  const quoteData = getQuoteByIndex(currentLocale, activeModalIndex);
  if (!quoteData) return;

  const text = `“${quoteData.q}”\n—— ${quoteData.s}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    playClick();
    showToast(t('copied'));
  } catch {
    showToast(t('copied'));
  }
}

async function exportActivePoster() {
  if (activeModalIndex === null) return;
  const quoteData = getQuoteByIndex(currentLocale, activeModalIndex);
  if (!quoteData) return;

  const meta = getQuoteMeta(activeModalIndex, quoteData.s);
  ui.savePosterBtn.disabled = true;
  ui.savePosterBtn.textContent = t('savingPoster');

  try {
    await downloadQuotePoster({
      quoteData,
      meta,
      tierLabel: t(TIER_KEY_MAP[meta.tier] || 'tierOriginal'),
      sourceText: `${t('sourceLabel')}: ${quoteData.s}`,
      sealText: t('sealText'),
      watermarkText: t('posterWatermark'),
    });
    playClick();
    showToast(t('posterSaved'));
  } catch (error) {
    console.error('Failed to export poster.', error);
  } finally {
    ui.savePosterBtn.disabled = false;
    ui.savePosterBtn.textContent = t('savePoster');
  }
}

async function applyLocale(nextLocale, { persist = false } = {}) {
  const normalizedLocale = normalizeLocale(nextLocale) || currentLocale;
  const requestToken = ++localeRequestToken;

  localeLoading = true;
  syncActionState();

  try {
    await Promise.all([
      ensureMessages(normalizedLocale),
      ensureQuoteLocale(normalizedLocale),
    ]);

    if (requestToken !== localeRequestToken) {
      return;
    }

    currentLocale = normalizedLocale;
    messages = getMessages(currentLocale);
    allQuoteIndices = Array.from({ length: getQuoteCount() }, (_, idx) => idx);

    document.documentElement.lang = messages.htmlLang || currentLocale;
    applyCardDimensions();
    document.title = t('pageTitle');
    ui.heroTitle.textContent = t('heroTitle');
    ui.heroSubtitle.textContent = t('heroSubtitle');
    ui.languageLabel.textContent = t('languageLabel');
    ui.archiveBtnLabel.textContent = t('archiveBtn');
    ui.drawFiveBtn.textContent = t('drawFive');
    ui.dailyBtn.textContent = t('dailyDraw');
    ui.resetBtn.textContent = t('returnToDeck');
    ui.keyboardHint.textContent = t('keyboardHint');
    ui.quoteCount.textContent = t('quoteCount', { count: getQuoteCount() });
    ui.langSelect.value = messages.code;
    ui.langSelect.setAttribute('aria-label', t('languageLabel'));

    renderDeck();
    syncSoundUi();
    syncCollectionPill();
    updateHistoryUi();

    currentCards.forEach(({ index, el }) => {
      const quoteData = getQuoteByIndex(currentLocale, index);
      if (!quoteData) return;
      const meta = getQuoteMeta(index, quoteData.s);
      updateCardLocale(el, quoteData, meta, t, messages.htmlLang || currentLocale);
    });
    refreshMultiCardLayout();

    if (activeModalIndex !== null) {
      renderExplainModal(activeModalIndex);
    }

    if (persist) {
      saveLocale(messages.code);
    }
  } finally {
    if (requestToken === localeRequestToken) {
      localeLoading = false;
      syncActionState();
    }
  }
}

function wireUi() {
  ui.deck.addEventListener('click', () => drawSingle());
  ui.deck.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      drawSingle();
    }
  });

  ui.mainBtn.addEventListener('click', () => drawSingle());
  ui.drawFiveBtn.addEventListener('click', drawFive);
  ui.dailyBtn.addEventListener('click', drawDaily);
  ui.resetBtn.addEventListener('click', resetToDeck);

  ui.soundBtn.addEventListener('click', () => {
    toggleMute();
    syncSoundUi();
  });

  ui.archiveBtn.addEventListener('click', () => {
    playClick();
    archiveCtrl.open();
  });

  ui.langSelect.addEventListener('change', (event) => {
    void applyLocale(event.target.value, { persist: true }).catch((error) => {
      console.error('Failed to switch locale resources.', error);
    });
  });

  ui.history.addEventListener('click', (event) => {
    const chip = event.target.closest('button[data-history-index]');
    if (!chip) return;
    const index = Number(chip.dataset.historyIndex);
    const nav = [...recentDraws].reverse();
    openExplainModal(index, nav);
  });

  ui.explainOverlay.addEventListener('click', (event) => {
    if (event.target === ui.explainOverlay) {
      closeExplainModal();
    }
  });
  ui.closeExplainBtn.addEventListener('click', closeExplainModal);
  ui.copyQuoteBtn.addEventListener('click', () => void copyActiveQuote());
  ui.savePosterBtn.addEventListener('click', () => void exportActivePoster());
  ui.prevCardBtn.addEventListener('click', () => stepExplainModal(-1));
  ui.nextCardBtn.addEventListener('click', () => stepExplainModal(1));

  document.addEventListener('keydown', (event) => {
    const explainOpen = ui.explainOverlay.classList.contains('is-active');
    const archiveOpen = archiveCtrl && archiveCtrl.isOpen();

    if (event.key === 'Escape') {
      if (explainOpen) closeExplainModal();
      else if (archiveOpen) archiveCtrl.close();
      return;
    }

    if (explainOpen) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepExplainModal(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepExplainModal(1);
      }
      return;
    }

    if (archiveOpen) return;

    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (event.code === 'Space' && document.activeElement === document.body) {
      event.preventDefault();
      drawSingle();
    } else if (event.key === '5') {
      drawFive();
    } else if (event.key === 'd' || event.key === 'D') {
      drawDaily();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        refreshMultiCardLayout();
      });
    });
    ro.observe(ui.stage);
  }
  window.addEventListener('resize', refreshMultiCardLayout, { passive: true });
}

async function init() {
  cacheUi();
  renderLanguageOptions();

  archiveCtrl = createArchiveController({
    overlayEl: ui.archiveOverlay,
    titleEl: ui.archiveTitle,
    progressEl: ui.archiveProgressText,
    progressBarEl: ui.archiveProgressFill,
    tabsEl: ui.archiveTabs,
    searchInputEl: ui.archiveSearch,
    gridEl: ui.archiveGrid,
    emptyEl: ui.archiveEmpty,
    emptyTextEl: ui.archiveEmptyText,
    clearBtnEl: ui.archiveClearBtn,
    closeBtnEl: ui.closeArchiveBtn,
    getLocale: () => currentLocale,
    getCollectedSet: () => collectedSet,
    t,
    onSelectCard: (index, navList) => openExplainModal(index, navList),
  });

  wireUi();
  syncActionState();
  await applyLocale(currentLocale);
  fxEngine = createCanvasFx(ui.bgCanvas, ui.fxCanvas);
}

document.addEventListener('DOMContentLoaded', () => {
  void init().catch((error) => {
    console.error('Failed to initialize app.', error);
  });
});
