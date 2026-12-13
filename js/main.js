import { PolymathStore } from './core/store.js';
import { renderDashboardView } from './engines/dashboard.js';
import { renderModelsView } from './engines/mentalModels.js';
import { renderBayesView } from './engines/bayesDojo.js';
import { renderFermiView } from './engines/fermiLab.js';
import { renderMemoryView } from './engines/memoryFeynman.js';
import { renderBibleView } from './engines/bibleReader.js';
import { renderEvolutionView } from './engines/evolution.js';

const TABS = [
  'dashboard',
  'models',
  'bayes',
  'fermi',
  'memory',
  'bible',
  'evolution',
];

async function loadAllData() {
  if (window.__POLYMATH_DATA__) {
    return window.__POLYMATH_DATA__;
  }
  const files = ['models', 'cases', 'bayes', 'fermi', 'feynman', 'benchmark', 'bible'];
  const entries = await Promise.all(
    files.map(async (name) => {
      const res = await fetch(`./data/${name}.json`);
      if (!res.ok) throw new Error(`Failed to load data/${name}.json (${res.status})`);
      return [name, await res.json()];
    })
  );
  return Object.fromEntries(entries);
}

function applyThemeMeta(pref) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = document.getElementById('btn-theme-cycle');
  const labels = { system: '테마: 시스템', dark: '테마: 다크', light: '테마: 라이트' };
  if (meta) {
    meta.content = pref === 'dark' ? 'dark' : pref === 'light' ? 'light' : 'light dark';
  }
  try {
    if (pref === 'dark' || pref === 'light') localStorage.setItem('polymath_color_scheme', pref);
    else localStorage.removeItem('polymath_color_scheme');
  } catch {}
  if (btn) btn.textContent = labels[pref] || labels.system;
}

async function init() {
  const baseData = await loadAllData();
  const store = new PolymathStore(baseData);

  let activeTab = 'dashboard';
  let navContext = {};

  const statusStageEl = document.getElementById('status-stage');
  const statusVerEl = document.getElementById('status-version');
  const bannerEl = document.getElementById('global-banner');
  const dialogEl = document.getElementById('confirm-dialog');
  const dialogTitleEl = document.getElementById('confirm-dialog-title');
  const dialogBodyEl = document.getElementById('confirm-dialog-body');

  function updateHeaderStatus() {
    if (statusStageEl) {
      statusStageEl.textContent = `Stage ${store.state.activeStage} · Day ${store.state.currentDay}/365`;
    }
    if (statusVerEl) {
      statusVerEl.textContent = `지식베이스 ${store.state.knowledgeVersion} (모델 ${store.data.models.length})`;
    }
  }

  function showBanner(msg, isError = false) {
    if (!bannerEl) return;
    bannerEl.hidden = false;
    bannerEl.style.borderColor = isError ? 'var(--bad)' : 'var(--accent)';
    bannerEl.style.color = isError ? 'var(--bad)' : 'var(--text-main)';
    bannerEl.textContent = msg;
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => {
      bannerEl.hidden = true;
    }, 6000);
  }

  function confirmAction(title, body) {
    return new Promise((resolve) => {
      if (!dialogEl || !dialogEl.showModal) {
        resolve(window.confirm(`${title}\n\n${body}`));
        return;
      }
      dialogTitleEl.textContent = title;
      dialogBodyEl.textContent = body;
      const onClose = () => {
        const val = dialogEl.returnValue;
        dialogEl.returnValue = '';
        dialogEl.removeEventListener('close', onClose);
        resolve(val === 'confirm');
      };
      dialogEl.addEventListener('close', onClose);
      dialogEl.showModal();
    });
  }

  let activeCleanup = null;
  let lastNotifiedSaveError = '';

  function runCleanup() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch { /* ignore cleanup error */ }
      activeCleanup = null;
    }
  }

  const appApi = {
    navigateTo(tab, ctx = {}) {
      if (!TABS.includes(tab)) return;
      activeTab = tab;
      navContext = ctx;
      renderActiveTab();
    },
    showBanner,
    confirmAction,
  };

  function renderActiveTab() {
    runCleanup();
    TABS.forEach((t) => {
      const btn = document.getElementById(`tab-${t}`);
      const panel = document.getElementById(`panel-${t}`);
      const sel = t === activeTab;
      if (btn) btn.setAttribute('aria-selected', sel ? 'true' : 'false');
      if (panel) panel.hidden = !sel;
    });
    document.querySelectorAll('#mobile-bottom-nav [data-mobile-tab]').forEach((mb) => {
      if (mb.dataset.mobileTab === activeTab) mb.setAttribute('aria-current', 'page');
      else mb.removeAttribute('aria-current');
    });

    const targetPanel = document.getElementById(`panel-${activeTab}`);
    if (!targetPanel) return;

    let cleanup = null;
    if (activeTab === 'dashboard') cleanup = renderDashboardView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'models') cleanup = renderModelsView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'bayes') cleanup = renderBayesView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'fermi') cleanup = renderFermiView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'memory') cleanup = renderMemoryView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'bible') cleanup = renderBibleView(targetPanel, store, navContext, appApi);
    else if (activeTab === 'evolution') cleanup = renderEvolutionView(targetPanel, store, navContext, appApi);
    activeCleanup = typeof cleanup === 'function' ? cleanup : null;

    updateHeaderStatus();
  }

  // Tab clicks & ARIA arrow-key navigation
  const tabBtns = TABS.map((t) => document.getElementById(`tab-${t}`)).filter(Boolean);
  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      navContext = {};
      renderActiveTab();
    });
    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabBtns.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        tabBtns[nextIdx].focus();
        tabBtns[nextIdx].click();
      }
    });
  });

  document.querySelectorAll('#mobile-bottom-nav [data-mobile-tab]').forEach((mb) => {
    mb.addEventListener('click', () => {
      activeTab = mb.dataset.mobileTab;
      navContext = {};
      renderActiveTab();
      try {
        window.scrollTo({ top: 0, behavior: 'instant' });
      } catch {
        window.scrollTo(0, 0);
      }
    });
  });

  // Theme cycle
  applyThemeMeta(store.state.themePreference || 'system');
  document.getElementById('btn-theme-cycle')?.addEventListener('click', () => {
    const order = ['system', 'dark', 'light'];
    const cur = store.state.themePreference || 'system';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    store.setThemePreference(next);
    applyThemeMeta(next);
    renderActiveTab();
  });

  store.subscribe(() => {
    updateHeaderStatus();
    if (store.lastSaveError && store.lastSaveError !== lastNotifiedSaveError) {
      lastNotifiedSaveError = store.lastSaveError;
      showBanner(`저장 공간 경고: ${store.lastSaveError}`, true);
    } else if (!store.lastSaveError) {
      lastNotifiedSaveError = '';
    }
  });
  renderActiveTab();

  if (
    'serviceWorker' in navigator &&
    !window.__POLYMATH_DATA__ &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  ) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  }
}

init().catch((err) => {
  console.error('Initialization failed:', err);
  const main = document.getElementById('main-content');
  if (main) {
    main.textContent = `초기화 오류: ${err.message}. 로컬 웹 서버(python3 -m http.server) 또는 standalone.html로 실행하라.`;
  }
});
