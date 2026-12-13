import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';

export function renderMemoryView(container, store, navContext = {}, appApi) {
  let pointerAbortCtrl = null;
  const state = {
    subtab: navContext.subtab || 'palace', // 'palace' | 'feynman'
    // Palace state
    selectedPalaceId: store.state.palaces[0]?.id || 'palace-brain-hw',
    selectedLocusIdx: 0,
    placeMode: false,
    drillMode: null, // null | 'forward' | 'reverse' | 'random'
    drillOrder: [],
    drillPos: 0,
    drillAnswerShown: false,
    drillInput: '',
    drillScores: [],
    lastDrillSummary: null,
    newPalaceOpen: false,
    // Feynman state
    fieldFilter: 'ALL',
    selectedPassageId: store.data.feynman[0]?.id || 'P01',
    customFormOpen: false,
    fyCore: '',
    fyKid: '',
    fyRed: [
      { attack: '', defense: '' },
      { attack: '', defense: '' },
      { attack: '', defense: '' },
    ],
    fyRubric: [false, false, false, false, false, false, false],
    fyResult: null,
  };

  function getActivePalace() {
    return store.state.palaces.find((p) => p.id === state.selectedPalaceId) || store.state.palaces[0];
  }

  function renderPalaceTab() {
    const palaces = store.state.palaces;
    const palace = getActivePalace();
    if (palace) state.selectedPalaceId = palace.id;
    const loci = palace?.loci || [];
    if (state.selectedLocusIdx >= loci.length) state.selectedLocusIdx = Math.max(0, loci.length - 1);
    const activeLocus = loci[state.selectedLocusIdx] || null;

    const dueLabel = palace?.sm2?.dueAt
      ? `다음 복습: ${new Date(palace.sm2.dueAt).toLocaleDateString('ko-KR')} (간격 ${palace.sm2.interval}일, EF ${palace.sm2.ef})`
      : '초회 인출 테스트 대기 중';

    const drillCurrentLocus =
      state.drillMode && state.drillOrder.length
        ? loci[state.drillOrder[state.drillPos]]
        : null;

    const html = `
      <div class="subtabs">
        <button type="button" class="subtab-btn active" data-subtab="palace">비주얼 기억의 궁전 설계기 (${palaces.length}궁전)</button>
        <button type="button" class="subtab-btn" data-subtab="feynman">파인만 4단계 논리 해체 스튜디오 (${store.data.feynman.length}선)</button>
      </div>

      <div class="split-sidebar">
        <aside class="card stack">
          <div class="row-between">
            <h2 style="margin:0;">궁전 목록</h2>
            <button type="button" class="btn-secondary btn-sm" id="btn-toggle-new-palace">+ 새 궁전</button>
          </div>
          ${
            state.newPalaceOpen
              ? `<div class="card-sub stack" id="new-palace-form">
                   <label for="np-name">궁전 이름</label>
                   <input type="text" id="np-name" placeholder="예: 제3궁전: 본가 아파트 거실-주방">
                   <label for="np-layout">평면 구조</label>
                   <select id="np-layout">
                     <option value="studio">오픈 스튜디오(6구획)</option>
                     <option value="museum">대칭 전시관(회랑형)</option>
                     <option value="library">복도형 서재(직선 동선)</option>
                   </select>
                   <button type="button" class="btn-primary btn-sm" id="btn-create-palace">생성</button>
                 </div>`
              : ''
          }
          <div class="scroll-list">
            ${palaces
              .map(
                (p) => `
                <button type="button" class="list-item ${palace && p.id === palace.id ? 'active' : ''}" data-palace-id="${p.id}">
                  <div class="row-between">
                    <strong>${escapeHtml(p.name)}</strong>
                    <span class="tag">${p.loci.length} 거점</span>
                  </div>
                  <span class="muted">평면: ${escapeHtml(p.layout)} · 간격 ${p.sm2?.interval || 1}일</span>
                </button>`
              )
              .join('')}
          </div>

          <hr>
          <div class="stack">
            <strong>거점 경로 목록 (클릭 선택)</strong>
            <div class="scroll-list" style="max-height:220px;">
              ${loci
                .map(
                  (l, idx) => `
                  <button type="button" class="list-item ${idx === state.selectedLocusIdx ? 'active' : ''}" data-locus-idx="${idx}">
                    <strong>#${idx + 1} ${escapeHtml(l.label)}</strong>
                    <span class="muted">${escapeHtml(l.concept)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </div>
        </aside>

        <div class="stack">
          <div class="card stack">
            <div class="row-between">
              <div>
                <h2 style="margin:0;">${escapeHtml(palace?.name || '기억의 궁전')}</h2>
                <span class="muted">${escapeHtml(dueLabel)}</span>
              </div>
              <div class="row">
                <button type="button" class="${state.placeMode ? 'btn-primary' : 'btn-secondary'} btn-sm" id="btn-toggle-place">
                  ${state.placeMode ? '거점 배치 모드 ON (캔버스 클릭)' : '+ 캔버스에 거점 배치'}
                </button>
                <button type="button" class="btn-secondary btn-sm" id="btn-add-locus-direct">+ 거점 즉시 추가</button>
              </div>
            </div>

            <div class="canvas-box">
              <canvas id="palace-canvas" aria-label="2D 기억의 궁전 평면도"></canvas>
            </div>

            <div class="row">
              <strong>인출 테스트 시작:</strong>
              <button type="button" class="btn-primary btn-sm" data-start-drill="forward">순방향 인출</button>
              <button type="button" class="btn-secondary btn-sm" data-start-drill="reverse">역순 인출</button>
              <button type="button" class="btn-secondary btn-sm" data-start-drill="random">무작위 인출</button>
              ${state.drillMode ? '<button type="button" class="btn-ghost btn-sm" id="btn-exit-drill">테스트 종료</button>' : ''}
            </div>
          </div>

          ${
            state.drillMode && drillCurrentLocus
              ? `<div class="card stack" id="palace-drill-box" style="border-color: var(--accent);">
                   <div class="row-between">
                     <span class="tag tag-accent">인출 모드: ${state.drillMode === 'forward' ? '순방향' : state.drillMode === 'reverse' ? '역순' : '무작위'}</span>
                     <span class="tabular">진행: ${state.drillPos + 1} / ${state.drillOrder.length}</span>
                   </div>
                   <h3 style="margin:0;">거점 #${state.drillOrder[state.drillPos] + 1}: ${escapeHtml(drillCurrentLocus.label)} (PAO 힌트 없음)</h3>
                   <label for="drill-recall-input">이 거점에 결합된 개념·조문·수치를 인출해 적으라:</label>
                   <input type="text" id="drill-recall-input" value="${escapeHtml(state.drillInput)}" placeholder="기억에서 꺼낸 핵심 내용...">
                   <div class="row">
                     <button type="button" class="btn-primary btn-sm" id="btn-drill-reveal">정답 확인</button>
                   </div>
                   ${
                     state.drillAnswerShown
                       ? `<div class="card-sub stack">
                            <div><strong>원래 결합 개념:</strong> ${escapeHtml(drillCurrentLocus.concept)}</div>
                            <div><strong>PAO 태그:</strong> ${escapeHtml(drillCurrentLocus.pao || '없음')}</div>
                            <div><strong>시각 결합 장면:</strong> ${escapeHtml(drillCurrentLocus.vivid)}</div>
                            <div class="row">
                              <span>인출 품질 평가(SM-2):</span>
                              <button type="button" class="btn-danger btn-sm" data-drill-q="1">1 (망각·리셋)</button>
                              <button type="button" class="btn-secondary btn-sm" data-drill-q="3">3 (어렵게 인출)</button>
                              <button type="button" class="btn-primary btn-sm" data-drill-q="5">5 (즉각 인출)</button>
                            </div>
                          </div>`
                       : ''
                   }
                 </div>`
              : state.lastDrillSummary && state.lastDrillSummary.palaceId === palace?.id
                ? `<div class="card-sub stack" id="palace-drill-summary" style="border-color: var(--ok);">
                     <div class="row-between">
                       <strong>전체 거점 SM-2 인출 드릴 집계 완료 (${state.lastDrillSummary.total}개 거점)</strong>
                       <span class="tag tag-ok">반영 품질 q=${state.lastDrillSummary.aggQ} · 다음 간격 ${state.lastDrillSummary.interval}일 (EF ${state.lastDrillSummary.ef})</span>
                     </div>
                     <p class="muted" style="margin:0;">전체 ${state.lastDrillSummary.total}개 거점 중 망각(q&lt;3) 거점 ${state.lastDrillSummary.forgotten}개. 망각 거점이 1개라도 존재하면 최저 점수 기준으로 SM-2 복습 주기를 즉시 1일로 리셋한다.</p>
                   </div>`
                : ''
          }

          ${
            activeLocus
              ? `<div class="card stack" id="locus-editor">
                   <div class="row-between">
                     <h3 style="margin:0;">거점 #${state.selectedLocusIdx + 1} 상세 편집</h3>
                     <button type="button" class="btn-danger btn-sm" id="btn-del-locus" ${loci.length <= 1 ? 'disabled' : ''}>거점 삭제</button>
                   </div>
                   <div class="grid-3">
                     <div>
                       <label for="loc-label">공간 거점명</label>
                       <input type="text" id="loc-label" value="${escapeHtml(activeLocus.label)}">
                     </div>
                     <div>
                       <label for="loc-concept">암기 대상 개념/법조문</label>
                       <input type="text" id="loc-concept" value="${escapeHtml(activeLocus.concept)}">
                     </div>
                     <div>
                       <label for="loc-pao">PAO 00-99 태그</label>
                       <input type="text" id="loc-pao" value="${escapeHtml(activeLocus.pao || '')}">
                     </div>
                   </div>
                   <div>
                     <label for="loc-vivid">과장·다감각 상호작용 장면 (정교화 인코딩)</label>
                     <textarea id="loc-vivid" style="min-height:70px;">${escapeHtml(activeLocus.vivid)}</textarea>
                   </div>
                   <div class="row">
                     <button type="button" class="btn-primary btn-sm" id="btn-save-locus">거점 변경 저장</button>
                   </div>
                 </div>`
              : ''
          }
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    // Draw Palace 2D Canvas
    const canvas = container.querySelector('#palace-canvas');
    function drawPalace() {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const w = Math.max(320, Math.round(canvas.parentElement.clientWidth || 720));
      const h = 340;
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

      ctx.fillStyle = dark ? '#0d1526' : '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Architectural floorplan walls
      ctx.strokeStyle = dark ? '#334155' : '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      // Room partitions by layout
      ctx.setLineDash([5, 4]);
      if (palace?.layout === 'museum') {
        ctx.strokeRect(w * 0.3, h * 0.28, w * 0.4, h * 0.44);
      } else if (palace?.layout === 'library') {
        ctx.beginPath();
        ctx.moveTo(18, h * 0.5);
        ctx.lineTo(w - 18, h * 0.5);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(w * 0.48, 18);
        ctx.lineTo(w * 0.48, h * 0.52);
        ctx.moveTo(18, h * 0.55);
        ctx.lineTo(w * 0.72, h * 0.55);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Route arrows
      for (let i = 0; i < loci.length - 1; i++) {
        const a = loci[i];
        const b = loci[i + 1];
        const x1 = a.x * w;
        const y1 = a.y * h;
        const x2 = b.x * w;
        const y2 = b.y * h;
        ctx.strokeStyle = dark ? 'rgba(96, 165, 250, 0.5)' : 'rgba(29, 78, 216, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Arrowhead
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        ctx.fillStyle = dark ? '#60a5fa' : '#1d4ed8';
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * 7, my + Math.sin(ang) * 7);
        ctx.lineTo(mx + Math.cos(ang + 2.5) * 6, my + Math.sin(ang + 2.5) * 6);
        ctx.lineTo(mx + Math.cos(ang - 2.5) * 6, my + Math.sin(ang - 2.5) * 6);
        ctx.closePath();
        ctx.fill();
      }

      // Loci nodes
      loci.forEach((l, idx) => {
        const px = l.x * w;
        const py = l.y * h;
        const isSel = idx === state.selectedLocusIdx;
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 16 : 13, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? (dark ? '#60a5fa' : '#1d4ed8') : (dark ? '#1e293b' : '#ffffff');
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = isSel ? (dark ? '#ffffff' : '#0f172a') : (dark ? '#60a5fa' : '#1d4ed8');
        ctx.stroke();

        ctx.fillStyle = isSel ? (dark ? '#090d16' : '#ffffff') : (dark ? '#f1f5f9' : '#0f172a');
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(idx + 1), px, py + 4);

        ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a';
        ctx.font = '11.5px system-ui, sans-serif';
        ctx.fillText(l.label, px, py + 28);
      });
    }
    drawPalace();

    let dragIdx = -1;
    let draggedMoved = false;

    canvas.addEventListener('pointerdown', (e) => {
      if (!palace || state.placeMode) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let hit = -1;
      let best = e.pointerType === 'touch' ? 34 : 24;
      loci.forEach((l, idx) => {
        const d = Math.hypot(l.x * rect.width - mx, l.y * rect.height - my);
        if (d < best) { best = d; hit = idx; }
      });
      if (hit >= 0) {
        dragIdx = hit;
        draggedMoved = false;
        state.selectedLocusIdx = hit;
        try { canvas.setPointerCapture?.(e.pointerId); } catch {}
        drawPalace();
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (dragIdx < 0 || !palace) return;
      const rect = canvas.getBoundingClientRect();
      draggedMoved = true;
      loci[dragIdx].x = Number(Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width)).toFixed(3));
      loci[dragIdx].y = Number(Math.max(0.1, Math.min(0.88, (e.clientY - rect.top) / rect.height)).toFixed(3));
      drawPalace();
    });

    const finishPalaceDrag = () => {
      if (dragIdx >= 0 && palace) {
        const wasMoved = draggedMoved;
        dragIdx = -1;
        draggedMoved = false;
        if (wasMoved) {
          store.upsertPalace(palace);
          render();
        }
      }
    };
    window.addEventListener('pointerup', finishPalaceDrag, { signal: pointerAbortCtrl.signal });
    window.addEventListener('pointercancel', finishPalaceDrag, { signal: pointerAbortCtrl.signal });

    canvas.addEventListener('click', (e) => {
      if (!palace || draggedMoved) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.1, Math.min(0.88, (e.clientY - rect.top) / rect.height));

      if (state.placeMode) {
        const nextNum = palace.loci.length + 1;
        palace.loci.push({
          id: `L${Date.now()}`,
          x: Number(nx.toFixed(3)),
          y: Number(ny.toFixed(3)),
          label: `새 거점 ${nextNum}`,
          concept: '여기에 결합할 핵심 개념을 입력하라',
          pao: '00 인물',
          vivid: '거점 사물과 개념이 물리적으로 충돌·변형되는 생생한 장면을 서술하라.',
        });
        state.selectedLocusIdx = palace.loci.length - 1;
        state.placeMode = false;
        store.upsertPalace(palace);
        render();
        return;
      }

      // Otherwise hit-test existing locus
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let hit = -1;
      let best = 24;
      loci.forEach((l, idx) => {
        const d = Math.hypot(l.x * rect.width - mx, l.y * rect.height - my);
        if (d < best) {
          best = d;
          hit = idx;
        }
      });
      if (hit >= 0) {
        state.selectedLocusIdx = hit;
        render();
      }
    });

    // Event bindings
    container.querySelectorAll('[data-subtab]').forEach((b) =>
      b.addEventListener('click', () => {
        state.subtab = b.dataset.subtab;
        render();
      })
    );
    container.querySelector('#btn-toggle-new-palace').addEventListener('click', () => {
      state.newPalaceOpen = !state.newPalaceOpen;
      render();
    });
    container.querySelector('#btn-create-palace')?.addEventListener('click', () => {
      const name = container.querySelector('#np-name').value.trim();
      const layout = container.querySelector('#np-layout').value;
      if (!name) return;
      const np = {
        id: `palace-${Date.now()}`,
        name,
        layout,
        createdAt: Date.now(),
        loci: [
          { id: 'L1', x: 0.18, y: 0.28, label: '입구 문턱', concept: '첫 번째 핵심 개념', pao: '01', vivid: '문턱이 번쩍이며 첫 개념이 각인된다.' },
        ],
        sm2: { repetition: 0, interval: 1, ef: 2.5, dueAt: 0 },
      };
      store.upsertPalace(np);
      state.selectedPalaceId = np.id;
      state.selectedLocusIdx = 0;
      state.newPalaceOpen = false;
      render();
    });
    container.querySelectorAll('[data-palace-id]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedPalaceId = b.dataset.palaceId;
        state.selectedLocusIdx = 0;
        state.drillMode = null;
        render();
      })
    );
    container.querySelectorAll('[data-locus-idx]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedLocusIdx = Number(b.dataset.locusIdx);
        render();
      })
    );
    container.querySelector('#btn-toggle-place').addEventListener('click', () => {
      state.placeMode = !state.placeMode;
      render();
    });
    container.querySelector('#btn-add-locus-direct').addEventListener('click', () => {
      if (!palace) return;
      const n = palace.loci.length + 1;
      palace.loci.push({
        id: `L${Date.now()}`,
        x: Number((0.15 + ((n * 0.17) % 0.72)).toFixed(3)),
        y: Number((0.25 + (n % 2) * 0.45).toFixed(3)),
        label: `거점 ${n}`,
        concept: `핵심 명제 ${n}`,
        pao: String(n % 100).padStart(2, '0'),
        vivid: `거점 ${n}에서 개념이 폭발적으로 변형되는 시각 장면.`,
      });
      state.selectedLocusIdx = palace.loci.length - 1;
      store.upsertPalace(palace);
      render();
    });
    container.querySelector('#btn-save-locus')?.addEventListener('click', () => {
      if (!palace || !activeLocus) return;
      activeLocus.label = container.querySelector('#loc-label').value.trim() || activeLocus.label;
      activeLocus.concept = container.querySelector('#loc-concept').value.trim() || activeLocus.concept;
      activeLocus.pao = container.querySelector('#loc-pao').value.trim();
      activeLocus.vivid = container.querySelector('#loc-vivid').value.trim();
      store.upsertPalace(palace);
      render();
    });
    container.querySelector('#btn-del-locus')?.addEventListener('click', () => {
      if (!palace || palace.loci.length <= 1) return;
      palace.loci.splice(state.selectedLocusIdx, 1);
      state.selectedLocusIdx = Math.max(0, state.selectedLocusIdx - 1);
      store.upsertPalace(palace);
      render();
    });

    // Drills
    container.querySelectorAll('[data-start-drill]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!loci.length) return;
        const mode = b.dataset.startDrill;
        const idxs = loci.map((_, i) => i);
        if (mode === 'reverse') idxs.reverse();
        else if (mode === 'random') {
          for (let i = idxs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
          }
        }
        state.drillMode = mode;
        state.drillOrder = idxs;
        state.drillPos = 0;
        state.drillAnswerShown = false;
        state.drillInput = '';
        state.drillScores = [];
        state.lastDrillSummary = null;
        render();
      })
    );
    container.querySelector('#btn-exit-drill')?.addEventListener('click', () => {
      state.drillMode = null;
      state.drillScores = [];
      render();
    });
    container.querySelector('#drill-recall-input')?.addEventListener('input', (e) => {
      state.drillInput = e.target.value;
    });
    container.querySelector('#btn-drill-reveal')?.addEventListener('click', () => {
      state.drillAnswerShown = true;
      render();
    });
    container.querySelectorAll('[data-drill-q]').forEach((b) =>
      b.addEventListener('click', () => {
        const q = Number(b.dataset.drillQ);
        state.drillScores.push(q);
        if (state.drillPos + 1 < state.drillOrder.length) {
          state.drillPos += 1;
          state.drillAnswerShown = false;
          state.drillInput = '';
        } else {
          const scores = state.drillScores.length ? state.drillScores : [q];
          const minQ = Math.min(...scores);
          const avgQ = Math.round(scores.reduce((a, x) => a + x, 0) / scores.length);
          const aggQ = minQ <= 2 ? minQ : avgQ;
          const updated = store.updatePalaceSM2(palace.id, aggQ, scores);
          state.lastDrillSummary = {
            palaceId: palace.id,
            total: scores.length,
            forgotten: scores.filter((x) => x < 3).length,
            aggQ,
            interval: updated?.interval || 1,
            ef: updated?.ef || 2.5,
          };
          state.drillMode = null;
        }
        render();
      })
    );
  }

  function renderFeynmanTab() {
    const passages = store.data.feynman || [];
    const fields = ['ALL', ...new Set(passages.map((p) => p.field))];
    const filtered = passages.filter((p) => state.fieldFilter === 'ALL' || p.field === state.fieldFilter);
    const active = passages.find((p) => p.id === state.selectedPassageId) || filtered[0] || passages[0];
    if (active) state.selectedPassageId = active.id;

    const latestByPassage = new Map();
    for (const log of store.state.feynmanLogs) latestByPassage.set(log.passageId, log);

    const detectViolations = (text) => {
      if (!active) return [];
      const low = text.toLowerCase();
      return (active.jargon || []).filter((j) => j && low.includes(j.toLowerCase()));
    };
    const violations = detectViolations(state.fyKid);

    const rubricItems = [
      '1. 숨은 전제와 경계조건을 누락 없이 명시했다',
      '2. 현상의 원인과 인과 메커니즘이 순환논리 없이 연결된다',
      '3. 금지된 전문용어를 쓰지 않고 일상 언어로 치환했다',
      '4. 사용한 비유가 실제 구조(관계)와 어긋나지 않는다',
      '5. 이 법칙이 깨지거나 적용되지 않는 반례를 말할 수 있다',
      '6. 3가지 레드팀 반론에 대해 구체적 근거로 방어했다',
      '7. 원문을 덮고 60초 안에 핵심 논리를 재구축할 수 있다',
    ];

    const html = `
      <div class="subtabs">
        <button type="button" class="subtab-btn" data-subtab="palace">비주얼 기억의 궁전 설계기 (${store.state.palaces.length}궁전)</button>
        <button type="button" class="subtab-btn active" data-subtab="feynman">파인만 4단계 논리 해체 스튜디오 (${passages.length}선)</button>
      </div>

      <div class="split-sidebar">
        <aside class="card stack">
          <div class="row-between">
            <h2 style="margin:0;">고난도 지문 (${passages.length}선)</h2>
            <button type="button" class="btn-secondary btn-sm" id="btn-toggle-custom-fy">+ 직접 입력</button>
          </div>
          ${
            state.customFormOpen
              ? `<div class="card-sub stack" id="custom-fy-form">
                   <label for="cfy-title">주제</label>
                   <input type="text" id="cfy-title" placeholder="예: 나비에-스토크스 방정식의 점성항">
                   <label for="cfy-field">분야</label>
                   <input type="text" id="cfy-field" value="물리">
                   <label for="cfy-text">원문 지문</label>
                   <textarea id="cfy-text" placeholder="해체할 고난도 개념/조문 원문..."></textarea>
                   <label for="cfy-jargon">금지 전문용어 (쉼표 구분)</label>
                   <input type="text" id="cfy-jargon" placeholder="점성, 전단응력, 층류, 레이놀즈수">
                   <button type="button" class="btn-primary btn-sm" id="btn-save-custom-fy">등록</button>
                 </div>`
              : ''
          }
          <label for="fy-field-filter" class="visually-hidden">분야 필터</label>
          <select id="fy-field-filter">
            ${fields.map((f) => `<option value="${f}" ${state.fieldFilter === f ? 'selected' : ''}>${f === 'ALL' ? '전체 분야' : f}</option>`).join('')}
          </select>
          ${(() => {
            const now = Date.now();
            const queue = [...latestByPassage.values()].sort(
              (a, b) => (a.sm2?.dueAt ?? 0) - (b.sm2?.dueAt ?? 0)
            );
            const dueNow = queue.filter((x) => (x.sm2?.dueAt ?? 0) <= now).length;
            return `
              <div class="card-sub stack" id="fy-due-queue">
                <div class="row-between">
                  <strong>SM-2 복습 대기열</strong>
                  <span class="tag ${dueNow > 0 ? 'tag-warn' : 'tag-ok'}">즉시 ${dueNow} / 예약 ${queue.length}</span>
                </div>
                ${
                  queue.length
                    ? `<div class="stack" style="gap:6px; max-height:150px; overflow-y:auto;">
                         ${queue
                           .slice(0, 6)
                           .map((item) => {
                             const isDue = (item.sm2?.dueAt ?? 0) <= now;
                             return `
                               <button type="button" class="list-item" data-fy-id="${escapeHtml(item.passageId)}">
                                 <div class="row-between">
                                   <span>${escapeHtml(item.passageId)} · ${escapeHtml(item.title)}</span>
                                   <span class="tag ${isDue ? 'tag-warn' : 'tag-accent'}">${isDue ? '복습 도래' : `${item.sm2?.interval ?? 1}일 후`}</span>
                                 </div>
                               </button>`;
                           })
                           .join('')}
                       </div>`
                    : '<p class="muted" style="margin:0;">지문을 1회 이상 검증하면 SM-2 복습 주기가 여기에 예약된다.</p>'
                }
              </div>`;
          })()}
          <div class="scroll-list">
            ${filtered
              .map((p) => {
                const prev = latestByPassage.get(p.id);
                return `
                  <button type="button" class="list-item ${active && p.id === active.id ? 'active' : ''}" data-fy-id="${p.id}">
                    <div class="row-between">
                      <strong>${escapeHtml(p.id)}. ${escapeHtml(p.title)}</strong>
                      <span class="tag ${prev ? 'tag-ok' : ''}">${prev ? `${prev.totalScore}점 · SM2 ${prev.sm2.interval}d` : escapeHtml(p.field)}</span>
                    </div>
                    <span class="muted">금지어 ${p.jargon.length}개 · ${escapeHtml(p.field)}</span>
                  </button>`;
              })
              .join('')}
          </div>
        </aside>

        <div class="card stack" id="feynman-workspace">
          ${
            active
              ? `
                <div class="row-between">
                  <span class="tag tag-accent">${escapeHtml(active.id)} · ${escapeHtml(active.field)}</span>
                  <span class="muted">금지 전문용어: <strong>${active.jargon.map((j) => escapeHtml(j)).join(', ')}</strong></span>
                </div>
                <h2 style="margin:0;">${escapeHtml(active.title)}</h2>
                <div class="card-sub">
                  <p style="margin:0; line-height:1.65;">${escapeHtml(active.text)}</p>
                </div>

                <div>
                  <label for="fy-core"><strong>1단계. 핵심 구조도 압축 ([전제] → [메커니즘] → [결론/한계])</strong></label>
                  <textarea id="fy-core" placeholder="전제 → 작동 기전 → 결론과 예외 조건을 압축 서술하라...">${escapeHtml(state.fyCore)}</textarea>
                </div>

                <div>
                  <div class="row-between">
                    <label for="fy-kid"><strong>2단계. 전문용어 금지 10살 설명 변환</strong></label>
                    <span id="fy-jargon-status" class="tag ${violations.length ? 'tag-bad' : 'tag-ok'}">
                      ${violations.length ? `금지어 감지: ${violations.map((v) => escapeHtml(v)).join(', ')}` : '전문용어 위반 0건'}
                    </span>
                  </div>
                  <textarea id="fy-kid" placeholder="위 금지 전문용어를 단 하나도 쓰지 말고 10살에게 설명하라...">${escapeHtml(state.fyKid)}</textarea>
                </div>

                <div class="stack">
                  <strong>3단계. 레드팀 치명적 반론 3가지 자체 공격 및 방어</strong>
                  ${[0, 1, 2]
                    .map(
                      (i) => `
                      <div class="grid-2 card-sub">
                        <div>
                          <label for="fy-atk-${i}">공격 #${i + 1} (약점/반례)</label>
                          <input type="text" id="fy-atk-${i}" class="fy-atk" data-idx="${i}" value="${escapeHtml(state.fyRed[i].attack)}" style="width:100%;" placeholder="이 설명이 깨지는 반례...">
                        </div>
                        <div>
                          <label for="fy-def-${i}">방어 #${i + 1} (조건부 한정/재반박)</label>
                          <input type="text" id="fy-def-${i}" class="fy-def" data-idx="${i}" value="${escapeHtml(state.fyRed[i].defense)}" style="width:100%;" placeholder="적용 범위/수정을 통한 방어...">
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>

                <div class="card-sub stack">
                  <strong>4단계. 7단계 자기 검증 루브릭 (거짓 자신감 체크)</strong>
                  ${rubricItems
                    .map(
                      (lbl, idx) => `
                      <label class="row" style="cursor:pointer;">
                        <input type="checkbox" class="fy-rubric" data-ridx="${idx}" ${state.fyRubric[idx] ? 'checked' : ''}>
                        <span>${escapeHtml(lbl)}</span>
                      </label>`
                    )
                    .join('')}
                </div>

                <div class="stack" style="gap:6px;">
                  <span class="muted" id="fy-guard-hint">제출 요건: 핵심 구조도 ≥30자 · 10살 설명 ≥30자(금지어 0건) · 레드팀 3쌍 공격·방어 각 ≥15자(공격·방어 동일 문장 금지)</span>
                  <div class="row">
                    <button type="button" class="btn-primary" id="btn-fy-submit">4단계 검증 완료 & SM-2 복습 예약</button>
                  </div>
                </div>

                ${
                  state.fyResult && state.fyResult.passageId === active.id
                    ? `<hr>
                       <div class="card-sub stack" id="fy-result-box">
                         <div class="row-between">
                           <h3 style="margin:0;">검증 점수: ${state.fyResult.totalScore} / 100점</h3>
                           <span class="tag tag-ok">SM-2 다음 복습: ${state.fyResult.sm2.interval}일 후 (EF=${state.fyResult.sm2.ef})</span>
                         </div>
                         <div><strong>모범 핵심 구조도:</strong><p style="margin:4px 0 0;">${escapeHtml(active.coreStructure)}</p></div>
                         <div><strong>모범 10살 설명:</strong><p style="margin:4px 0 0;">${escapeHtml(active.kidExplanation)}</p></div>
                         <div>
                           <strong>모범 레드팀 공격·방어 3선:</strong>
                           <ul>${active.redTeam.map((rt) => `<li><strong>공격:</strong> ${escapeHtml(rt.attack)}<br><strong>방어:</strong> ${escapeHtml(rt.defense)}</li>`).join('')}</ul>
                         </div>
                         <div>
                           <strong>자기 점검 질문 3선:</strong>
                           <ol>${active.checkQuestions.map((cq) => `<li>${escapeHtml(cq)}</li>`).join('')}</ol>
                         </div>
                       </div>`
                    : ''
                }
              `
              : ''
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
    container.querySelector('#btn-toggle-custom-fy').addEventListener('click', () => {
      state.customFormOpen = !state.customFormOpen;
      render();
    });
    container.querySelector('#btn-save-custom-fy')?.addEventListener('click', () => {
      const title = container.querySelector('#cfy-title').value.trim();
      const field = container.querySelector('#cfy-field').value.trim() || '사용자 정의';
      const text = container.querySelector('#cfy-text').value.trim();
      const jargon = container
        .querySelector('#cfy-jargon')
        .value.split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      if (!title || !text) {
        appApi?.showBanner?.('주제와 원문 지문을 입력하라.', true);
        return;
      }
      const cp = {
        id: `P-USR-${Date.now().toString(36).toUpperCase()}`,
        title,
        field,
        text,
        jargon: jargon.length ? jargon : ['핵심어'],
        coreStructure: '사용자 등록 지문 — 직접 작성한 1단계 구조도 기준',
        kidExplanation: '사용자 등록 지문 — 금지어 없이 일상 비유로 재서술',
        redTeam: [
          { attack: '가정 붕괴 반례', defense: '전제 범위 제한' },
          { attack: '대안 기전 존재', defense: '교란변수 통제' },
          { attack: '경계 극단값 오류', defense: '비선형 영역 분리' },
        ],
        checkQuestions: ['핵심 전제가 무엇인가?', '반례 조건은?', '비유의 한계는?'],
      };
      store.addCustomPassage(cp);
      state.selectedPassageId = cp.id;
      state.customFormOpen = false;
      render();
    });

    container.querySelector('#fy-field-filter').addEventListener('change', (e) => {
      state.fieldFilter = e.target.value;
      render();
    });
    container.querySelectorAll('[data-fy-id]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedPassageId = b.dataset.fyId;
        state.fyCore = '';
        state.fyKid = '';
        state.fyRed = [{ attack: '', defense: '' }, { attack: '', defense: '' }, { attack: '', defense: '' }];
        state.fyRubric = [false, false, false, false, false, false, false];
        state.fyResult = null;
        render();
      })
    );
    const normText = (s) => String(s || '').toLowerCase().replace(/[\s.,!?;:'"()\-—·]+/g, '');
    const evaluateFeynmanInputs = () => {
      const v = detectViolations(state.fyKid);
      const coreOk = state.fyCore.trim().length >= 30;
      const kidOk = state.fyKid.trim().length >= 30;
      const coreNorm = normText(state.fyCore);
      const kidNorm = normText(state.fyKid);
      const distinctCoreKid = coreNorm.length > 0 && coreNorm !== kidNorm;
      const filledRed = state.fyRed.filter((r) => {
        const atkNorm = normText(r.attack);
        const defNorm = normText(r.defense);
        return (
          r.attack.trim().length >= 15 &&
          r.defense.trim().length >= 15 &&
          atkNorm.length > 0 &&
          atkNorm !== defNorm
        );
      }).length;
      const uniqueAtkCount = new Set(state.fyRed.map((r) => normText(r.attack)).filter(Boolean)).size;
      const uniqueDefCount = new Set(state.fyRed.map((r) => normText(r.defense)).filter(Boolean)).size;
      const redUniqueOk = filledRed === 3 && uniqueAtkCount === 3 && uniqueDefCount === 3;
      const valid = coreOk && kidOk && distinctCoreKid && redUniqueOk && v.length === 0;
      return { v, coreOk, kidOk, distinctCoreKid, filledRed, uniqueAtkCount, uniqueDefCount, redUniqueOk, valid };
    };
    const updateFeynmanGuard = () => {
      const btn = container.querySelector('#btn-fy-submit');
      const hint = container.querySelector('#fy-guard-hint');
      const { v, coreOk, kidOk, distinctCoreKid, filledRed, uniqueAtkCount, uniqueDefCount, valid } =
        evaluateFeynmanInputs();
      if (btn) btn.disabled = !valid;
      if (hint) {
        if (valid) {
          hint.textContent = '✓ 1·2·3단계 분량·비중복·금지어 기준을 모두 충족했다. 자기 검증 후 제출하라.';
          hint.style.color = 'var(--ok)';
        } else {
          const parts = [];
          if (!coreOk) parts.push(`핵심 구조도 ${state.fyCore.trim().length}/30자`);
          if (!kidOk) parts.push(`10살 설명 ${state.fyKid.trim().length}/30자`);
          if (coreOk && kidOk && !distinctCoreKid) parts.push('핵심 구조도·10살 설명 문구 동일 불가');
          if (v.length) parts.push(`금지어 ${v.length}건`);
          if (filledRed < 3) parts.push(`레드팀 공격·방어(각 ≥15자·공격≠방어) ${filledRed}/3쌍`);
          else if (uniqueAtkCount < 3 || uniqueDefCount < 3) {
            parts.push(`레드팀 3쌍 중복 불가(공격 ${uniqueAtkCount}/3 · 방어 ${uniqueDefCount}/3)`);
          }
          hint.textContent = `미충족 요건: ${parts.join(' · ')}`;
          hint.style.color = 'var(--warn)';
        }
      }
    };
    container.querySelector('#fy-core')?.addEventListener('input', (e) => {
      state.fyCore = e.target.value;
      updateFeynmanGuard();
    });
    container.querySelector('#fy-kid')?.addEventListener('input', (e) => {
      state.fyKid = e.target.value;
      const v = detectViolations(state.fyKid);
      const badge = container.querySelector('#fy-jargon-status');
      if (badge) {
        badge.className = `tag ${v.length ? 'tag-bad' : 'tag-ok'}`;
        badge.textContent = v.length ? `금지어 감지: ${v.join(', ')}` : '전문용어 위반 0건';
      }
      updateFeynmanGuard();
    });
    container.querySelectorAll('.fy-atk').forEach((inp) =>
      inp.addEventListener('input', (e) => {
        state.fyRed[Number(e.target.dataset.idx)].attack = e.target.value;
        updateFeynmanGuard();
      })
    );
    container.querySelectorAll('.fy-def').forEach((inp) =>
      inp.addEventListener('input', (e) => {
        state.fyRed[Number(e.target.dataset.idx)].defense = e.target.value;
        updateFeynmanGuard();
      })
    );
    container.querySelectorAll('.fy-rubric').forEach((chk) =>
      chk.addEventListener('change', (e) => {
        state.fyRubric[Number(e.target.dataset.ridx)] = e.target.checked;
      })
    );
    updateFeynmanGuard();
    container.querySelector('#btn-fy-submit')?.addEventListener('click', () => {
      if (!active) return;
      const { v, filledRed, valid } = evaluateFeynmanInputs();
      if (!valid) {
        appApi?.showBanner?.(
          '핵심 구조도/10살 설명(각 ≥30자·상이)과 레드팀 3쌍(각 ≥15자·공격≠방어·3쌍 비중복)을 채워라.',
          true
        );
        return;
      }
      const checkedCount = state.fyRubric.filter(Boolean).length;
      const baseScore = Math.round((checkedCount / 7) * 70 + (filledRed / 3) * 20 + (state.fyCore.trim().length >= 30 ? 10 : 5));
      const totalScore = Math.max(0, Math.min(100, baseScore - v.length * 10));
      const sm2Quality = totalScore >= 85 ? 5 : totalScore >= 70 ? 4 : totalScore >= 55 ? 3 : 2;
      const saved = store.logFeynmanAttempt({
        passageId: active.id,
        title: active.title,
        field: active.field,
        coreStructure: state.fyCore,
        kidExplanation: state.fyKid,
        jargonViolations: v,
        redTeamCount: filledRed,
        rubricChecked: checkedCount,
        totalScore,
        sm2Quality,
      });
      state.fyResult = saved;
      render();
    });
  }

  function render() {
    pointerAbortCtrl?.abort();
    pointerAbortCtrl = new AbortController();
    if (state.subtab === 'palace') renderPalaceTab();
    else renderFeynmanTab();
  }

  render();
  return () => {
    pointerAbortCtrl?.abort();
    pointerAbortCtrl = null;
  };
}
