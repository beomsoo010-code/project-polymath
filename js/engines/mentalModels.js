import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';

const DOMAIN_META = {
  EPI: { label: '인식론·결정', color: '#60a5fa' },
  MAT: { label: '수학·통계', color: '#34d399' },
  PHY: { label: '물리·공학', color: '#a78bfa' },
  BIO: { label: '생물·진화', color: '#4ade80' },
  ECO: { label: '경제·경영', color: '#fbbf24' },
  PSY: { label: '심리·인지', color: '#f472b6' },
  GAM: { label: '게임이론', color: '#fb923c' },
  SYS: { label: '시스템·복잡계', color: '#22d3ee' },
};

const DOMAINS = Object.keys(DOMAIN_META);

export function renderModelsView(container, store, navContext = {}, appApi) {
  let pointerAbortCtrl = null;
  const state = {
    subtab: navContext.subtab || 'graph', // 'graph' | 'cases'
    domainFilter: 'ALL',
    modelSearch: '',
    selectedModelId: 'M001',
    zoom: 1,
    panX: 0,
    panY: 0,
    // Case simulator state
    caseCategory: 'ALL',
    caseModelSearch: '',
    caseModelDomain: 'ALL',
    selectedCaseId: (store.data.cases[0] || {}).id || 'C01',
    blindMode: true,
    chosenModels: [],
    eff1: '',
    eff2: '',
    eff3: '',
    evNote: '',
    caseResult: null,
  };

  function maskBlindText(str) {
    if (!state.blindMode) return str;
    return String(str || '')
      .replace(/보잉\s*737\s*MAX|보잉/g, '[대상 항공기 제조사]')
      .replace(/실리콘밸리은행|SVB/g, '[대상 지역은행 X]')
      .replace(/롱텀캐피털매니지먼트|LTCM/g, '[대상 헤지펀드 Y]')
      .replace(/웰스파고|노키아|토요타/g, '[대상 글로벌 기업]')
      .replace(/탈리도마이드|챌린저호|세멜바이스|하노이/g, '[대상 역사 사례]')
      .replace(/\b(19\d{2}|20[0-2]\d)년/g, '[특정 연도]');
  }

  function computeNodePositions(models) {
    const byDomain = new Map(DOMAINS.map((d) => [d, []]));
    for (const m of models) {
      if (!byDomain.has(m.domain)) byDomain.set(m.domain, []);
      byDomain.get(m.domain).push(m);
    }
    const pos = new Map();
    const cx = 440;
    const cy = 270;
    DOMAINS.forEach((dom, di) => {
      const list = byDomain.get(dom) || [];
      const sectorAngle = -Math.PI / 2 + (Math.PI * 2 * di) / DOMAINS.length;
      const clusterX = cx + Math.cos(sectorAngle) * 165;
      const clusterY = cy + Math.sin(sectorAngle) * 125;
      list.forEach((m, idx) => {
        const ring = Math.floor(idx / 6);
        const subCount = Math.min(6, list.length - ring * 6);
        const subIdx = idx % 6;
        const a = sectorAngle + (Math.PI * 2 * subIdx) / Math.max(1, subCount);
        const rad = 32 + ring * 34;
        pos.set(m.id, {
          x: clusterX + Math.cos(a) * rad,
          y: clusterY + Math.sin(a) * rad,
        });
      });
    });
    return pos;
  }

  function filterModelsList(models, domFilter, searchQuery) {
    const q = String(searchQuery || '').trim().toLowerCase();
    return models.filter((m) => {
      if (domFilter !== 'ALL' && m.domain !== domFilter) return false;
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.en.toLowerCase().includes(q) ||
        m.principle.toLowerCase().includes(q)
      );
    });
  }

  function renderGraphTab() {
    pointerAbortCtrl?.abort();
    pointerAbortCtrl = new AbortController();

    const models = store.data.models || [];
    const modelById = new Map(models.map((m) => [m.id, m]));
    let visibleModels = filterModelsList(models, state.domainFilter, state.modelSearch);
    let visibleSet = new Set(visibleModels.map((m) => m.id));
    let sel = models.find((m) => m.id === state.selectedModelId) || visibleModels[0] || models[0];
    if (sel) state.selectedModelId = sel.id;

    const domainCounts = DOMAINS.map((d) => ({
      code: d,
      label: DOMAIN_META[d].label,
      count: models.filter((m) => m.domain === d).length,
    }));

    const buildInspectorHtml = (item) => {
      if (!item) return '<p class="muted">표시할 모델이 없다.</p>';
      const neighborBadges = (item.links || [])
        .map((lid) => {
          const nm = modelById.get(lid);
          return `<button type="button" class="model-chip" data-jump-model="${escapeHtml(lid)}">${escapeHtml(lid)} ${escapeHtml(nm?.name || '')}</button>`;
        })
        .join('');
      return `
        <div class="row-between">
          <span class="tag tag-accent">${item.id} · ${item.domain} (${DOMAIN_META[item.domain]?.label || item.domain})</span>
          <span class="muted">${escapeHtml(item.en)}</span>
        </div>
        <h2 style="margin:0;">${escapeHtml(item.name)}</h2>
        <div class="card-sub">
          <strong>작동 원리:</strong>
          <p style="margin:4px 0 0;">${escapeHtml(item.principle)}</p>
        </div>
        <div>
          <strong>언제 꺼내 쓰는가 (적용 조건):</strong>
          <p style="margin:4px 0 0;">${escapeHtml(item.when)}</p>
        </div>
        <div>
          <strong>오용 사례와 한계:</strong>
          <p style="margin:4px 0 0;">${escapeHtml(item.misuse)}</p>
        </div>
        <div>
          <strong>현실 적용 사례:</strong>
          <p style="margin:4px 0 0;">${escapeHtml(item.example)}</p>
        </div>
        <div class="card-sub">
          <strong>자문자답 체크 질문:</strong>
          <p style="margin:4px 0 0; font-weight:600;">${escapeHtml(item.question)}</p>
        </div>
        <div>
          <strong>연관 모델 (1-Hop 교차 연결):</strong>
          <div class="row" style="margin-top:6px;">${neighborBadges}</div>
        </div>`;
    };

    const buildModelChipsHtml = (list, activeSel) =>
      list
        .map(
          (m) =>
            `<button type="button" class="model-chip ${activeSel && m.id === activeSel.id ? 'selected' : ''}" data-select-model="${m.id}">${m.id} ${escapeHtml(m.name)}</button>`
        )
        .join('');

    const html = `
      <div class="subtabs">
        <button type="button" class="subtab-btn active" data-subtab="graph">100대 멘탈 모델 지식 그래프 (${models.length}개)</button>
        <button type="button" class="subtab-btn" data-subtab="cases">실전 복합 케이스 시뮬레이터 (${store.data.cases.length}선)</button>
      </div>

      <div class="card stack" style="margin-bottom:14px;">
        <div class="row-between">
          <div class="row">
            <label for="model-search" class="visually-hidden">멘탈 모델 검색</label>
            <input type="search" id="model-search" placeholder="모델 ID, 한글/영문명, 원리 검색..." value="${escapeHtml(state.modelSearch)}" style="min-width:240px;">
            <button type="button" class="btn-secondary btn-sm" id="graph-zoom-in">확대 +</button>
            <button type="button" class="btn-secondary btn-sm" id="graph-zoom-out">축소 −</button>
            <button type="button" class="btn-secondary btn-sm" id="graph-reset-view">초기화</button>
          </div>
          <span class="muted tabular" id="graph-visible-count">표시 중: <strong>${visibleModels.length} / ${models.length}개</strong> (노드 클릭 또는 목록 선택)</span>
        </div>
        <div class="row">
          <button type="button" class="model-chip ${state.domainFilter === 'ALL' ? 'selected' : ''}" data-dom="ALL">전체 (${models.length})</button>
          ${domainCounts
            .map(
              (d) =>
                `<button type="button" class="model-chip ${state.domainFilter === d.code ? 'selected' : ''}" data-dom="${d.code}">${d.code} ${d.label} (${d.count})</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="split-wide">
        <div class="stack">
          <div class="canvas-box">
            <canvas id="models-canvas" aria-label="100대 멘탈 모델 인터랙티브 그래프"></canvas>
            <div id="graph-tooltip" hidden style="position:absolute; pointer-events:none; padding:5px 9px; border-radius:6px; font-size:12px; font-weight:700; background:var(--surface-card); color:var(--text-main); border:1px solid var(--accent); box-shadow:0 4px 12px rgba(0,0,0,0.25);"></div>
          </div>
          <div class="card">
            <h3 id="graph-list-title" style="margin-bottom:8px;">검색/필터 모델 목록 (${visibleModels.length}개)</h3>
            <div class="chip-grid" id="models-accessible-list">
              ${buildModelChipsHtml(visibleModels, sel)}
            </div>
          </div>
        </div>

        <aside class="card stack" id="model-inspector">
          ${buildInspectorHtml(sel)}
        </aside>
      </div>
    `;

    clearAndSetHtml(container, html);

    const canvas = container.querySelector('#models-canvas');
    const positions = computeNodePositions(models);

    function drawGraph() {
      const neighborSet = new Set(sel?.links || []);
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const w = Math.max(320, Math.round(canvas.parentElement.clientWidth || 760));
      const h = 520;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const dark =
        document.querySelector('meta[name="color-scheme"]')?.content === 'dark' ||
        (document.querySelector('meta[name="color-scheme"]')?.content !== 'light' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      ctx.fillStyle = dark ? '#0b1220' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      const scaleX = (w / 880) * state.zoom;
      const scaleY = (h / 540) * state.zoom;
      const toScreen = (pt) => ({
        x: (pt.x * scaleX) + state.panX,
        y: (pt.y * scaleY) + state.panY,
      });

      for (const m of models) {
        if (!visibleSet.has(m.id)) continue;
        const p1 = toScreen(positions.get(m.id));
        for (const lid of m.links || []) {
          if (!visibleSet.has(lid) || !positions.has(lid)) continue;
          const p2 = toScreen(positions.get(lid));
          const isHighlighted = sel && (m.id === sel.id || lid === sel.id);
          ctx.strokeStyle = isHighlighted
            ? (dark ? 'rgba(96, 165, 250, 0.85)' : 'rgba(29, 78, 216, 0.85)')
            : (dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.16)');
          ctx.lineWidth = isHighlighted ? 1.8 : 0.7;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      ctx.font = '10px system-ui, sans-serif';
      for (const m of models) {
        const pt = toScreen(positions.get(m.id));
        const inFilter = visibleSet.has(m.id);
        const isSel = sel && m.id === sel.id;
        const isNeigh = neighborSet.has(m.id);
        const domColor = DOMAIN_META[m.domain]?.color || '#94a3b8';

        ctx.globalAlpha = inFilter ? (isSel || isNeigh ? 1 : 0.85) : 0.12;
        const radius = isSel ? 9.5 : isNeigh ? 7.2 : 5.2;

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = domColor;
        ctx.fill();

        if (isSel || isNeigh) {
          ctx.lineWidth = isSel ? 2.5 : 1.5;
          ctx.strokeStyle = dark ? '#ffffff' : '#0f172a';
          ctx.stroke();
        }

        if (isSel || isNeigh || state.zoom >= 1.35 || (visibleModels.length <= 20 && inFilter)) {
          ctx.fillStyle = dark ? '#f1f5f9' : '#0f172a';
          ctx.textAlign = 'center';
          ctx.fillText(`${m.id} ${m.name}`, pt.x, pt.y - radius - 4);
        }
      }
      ctx.globalAlpha = 1;
    }

    function bindSelectButtons() {
      container.querySelectorAll('[data-select-model], [data-jump-model]').forEach((b) =>
        b.addEventListener('click', () => {
          state.selectedModelId = b.dataset.selectModel || b.dataset.jumpModel;
          sel = models.find((m) => m.id === state.selectedModelId) || sel;
          const insp = container.querySelector('#model-inspector');
          if (insp) clearAndSetHtml(insp, buildInspectorHtml(sel));
          const listEl = container.querySelector('#models-accessible-list');
          if (listEl) clearAndSetHtml(listEl, buildModelChipsHtml(visibleModels, sel));
          bindSelectButtons();
          drawGraph();
        })
      );
    }

    drawGraph();

    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;
    let lastPointerType = 'mouse';
    const activePointers = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = state.zoom;

    const pointerDist = () => {
      const pts = [...activePointers.values()];
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    canvas.addEventListener('pointerdown', (e) => {
      lastPointerType = e.pointerType || 'mouse';
      try { canvas.setPointerCapture?.(e.pointerId); } catch {}
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        pinchStartDist = pointerDist();
        pinchStartZoom = state.zoom;
        dragging = false;
        moved = true;
      } else if (activePointers.size === 1) {
        dragging = true;
        moved = false;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    });
    const tooltipEl = container.querySelector('#graph-tooltip');
    canvas.addEventListener('pointermove', (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size === 2 && pinchStartDist > 10) {
        if (tooltipEl) tooltipEl.hidden = true;
        const curDist = pointerDist();
        state.zoom = Math.max(0.55, Math.min(2.4, pinchStartZoom * (curDist / pinchStartDist)));
        drawGraph();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (!dragging) {
        if (!tooltipEl || e.pointerType === 'touch') return;
        const scaleX = (rect.width / 880) * state.zoom;
        const scaleY = (rect.height / 540) * state.zoom;
        let hit = null;
        let bestD = 16;
        for (const m of visibleModels) {
          const pt = positions.get(m.id);
          const dist = Math.hypot(pt.x * scaleX + state.panX - mx, pt.y * scaleY + state.panY - my);
          if (dist < bestD) { bestD = dist; hit = m; }
        }
        if (hit) {
          tooltipEl.hidden = false;
          tooltipEl.textContent = `${hit.id} · ${hit.name} (${hit.domain})`;
          tooltipEl.style.left = `${Math.min(rect.width - 180, Math.max(8, mx + 12))}px`;
          tooltipEl.style.top = `${Math.max(8, my - 28)}px`;
        } else {
          tooltipEl.hidden = true;
        }
        return;
      }
      if (tooltipEl) tooltipEl.hidden = true;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      state.panX += dx;
      state.panY += dy;
      lastX = e.clientX;
      lastY = e.clientY;
      drawGraph();
    });
    canvas.addEventListener('pointerleave', () => {
      if (tooltipEl) tooltipEl.hidden = true;
    });
    const releasePointer = (e) => {
      if (e && e.pointerId !== undefined) activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinchStartDist = 0;
      if (activePointers.size === 0) dragging = false;
    };
    window.addEventListener('pointerup', releasePointer, { signal: pointerAbortCtrl.signal });
    window.addEventListener('pointercancel', releasePointer, { signal: pointerAbortCtrl.signal });

    canvas.addEventListener('click', (e) => {
      if (moved) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const scaleX = (rect.width / 880) * state.zoom;
      const scaleY = (rect.height / 540) * state.zoom;

      let best = null;
      let bestD = lastPointerType === 'touch' ? 28 : 18;
      for (const m of visibleModels) {
        const pt = positions.get(m.id);
        const sx = pt.x * scaleX + state.panX;
        const sy = pt.y * scaleY + state.panY;
        const dist = Math.hypot(sx - mx, sy - my);
        if (dist < bestD) {
          bestD = dist;
          best = m.id;
        }
      }
      if (best) {
        state.selectedModelId = best;
        sel = models.find((m) => m.id === best) || sel;
        const insp = container.querySelector('#model-inspector');
        if (insp) clearAndSetHtml(insp, buildInspectorHtml(sel));
        const listEl = container.querySelector('#models-accessible-list');
        if (listEl) clearAndSetHtml(listEl, buildModelChipsHtml(visibleModels, sel));
        bindSelectButtons();
        drawGraph();
      }
    });

    container.querySelectorAll('[data-subtab]').forEach((b) =>
      b.addEventListener('click', () => {
        state.subtab = b.dataset.subtab;
        render();
      })
    );
    container.querySelector('#model-search').addEventListener('input', (e) => {
      state.modelSearch = e.target.value;
      visibleModels = filterModelsList(models, state.domainFilter, state.modelSearch);
      visibleSet = new Set(visibleModels.map((m) => m.id));
      if (!visibleSet.has(state.selectedModelId)) {
        sel = visibleModels[0] || sel;
        if (sel) state.selectedModelId = sel.id;
        const insp = container.querySelector('#model-inspector');
        if (insp) clearAndSetHtml(insp, buildInspectorHtml(sel));
      }
      const cntEl = container.querySelector('#graph-visible-count');
      if (cntEl) clearAndSetHtml(cntEl, `표시 중: <strong>${visibleModels.length} / ${models.length}개</strong> (노드 클릭 또는 목록 선택)`);
      const titleEl = container.querySelector('#graph-list-title');
      if (titleEl) titleEl.textContent = `검색/필터 모델 목록 (${visibleModels.length}개)`;
      const listEl = container.querySelector('#models-accessible-list');
      if (listEl) clearAndSetHtml(listEl, buildModelChipsHtml(visibleModels, sel));
      bindSelectButtons();
      drawGraph();
    });
    container.querySelectorAll('[data-dom]').forEach((b) =>
      b.addEventListener('click', () => {
        state.domainFilter = b.dataset.dom;
        render();
      })
    );
    container.querySelector('#graph-zoom-in').addEventListener('click', () => {
      state.zoom = Math.min(2.4, state.zoom + 0.25);
      drawGraph();
    });
    container.querySelector('#graph-zoom-out').addEventListener('click', () => {
      state.zoom = Math.max(0.55, state.zoom - 0.25);
      drawGraph();
    });
    container.querySelector('#graph-reset-view').addEventListener('click', () => {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      drawGraph();
    });
    bindSelectButtons();
  }

  function renderCasesTab() {
    pointerAbortCtrl?.abort();
    pointerAbortCtrl = null;
    const cases = store.data.cases || [];
    const models = store.data.models || [];
    const modelMap = new Map(models.map((m) => [m.id, m]));
    const cats = ['ALL', '경영위기', '정책딜레마', '투자판단', '법·협상분쟁', '과학·기술 이상현상'];

    const filtered = cases.filter((c) => state.caseCategory === 'ALL' || c.category === state.caseCategory);
    const active = cases.find((c) => c.id === state.selectedCaseId) || filtered[0] || cases[0];
    if (active) state.selectedCaseId = active.id;

    const solvedIds = new Set(store.state.caseLogs.map((l) => l.id));

    function getPickDisplayModels() {
      const filteredPick = filterModelsList(models, state.caseModelDomain, state.caseModelSearch);
      const filteredIds = new Set(filteredPick.map((m) => m.id));
      const pinnedSelected = models.filter((m) => state.chosenModels.includes(m.id) && !filteredIds.has(m.id));
      return [...pinnedSelected, ...filteredPick];
    }

    function renderPickChipsHtml() {
      const displayModels = getPickDisplayModels();
      if (!displayModels.length) {
        return '<span class="muted">조건에 맞는 멘탈 모델이 없다.</span>';
      }
      return displayModels
        .map((m) => {
          const sel = state.chosenModels.includes(m.id);
          return `<button type="button" class="model-chip ${sel ? 'selected' : ''}" data-pick-model="${m.id}">${m.id} ${escapeHtml(m.name)}</button>`;
        })
        .join('');
    }

    const html = `
      <div class="subtabs">
        <button type="button" class="subtab-btn" data-subtab="graph">100대 멘탈 모델 지식 그래프 (${models.length}개)</button>
        <button type="button" class="subtab-btn active" data-subtab="cases">실전 복합 케이스 시뮬레이터 (${cases.length}선)</button>
      </div>

      <div class="split-sidebar">
        <aside class="card stack">
          <div>
            <h2 style="margin-bottom:4px;">복합 딜레마 40선</h2>
            <p class="muted" style="margin:0;">완료 케이스: <strong class="tabular">${solvedIds.size} / ${cases.length}</strong></p>
          </div>
          <label for="case-cat-filter" class="visually-hidden">카테고리</label>
          <select id="case-cat-filter">
            ${cats.map((ct) => `<option value="${ct}" ${state.caseCategory === ct ? 'selected' : ''}>${ct === 'ALL' ? '전체 카테고리' : ct}</option>`).join('')}
          </select>
          <div class="scroll-list" id="case-list">
            ${filtered
              .map(
                (c) => `
                <button type="button" class="list-item ${active && c.id === active.id ? 'active' : ''}" data-case-id="${c.id}">
                  <div class="row-between">
                    <strong>${c.id}. ${escapeHtml(state.blindMode ? (c.blindTitle || c.title) : c.title)}</strong>
                    <span class="tag ${solvedIds.has(c.id) ? 'tag-ok' : ''}">${solvedIds.has(c.id) ? '분석됨' : `난이도 ${c.difficulty}`}</span>
                  </div>
                  <span class="muted">${escapeHtml(c.category)}</span>
                </button>`
              )
              .join('')}
          </div>
        </aside>

        <div class="card stack" id="case-workspace">
          ${
            active
              ? `
                <div class="row-between">
                  <span class="tag tag-accent">${active.id} · ${escapeHtml(active.category)}</span>
                  <div class="row">
                    <button type="button" class="${state.blindMode ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-case-blind-mode">
                      ${state.blindMode ? '블라인드 익명 모드 ON' : '블라인드 익명 모드 OFF'}
                    </button>
                    <span class="tag">난이도 ${active.difficulty} / 5</span>
                  </div>
                </div>
                <h2 style="margin:0;">${escapeHtml(state.blindMode ? (active.blindTitle || maskBlindText(active.title)) : active.title)}</h2>
                <div class="card-sub">
                  <p style="margin:0; white-space:pre-line;">${escapeHtml(state.blindMode ? (active.blindSituation || maskBlindText(active.situation)) : active.situation)}</p>
                </div>
                <div>
                  <strong>의사결정 질문:</strong>
                  <p style="margin:4px 0 0; font-weight:700;">${escapeHtml(state.blindMode ? maskBlindText(active.blindQuestion || active.question) : active.question)}</p>
                </div>

                <div class="stack">
                  <div class="row-between">
                    <label for="case-model-pick"><strong>1단계. 적용할 멘탈 모델 3~5개 조합 선택</strong></label>
                    <span id="case-chosen-count" class="tag ${state.chosenModels.length >= 3 && state.chosenModels.length <= 5 ? 'tag-ok' : 'tag-warn'}">선택: ${state.chosenModels.length} / 5</span>
                  </div>
                  <div class="row">
                    <input type="search" id="case-model-search" aria-label="케이스 모델 검색" placeholder="모델 ID·이름·원리 검색..." value="${escapeHtml(state.caseModelSearch)}" style="flex:1; min-width:180px;">
                    <select id="case-model-domain" aria-label="케이스 모델 영역 필터" style="width:auto; min-width:150px;">
                      <option value="ALL" ${state.caseModelDomain === 'ALL' ? 'selected' : ''}>전체 영역 (${models.length})</option>
                      ${DOMAINS.map((d) => `<option value="${d}" ${state.caseModelDomain === d ? 'selected' : ''}>${d} · ${DOMAIN_META[d].label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="chip-grid" id="case-model-pick">
                    ${renderPickChipsHtml()}
                  </div>
                </div>

                <div class="grid-3">
                  <div>
                    <label for="case-eff1"><strong>2단계. 1차 직접 파급효과</strong></label>
                    <textarea id="case-eff1" placeholder="즉시 발생하는 직접 결과...">${escapeHtml(state.eff1)}</textarea>
                  </div>
                  <div>
                    <label for="case-eff2"><strong>2차 연쇄 반응</strong></label>
                    <textarea id="case-eff2" placeholder="이해관계자 적응과 역효과...">${escapeHtml(state.eff2)}</textarea>
                  </div>
                  <div>
                    <label for="case-eff3"><strong>3차 시스템 균형/역설</strong></label>
                    <textarea id="case-eff3" placeholder="장기 구조 변화와 피드백 루프...">${escapeHtml(state.eff3)}</textarea>
                  </div>
                </div>

                <div>
                  <label for="case-ev-note"><strong>기대값(EV) · 꼬리위험 비대칭 정량 판단 (선택)</strong></label>
                  <input type="text" id="case-ev-note" value="${escapeHtml(state.evNote)}" placeholder="예: 성공 시 +15% 이익(확률 60%) vs 실패 시 파산 꼬리위험(확률 15%)" style="width:100%;">
                </div>

                <div class="row">
                  <button type="button" class="btn-primary" id="case-submit-btn">분석 제출 및 모범·맹점 대조</button>
                  <button type="button" class="btn-secondary" id="case-reset-btn">입력 초기화</button>
                </div>

                ${
                  state.caseResult && state.caseResult.caseId === active.id
                    ? `
                      <hr>
                      <div class="card-sub stack" id="case-result-box">
                        <div class="row-between">
                          <h3 style="margin:0;">대조 결과: 핵심 모델 적중률 ${state.caseResult.overlapPct}% (${state.caseResult.caught.length}/${active.keyModels.length})</h3>
                          <span class="tag ${state.caseResult.overlapPct >= 60 ? 'tag-ok' : 'tag-warn'}">${state.caseResult.overlapPct >= 60 ? '양호' : '맹점 점검 필요'}</span>
                        </div>
                        <div>
                          <strong>핵심 모델 비교:</strong>
                          <div class="row" style="margin-top:6px;">
                            ${active.keyModels
                              .map((mid) => {
                                const hit = state.caseResult.caught.includes(mid);
                                const mm = modelMap.get(mid);
                                return `<span class="tag ${hit ? 'tag-ok' : 'tag-bad'}">${hit ? '✓ 적중' : '✗ 누락'} ${mid} ${escapeHtml(mm?.name || '')}</span>`;
                              })
                              .join('')}
                          </div>
                        </div>
                        <div>
                          <strong>모범 다각도 분석 (${escapeHtml(active.title)}):</strong>
                          <p style="margin:4px 0 0;">${escapeHtml(active.analysis)}</p>
                        </div>
                        ${
                          active.evReference
                            ? `<div class="card" id="case-ev-reference">
                                 <strong>의사결정 시점 정량 기대값(EV) · 비대칭 꼬리위험 기준:</strong>
                                 <p style="margin:4px 0 0;">${escapeHtml(active.evReference)}</p>
                               </div>`
                            : ''
                        }
                        <div class="card" id="case-user-vs-ref">
                          <strong>내 1·2·3차 파급효과 &amp; EV 판단 대조 기록:</strong>
                          <div class="grid-3" style="margin-top:6px;">
                            <div class="card-sub"><span class="muted">내 1차 효과</span><p style="margin:4px 0 0;">${escapeHtml(state.caseResult.userEff1 || '(미입력)')}</p></div>
                            <div class="card-sub"><span class="muted">내 2차 효과</span><p style="margin:4px 0 0;">${escapeHtml(state.caseResult.userEff2 || '(미입력)')}</p></div>
                            <div class="card-sub"><span class="muted">내 3차 효과</span><p style="margin:4px 0 0;">${escapeHtml(state.caseResult.userEff3 || '(미입력)')}</p></div>
                          </div>
                          <div class="card-sub" style="margin-top:6px;"><span class="muted">내 EV 가설:</span> ${escapeHtml(state.caseResult.userEvNote || '(미입력)')}</div>
                        </div>
                        <div class="grid-3">
                          <div class="card"><strong>모범 1차 효과</strong><ul>${active.effects.first.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>
                          <div class="card"><strong>모범 2차 효과</strong><ul>${active.effects.second.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>
                          <div class="card"><strong>모범 3차 효과</strong><ul>${active.effects.third.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>
                        </div>
                        <div class="card">
                          <strong>가장 흔한 오답 직관 (Common Trap):</strong>
                          <p style="margin:4px 0 0; color: var(--bad);">${escapeHtml(active.commonTrap)}</p>
                        </div>
                        <div>
                          <strong>놓친 맹점(Blind Spots) 자가 체크:</strong>
                          <div class="stack" style="gap:6px; margin-top:6px;">
                            ${active.blindSpots
                              .map(
                                (bs, bi) => `
                                <label class="row" style="cursor:pointer;">
                                  <input type="checkbox" class="bs-check" data-bs-idx="${bi}" ${state.caseResult.missedChecks[bi] ? 'checked' : ''}>
                                  <span>내가 놓친 맹점: ${escapeHtml(bs)}</span>
                                </label>`
                              )
                              .join('')}
                          </div>
                        </div>
                      </div>`
                    : ''
                }
              `
              : '<p class="muted">표시할 케이스가 없다.</p>'
          }
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    container.querySelectorAll('[data-subtab]').forEach((b) =>
      b.addEventListener('click', () => {
        state.subtab = b.dataset.subtab;
        render();
      })
    );
    container.querySelector('#case-cat-filter').addEventListener('change', (e) => {
      state.caseCategory = e.target.value;
      render();
    });
    container.querySelectorAll('[data-case-id]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedCaseId = b.dataset.caseId;
        state.chosenModels = [];
        state.eff1 = '';
        state.eff2 = '';
        state.eff3 = '';
        state.evNote = '';
        state.caseResult = null;
        render();
      })
    );
    function updateCasePickUi() {
      const pickBox = container.querySelector('#case-model-pick');
      const countEl = container.querySelector('#case-chosen-count');
      if (pickBox) clearAndSetHtml(pickBox, renderPickChipsHtml());
      if (countEl) {
        countEl.textContent = `선택: ${state.chosenModels.length} / 5`;
        countEl.className = `tag ${state.chosenModels.length >= 3 && state.chosenModels.length <= 5 ? 'tag-ok' : 'tag-warn'}`;
      }
    }
    container.querySelector('#case-model-search')?.addEventListener('input', (e) => {
      state.caseModelSearch = e.target.value;
      updateCasePickUi();
    });
    container.querySelector('#case-model-domain')?.addEventListener('change', (e) => {
      state.caseModelDomain = e.target.value;
      updateCasePickUi();
    });
    container.querySelector('#case-model-pick')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick-model]');
      if (!b) return;
      const mid = b.dataset.pickModel;
      if (state.chosenModels.includes(mid)) {
        state.chosenModels = state.chosenModels.filter((x) => x !== mid);
      } else if (state.chosenModels.length < 5) {
        state.chosenModels = [...state.chosenModels, mid];
      } else {
        appApi?.showBanner?.('최대 5개까지만 조합할 수 있다.', true);
        return;
      }
      updateCasePickUi();
    });
    container.querySelector('#btn-case-blind-mode')?.addEventListener('click', () => {
      state.blindMode = !state.blindMode;
      render();
    });
    container.querySelector('#case-eff1')?.addEventListener('input', (e) => { state.eff1 = e.target.value; });
    container.querySelector('#case-eff2')?.addEventListener('input', (e) => { state.eff2 = e.target.value; });
    container.querySelector('#case-eff3')?.addEventListener('input', (e) => { state.eff3 = e.target.value; });
    container.querySelector('#case-ev-note')?.addEventListener('input', (e) => { state.evNote = e.target.value; });
    container.querySelector('#case-reset-btn')?.addEventListener('click', () => {
      state.chosenModels = [];
      state.eff1 = '';
      state.eff2 = '';
      state.eff3 = '';
      state.evNote = '';
      state.caseResult = null;
      render();
    });
    container.querySelector('#case-submit-btn')?.addEventListener('click', () => {
      if (!active) return;
      if (state.chosenModels.length < 3) {
        appApi?.showBanner?.('최소 3개(최대 5개)의 멘탈 모델을 선택하라.', true);
        return;
      }
      if (state.eff1.trim().length < 15 || state.eff2.trim().length < 15 || state.eff3.trim().length < 15) {
        appApi?.showBanner?.('1·2·3차 파급효과를 각각 최소 15자 이상 구체적으로 작성하라.', true);
        return;
      }
      const caught = active.keyModels.filter((m) => state.chosenModels.includes(m));
      const missed = active.keyModels.filter((m) => !state.chosenModels.includes(m));
      const overlapPct = Math.round((caught.length / Math.max(1, active.keyModels.length)) * 100);
      const missedChecks = active.blindSpots.map(() => false);
      state.caseResult = {
        caseId: active.id,
        caught,
        missed,
        overlapPct,
        missedChecks,
        userEff1: state.eff1.trim(),
        userEff2: state.eff2.trim(),
        userEff3: state.eff3.trim(),
        userEvNote: state.evNote.trim(),
      };
      store.logCaseAttempt({
        id: active.id,
        title: active.title,
        category: active.category,
        chosenModels: [...state.chosenModels],
        overlapPct,
        missedModels: missed,
        blindSpotsMissed: [],
        eff1: state.eff1.trim(),
        eff2: state.eff2.trim(),
        eff3: state.eff3.trim(),
        evNote: state.evNote.trim(),
        blindMode: state.blindMode,
      });
      render();
    });
    container.querySelectorAll('.bs-check').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        if (!state.caseResult || !active) return;
        const idx = Number(e.target.dataset.bsIdx);
        state.caseResult.missedChecks[idx] = e.target.checked;
        const checkedSpots = active.blindSpots.filter((_, bi) => state.caseResult.missedChecks[bi]);
        store.updateLastCaseBlindSpots(active.id, checkedSpots);
        if (e.target.checked) {
          store.addBacklogItem({
            title: `케이스 [${active.id}] 맹점 #${idx + 1} 복습`,
            detail: active.blindSpots[idx],
            source: '엔진 1 (맹점 체크)',
            chapters: [15, 16],
            priority: 'medium',
          });
        }
      });
    });
  }

  function render() {
    if (state.subtab === 'graph') renderGraphTab();
    else renderCasesTab();
  }

  render();
  return () => {
    pointerAbortCtrl?.abort();
    pointerAbortCtrl = null;
  };
}
