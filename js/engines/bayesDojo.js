import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';
import { BAYES_CONFIG, computeBayesTrajectory, diagnoseBayesRun } from '../core/math.js';
import { drawLineChart } from '../core/charts.js';

export function renderBayesView(container, store) {
  const scenarios = store.data.bayes || [];
  const state = {
    domainFilter: 'ALL',
    selectedId: scenarios[0]?.id || 'B01',
    // Step progression: 0 = prior prediction, 1..K = clue k prediction, K+1 = finished
    step: 0,
    sliderPct: 50,
    userProbs: [],
    diagnostic: null,
  };

  function resetRun() {
    state.step = 0;
    state.sliderPct = 50;
    state.userProbs = [];
    state.diagnostic = null;
  }

  function render() {
    const domains = ['ALL', ...new Set(scenarios.map((s) => s.domain))];
    const filtered = scenarios.filter((s) => state.domainFilter === 'ALL' || s.domain === state.domainFilter);
    const active = scenarios.find((s) => s.id === state.selectedId) || filtered[0] || scenarios[0];
    if (active) state.selectedId = active.id;

    const latestById = new Map();
    for (const log of store.state.bayesLogs) latestById.set(log.id, log);

    const totalClues = active?.clues?.length || 0;
    const isFinished = active && state.step > totalClues;
    const exactTraj = active ? computeBayesTrajectory(active.prior, active.clues) : { posteriors: [], likelihoodRatios: [] };

    let stageHtml = '';
    if (!active) {
      stageHtml = '<p class="muted">시나리오 데이터가 없다.</p>';
    } else if (!isFinished) {
      const currentClue = state.step > 0 ? active.clues[state.step - 1] : null;
      const revealedSoFar = active.clues.slice(0, state.step);

      stageHtml = `
        <div class="row-between">
          <span class="tag tag-accent">${active.id} · ${escapeHtml(active.domain)}</span>
          <span class="tag">진행 단계: ${state.step} / ${totalClues}</span>
        </div>
        <h2 style="margin:0;">${escapeHtml(active.title)}</h2>
        <div class="card-sub">
          <p style="margin:0;">${escapeHtml(active.context)}</p>
        </div>
        <div class="card" style="border-color: var(--accent);">
          <strong>판단 명제 (Hypothesis H):</strong>
          <p style="margin:4px 0 0; font-weight:700;">${escapeHtml(active.hypothesis)}</p>
        </div>

        ${
          state.step === 0
            ? `<div class="card-sub">
                 <strong>Step 0 · 초기 기저율(사전확률) 추정</strong>
                 <p class="muted" style="margin:4px 0 0;">단서를 보기 전, 배경 정보만으로 명제 H가 참일 확률(%)을 먼저 고정하라. 확정 후 참조 기저율이 공개된다.</p>
               </div>`
            : `<div class="card-sub stack">
                 <div class="row-between">
                   <strong>참조 사전확률(기저율): <span class="tabular">${Math.round(active.prior * 100)}%</span></strong>
                   <span class="muted">내 초기 예측: ${Math.round(state.userProbs[0] * 100)}%</span>
                 </div>
                 <p class="muted" style="margin:0;">근거: ${escapeHtml(active.priorNote)}</p>
               </div>`
        }

        ${
          revealedSoFar.length
            ? `<div class="stack" style="gap:8px;">
                 <strong>공개된 단서 이력:</strong>
                 ${revealedSoFar
                   .map(
                     (cl, i) => `
                     <div class="card-sub">
                       <div class="row-between">
                         <strong>단서 #${i + 1}</strong>
                         <span class="tabular muted">내 업데이트: ${i + 1 < state.userProbs.length ? `${Math.round(state.userProbs[i + 1] * 100)}%` : '입력 중'}</span>
                       </div>
                       <p style="margin:4px 0 0;">${escapeHtml(cl.text)}</p>
                     </div>`
                   )
                   .join('')}
               </div>`
            : ''
        }

        <div class="card stack" style="border-color: var(--accent);">
          <div class="row-between">
            <label for="bayes-prob-slider"><strong>${currentClue ? `단서 #${state.step} 반영 사후확률 (%)` : '초기 사전확률 예측 (%)'}</strong></label>
            <div class="row">
              <input type="number" id="bayes-prob-num" aria-label="확률 직접 입력 (%)" min="1" max="99" value="${state.sliderPct}" style="width:76px;" class="tabular">
              <strong class="tabular" id="bayes-prob-label" style="font-size:18px;">${state.sliderPct}%</strong>
            </div>
          </div>
          ${
            currentClue
              ? `<span class="muted">점검: 이 단서가 우도비(LR) 0.80~1.25 수준의 무정보 노이즈/생생한 함정(trap)이라면 확률 이동을 ±3%p 이내로 억제하라.</span>`
              : ''
          }
          <input type="range" id="bayes-prob-slider" min="1" max="99" value="${state.sliderPct}">
          <div class="row">
            <button type="button" class="btn-primary" id="bayes-commit-btn">
              ${state.step === 0 ? '초기 확률 확정 → 단서 #1 공개' : state.step < totalClues ? `업데이트 확정 → 단서 #${state.step + 1} 공개` : '최종 확률 확정 및 결과 판정'}
            </button>
            <button type="button" class="btn-secondary" id="bayes-restart-btn">처음부터 다시</button>
          </div>
        </div>
      `;
    } else {
      const d = state.diagnostic;
      stageHtml = `
        <div class="row-between">
          <span class="tag tag-accent">${active.id} · ${escapeHtml(active.domain)}</span>
          <span class="tag ${active.outcome ? 'tag-ok' : 'tag-warn'}">실제 결말: ${active.outcome ? '참 (H 성립)' : '거짓 (H 불성립)'}</span>
        </div>
        <h2 style="margin:0;">${escapeHtml(active.title)} — 판정 및 베이즈 캘리브레이션</h2>

        <div class="grid-3">
          <div class="kpi-card">
            <div class="kpi-label">내 최종 예측 vs 이론 사후확률</div>
            <div class="kpi-val tabular">${Math.round(d.userFinal * 100)}% <span class="muted" style="font-size:14px;">vs ${Math.round(d.exactFinal * 100)}%</span></div>
            <div class="kpi-sub">초기 기저율: ${Math.round(active.prior * 100)}%</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">최종 Brier Score (우수 ≤${BAYES_CONFIG.BRIER_EXCELLENT.toFixed(2)} · 합격 ≤${BAYES_CONFIG.BRIER_PASS.toFixed(2)})</div>
            <div class="kpi-val tabular" style="color:${d.userBrier <= BAYES_CONFIG.BRIER_PASS ? 'var(--ok)' : d.userBrier <= BAYES_CONFIG.BRIER_WARN ? 'var(--warn)' : 'var(--bad)'};">${d.userBrier.toFixed(3)}</div>
            <div class="kpi-sub">이론 베이즈 Brier: ${d.exactBrier.toFixed(3)} (0.25=동전던지기)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">타깃 편향 & 진단</div>
            <div class="kpi-val" style="font-size:15px;">${escapeHtml(active.biasTarget)}</div>
            <div class="kpi-sub">${escapeHtml(d.flags.join(' · '))}</div>
          </div>
        </div>

        <div class="canvas-box">
          <canvas id="bayes-chart" aria-label="내 확률 업데이트 대 수학적 베이즈 사후확률 비교 차트"></canvas>
        </div>

        <div class="card-sub">
          <strong>실제 결말 & 총평:</strong>
          <p style="margin:4px 0 0;">${escapeHtml(active.resolution)}</p>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">단계</th>
                <th scope="col">단서 및 유형</th>
                <th scope="col">P(E|H) / P(E|¬H) (LR)</th>
                <th scope="col">내 확률 vs 베이즈</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>초기(Prior)</td>
                <td>${escapeHtml(active.priorNote)}</td>
                <td class="mono">—</td>
                <td class="mono">${Math.round(state.userProbs[0] * 100)}% vs ${Math.round(exactTraj.posteriors[0] * 100)}%</td>
              </tr>
              ${active.clues
                .map((cl, i) => {
                  const lr = exactTraj.likelihoodRatios[i];
                  const kindCls = cl.kind === 'signal' ? 'tag-ok' : cl.kind === 'trap' ? 'tag-bad' : 'tag-warn';
                  return `
                    <tr>
                      <td>#${i + 1}</td>
                      <td>
                        <span class="tag ${kindCls}">${escapeHtml(cl.kind)}</span>
                        <div style="margin-top:4px;">${escapeHtml(cl.text)}</div>
                        <div class="muted" style="margin-top:2px;">${escapeHtml(cl.note)}</div>
                      </td>
                      <td class="mono">${cl.pEH.toFixed(2)} / ${cl.pEnH.toFixed(2)}<br><strong>LR=${lr.toFixed(2)}</strong></td>
                      <td class="mono">${Math.round(state.userProbs[i + 1] * 100)}% vs <strong>${Math.round(exactTraj.posteriors[i + 1] * 100)}%</strong></td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="row">
          <button type="button" class="btn-primary" id="bayes-next-btn">다음 미해결 시나리오</button>
          <button type="button" class="btn-secondary" id="bayes-restart-btn">이 시나리오 다시 풀기</button>
        </div>
      `;
    }

    const aggLogs = store.state.bayesLogs || [];
    const aggCount = aggLogs.length;
    const aggMeanBrier = aggCount
      ? aggLogs.reduce((s, l) => s + (Number(l.userBrier) || 0), 0) / aggCount
      : null;
    const aggMeanDriftPp = aggCount
      ? aggLogs.reduce((s, l) => {
          const refPrior = l.prior ?? scenarios.find((x) => x.id === l.id)?.prior ?? l.exactProbs?.[0] ?? 0.5;
          const u0 = l.userProbs?.[0] ?? refPrior;
          return s + Math.abs(u0 - refPrior) * 100;
        }, 0) / aggCount
      : null;
    const aggNoiseCount = aggLogs.reduce((s, l) => {
      if (typeof l.noiseOverreactionCount === 'number') return s + l.noiseOverreactionCount;
      const m = (l.flags || []).find((f) => f.includes('노이즈/함정 과잉반응'))?.match(/\((\d+)회\)/);
      return s + (m ? Number(m[1]) : 0);
    }, 0);

    const html = `
      <div class="split-sidebar">
        <aside class="card stack">
          <div>
            <h2 style="margin-bottom:4px;">베이즈 초예측 도장 (${scenarios.length}선)</h2>
            <p class="muted" style="margin:0;">완료 시나리오: <strong class="tabular">${latestById.size} / ${scenarios.length}</strong> · 총 실행 ${aggCount}회</p>
          </div>
          <div class="card-sub stack" id="bayes-agg-panel">
            <strong>누적 초예측 캘리브레이션 지표</strong>
            ${
              aggCount
                ? `<div class="row-between"><span class="muted">누적 평균 Brier</span><strong class="tabular" style="color:${aggMeanBrier <= BAYES_CONFIG.BRIER_PASS ? 'var(--ok)' : aggMeanBrier <= BAYES_CONFIG.BRIER_WARN ? 'var(--warn)' : 'var(--bad)'};">${aggMeanBrier.toFixed(3)}</strong></div>
                   <div class="row-between"><span class="muted">기저율 평균 이탈폭</span><strong class="tabular">${aggMeanDriftPp.toFixed(1)}%p</strong></div>
                   <div class="row-between"><span class="muted">노이즈·함정 과잉반응</span><strong class="tabular" style="color:${aggNoiseCount === 0 ? 'var(--ok)' : 'var(--warn)'};">${aggNoiseCount}회</strong></div>`
                : `<p class="muted" style="margin:0;">시나리오를 1회 이상 완료하면 누적 Brier·기저율 이탈·노이즈 과잉반응 지수가 산출된다.</p>`
            }
          </div>
          <label for="bayes-domain-filter" class="visually-hidden">도메인 필터</label>
          <select id="bayes-domain-filter">
            ${domains.map((dm) => `<option value="${dm}" ${state.domainFilter === dm ? 'selected' : ''}>${dm === 'ALL' ? '전체 도메인' : dm}</option>`).join('')}
          </select>
          <div class="scroll-list" id="bayes-list">
            ${filtered
              .map((s) => {
                const prev = latestById.get(s.id);
                return `
                  <button type="button" class="list-item ${active && s.id === active.id ? 'active' : ''}" data-bayes-id="${s.id}">
                    <div class="row-between">
                      <strong>${s.id}. ${escapeHtml(s.title)}</strong>
                      <span class="tag ${prev ? (prev.userBrier <= BAYES_CONFIG.BRIER_PASS ? 'tag-ok' : prev.userBrier <= BAYES_CONFIG.BRIER_WARN ? 'tag-accent' : 'tag-warn') : ''}">${prev ? `Brier ${prev.userBrier.toFixed(2)}` : s.domain}</span>
                    </div>
                    <span class="muted">타깃 편향: ${escapeHtml(s.biasTarget)}</span>
                  </button>`;
              })
              .join('')}
          </div>
        </aside>

        <div class="card stack" id="bayes-workspace">
          ${stageHtml}
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    if (isFinished && state.diagnostic) {
      const chartCanvas = container.querySelector('#bayes-chart');
      const labels = ['초기', ...active.clues.map((_, i) => `단서${i + 1}`)];
      drawLineChart(chartCanvas, {
        labels,
        yMin: 0,
        yMax: 1,
        ySuffix: '%',
        series: [
          { label: '내 예측 확률', data: state.userProbs, color: '#60a5fa' },
          { label: '수학적 베이즈 사후확률', data: exactTraj.posteriors, color: '#34d399' },
        ],
      });
    }

    container.querySelector('#bayes-domain-filter').addEventListener('change', (e) => {
      state.domainFilter = e.target.value;
      render();
    });

    container.querySelectorAll('[data-bayes-id]').forEach((b) =>
      b.addEventListener('click', () => {
        const next = scenarios.find((s) => s.id === b.dataset.bayesId);
        state.selectedId = b.dataset.bayesId;
        resetRun(next);
        render();
      })
    );

    const slider = container.querySelector('#bayes-prob-slider');
    const numInput = container.querySelector('#bayes-prob-num');
    const lbl = container.querySelector('#bayes-prob-label');
    if (slider && numInput && lbl) {
      const syncVal = (v) => {
        const clamped = Math.max(1, Math.min(99, Math.round(Number(v) || 50)));
        state.sliderPct = clamped;
        slider.value = String(clamped);
        numInput.value = String(clamped);
        lbl.textContent = `${clamped}%`;
      };
      slider.addEventListener('input', (e) => syncVal(e.target.value));
      numInput.addEventListener('input', (e) => syncVal(e.target.value));
    }

    container.querySelector('#bayes-commit-btn')?.addEventListener('click', () => {
      if (!active) return;
      state.userProbs.push(state.sliderPct / 100);
      state.step += 1;
      if (state.step > totalClues) {
        const diag = diagnoseBayesRun({
          prior: active.prior,
          clues: active.clues,
          userProbs: state.userProbs,
          exactProbs: exactTraj.posteriors,
          outcome: active.outcome,
        });
        state.diagnostic = diag;
        store.logBayesAttempt({
          id: active.id,
          title: active.title,
          domain: active.domain,
          biasTarget: active.biasTarget,
          prior: active.prior,
          userProbs: [...state.userProbs],
          exactProbs: [...exactTraj.posteriors],
          userBrier: diag.userBrier,
          exactBrier: diag.exactBrier,
          noiseOverreactionCount: diag.noiseOverreactionCount,
          flags: diag.flags,
          outcome: active.outcome,
        });
      }
      render();
    });

    container.querySelector('#bayes-restart-btn')?.addEventListener('click', () => {
      resetRun(active);
      render();
    });

    container.querySelector('#bayes-next-btn')?.addEventListener('click', () => {
      const unsolved = scenarios.find((s) => !latestById.has(s.id) && s.id !== active.id);
      const idx = scenarios.findIndex((s) => s.id === active.id);
      const next = unsolved || scenarios[(idx + 1) % scenarios.length];
      if (next) {
        state.selectedId = next.id;
        resetRun(next);
        render();
      }
    });
  }

  resetRun(scenarios[0]);
  render();
}
