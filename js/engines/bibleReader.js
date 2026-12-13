import { escapeHtml, renderMarkdownSafe, clearAndSetHtml } from '../core/sanitize.js';

export function renderBibleView(container, store, navContext = {}, appApi) {
  let savedFontPx = 15;
  try {
    const rawFs = Number(localStorage.getItem('polymath_bible_font_px'));
    if (Number.isFinite(rawFs) && rawFs >= 13 && rawFs <= 22) savedFontPx = rawFs;
  } catch {}

  let state = {
    partFilter: 'all',
    search: '',
    selectedChapter: Number(navContext.chapter) || 1,
    fontSize: savedFontPx,
    mobileTocOpen: typeof window === 'undefined' ? true : window.innerWidth > 980,
  };

  function inferEngineTab(engineStr = '') {
    if (engineStr.includes('엔진 1')) return 'models';
    if (engineStr.includes('엔진 2')) return 'bayes';
    if (engineStr.includes('엔진 3')) return 'fermi';
    if (engineStr.includes('엔진 4')) return 'memory';
    if (engineStr.includes('엔진 6')) return 'evolution';
    return 'dashboard';
  }

  function render() {
    const chapters = store.data.bible || [];
    const q = state.search.trim().toLowerCase();
    const filtered = chapters.filter((ch) => {
      if (state.partFilter !== 'all' && String(ch.part) !== state.partFilter) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.coreQuestion.toLowerCase().includes(q) ||
        ch.markdown.toLowerCase().includes(q)
      );
    });

    let active = chapters.find((c) => c.chapter === state.selectedChapter) || filtered[0] || chapters[0];
    if (active) state.selectedChapter = active.chapter;
    const prevCh = active ? chapters.find((c) => c.chapter === active.chapter - 1) : null;
    const nextCh = active ? chapters.find((c) => c.chapter === active.chapter + 1) : null;

    const masteredCount = chapters.filter((c) => store.state.chapterStatus[c.chapter]?.completed).length;

    const listHtml = filtered.length
      ? filtered
          .map((ch) => {
            const done = !!store.state.chapterStatus[ch.chapter]?.completed;
            const isActive = active && ch.chapter === active.chapter;
            return `
              <button type="button" class="list-item ${isActive ? 'active' : ''}" data-chapter="${ch.chapter}">
                <div class="row-between">
                  <strong>제${ch.chapter}장. ${escapeHtml(ch.title)}</strong>
                  <span class="tag ${done ? 'tag-ok' : ''}">${done ? '체화 완료' : `${ch.part}부`}</span>
                </div>
                <span class="muted">${escapeHtml(ch.stage)} · ${escapeHtml((ch.version || 'v1.0').split(' ')[0])}</span>
              </button>`;
          })
          .join('')
      : '<p class="muted">검색 조건에 맞는 장이 없다.</p>';

    const articleHtml = active
      ? `
        <div class="row-between">
          <div>
            <span class="tag tag-accent">제${active.part}부 · ${escapeHtml(active.partTitle)}</span>
            <span class="tag">${escapeHtml(active.stage)}</span>
            <span class="tag">${escapeHtml(active.version || 'v1.0')}</span>
          </div>
          <div class="row">
            <button type="button" class="btn-ghost btn-sm" id="bible-font-dec" aria-label="글자 작게">A−</button>
            <button type="button" class="btn-ghost btn-sm" id="bible-font-inc" aria-label="글자 크게">A+</button>
            <button type="button" class="btn-secondary btn-sm" id="bible-jump-engine">
              ${escapeHtml(active.engine || '연결 엔진 열기')} ↗
            </button>
            <button type="button" class="${store.state.chapterStatus[active.chapter]?.completed ? 'btn-secondary' : 'btn-primary'} btn-sm" id="bible-toggle-done">
              ${store.state.chapterStatus[active.chapter]?.completed ? '✓ 체화 완료됨 (취소)' : '체화 완료 표시'}
            </button>
          </div>
        </div>
        ${
          active.partIntro
            ? `<div class="card-sub" style="margin-top:12px;"><strong>제${active.part}부 개관:</strong> ${escapeHtml(active.partIntro)}</div>`
            : ''
        }
        <article class="bible-article" style="margin-top:12px; font-size:${state.fontSize}px;">
          ${renderMarkdownSafe(active.markdown)}
        </article>
        <div class="row-between" style="margin-top:18px; padding-top:14px; border-top:1px solid var(--border-color);">
          <button type="button" class="btn-secondary btn-sm" id="bible-prev-ch" ${prevCh ? '' : 'disabled'}>
            ← ${prevCh ? `제${prevCh.chapter}장` : '첫 장'}
          </button>
          <span class="muted tabular">제${active.chapter}장 / ${chapters.length}장</span>
          <button type="button" class="btn-primary btn-sm" id="bible-next-ch" ${nextCh ? '' : 'disabled'}>
            ${nextCh ? `제${nextCh.chapter}장` : '마지막 장'} →
          </button>
        </div>`
      : '<p class="muted">표시할 장 데이터가 없다.</p>';

    const html = `
      <div class="split-sidebar">
        <aside class="card stack" aria-label="바이블 목차 및 검색">
          <div class="row-between">
            <div>
              <h2 style="margin-bottom:4px;">전방위 천재 바이블</h2>
              <p class="muted" style="margin:0;">체화 진행률: <strong class="tabular">${masteredCount} / ${chapters.length}장</strong> (${chapters.length ? Math.round((masteredCount / chapters.length) * 100) : 0}%)</p>
            </div>
            <button type="button" class="btn-secondary btn-sm mobile-only-inline" id="btn-bible-toc-toggle" aria-expanded="${state.mobileTocOpen ? 'true' : 'false'}">
              ${state.mobileTocOpen ? '목차 접기 ▲' : '목차 28장 ▼'}
            </button>
          </div>
          <div id="bible-toc-panel" class="stack bible-toc-panel ${state.mobileTocOpen ? '' : 'is-collapsed-mobile'}" style="gap:8px;">
            <label for="bible-search" class="visually-hidden">바이블 검색</label>
            <input type="search" id="bible-search" placeholder="키워드, 저자, 모델 ID 검색..." value="${escapeHtml(state.search)}">
            <label for="bible-part-filter" class="visually-hidden">부 필터</label>
            <select id="bible-part-filter">
              <option value="all" ${state.partFilter === 'all' ? 'selected' : ''}>전체 7부 28장</option>
              <option value="1" ${state.partFilter === '1' ? 'selected' : ''}>제1부. 뇌 하드웨어 최적화 (1–4장)</option>
              <option value="2" ${state.partFilter === '2' ? 'selected' : ''}>제2부. 초고속 구조 해독 (5–8장)</option>
              <option value="3" ${state.partFilter === '3' ? 'selected' : ''}>제3부. 초밀도 기억 아키텍처 (9–12장)</option>
              <option value="4" ${state.partFilter === '4' ? 'selected' : ''}>제4부. 멘탈 모델 격자 (13–16장)</option>
              <option value="5" ${state.partFilter === '5' ? 'selected' : ''}>제5부. 확률적 판단·초예측 (17–20장)</option>
              <option value="6" ${state.partFilter === '6' ? 'selected' : ''}>제6부. 이종 도메인 융합 (21–24장)</option>
              <option value="7" ${state.partFilter === '7' ? 'selected' : ''}>제7부. 90일 정복·아웃풋 (25–28장)</option>
            </select>
            <div class="scroll-list" id="bible-chapter-list">
              ${listHtml}
            </div>
          </div>
        </aside>
        <div class="card" id="bible-reader-pane">
          ${articleHtml}
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    container.querySelector('#btn-bible-toc-toggle')?.addEventListener('click', () => {
      state.mobileTocOpen = !state.mobileTocOpen;
      render();
    });

    const searchInput = container.querySelector('#bible-search');
    searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
      const el = container.querySelector('#bible-search');
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });

    container.querySelector('#bible-part-filter').addEventListener('change', (e) => {
      state.partFilter = e.target.value;
      render();
    });

    container.querySelectorAll('#bible-chapter-list [data-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedChapter = Number(btn.dataset.chapter);
        const narrow = window.innerWidth <= 980;
        if (narrow) state.mobileTocOpen = false;
        render();
        if (narrow) {
          container.querySelector('#bible-reader-pane')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    const updateFont = (delta) => {
      state.fontSize = Math.max(13, Math.min(22, state.fontSize + delta));
      try { localStorage.setItem('polymath_bible_font_px', String(state.fontSize)); } catch {}
      render();
    };
    container.querySelector('#bible-font-dec')?.addEventListener('click', () => updateFont(-1));
    container.querySelector('#bible-font-inc')?.addEventListener('click', () => updateFont(1));

    container.querySelector('#bible-prev-ch')?.addEventListener('click', () => {
      if (!prevCh) return;
      state.selectedChapter = prevCh.chapter;
      render();
      container.querySelector('#bible-reader-pane')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    container.querySelector('#bible-next-ch')?.addEventListener('click', () => {
      if (!nextCh) return;
      state.selectedChapter = nextCh.chapter;
      render();
      container.querySelector('#bible-reader-pane')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    container.querySelector('#bible-toggle-done')?.addEventListener('click', () => {
      if (!active) return;
      store.toggleChapterMastered(active.chapter);
      render();
    });

    container.querySelector('#bible-jump-engine')?.addEventListener('click', () => {
      if (!active) return;
      appApi.navigateTo(inferEngineTab(active.engine));
    });
  }

  render();
}
