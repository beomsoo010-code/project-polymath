import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';
import { evaluateFermiNodes, computeFermiSensitivity, formatSci } from '../core/math.js';
import { drawFermiLogChart, drawFermiSensitivityChart } from '../core/charts.js';

export function renderFermiView(container, store) {
  const problems = store.data.fermi || [];
  const state = {
    category: 'ALL',
    selectedId: problems[0]?.id || 'F01',
    nodes: [
      { label: '모집단/기준 규모', op: '×', low: 10, est: 50, high: 100, unit: '단위' },
      { label: '1인당/단위당 빈도', op: '×', low: 1, est: 2, high: 5, unit: '회' },
      { label: '보정 계수/비율', op: '÷', low: 1, est: 2, high: 4, unit: '비율' },
    ],
    submitted: null,
    hintUsed: false,
  };

  function seedBlankNodes() {
    state.nodes = [
      { label: '기준 규모 변수 A', op: '×', low: 10, est: 100, high: 500, unit: '단위' },
      { label: '비율/강도 변수 B', op: '×', low: 1, est: 10, high: 50, unit: '배' },
      { label: '제수/보정 변수 C', op: '÷', low: 1, est: 2, high: 5, unit: '분모' },
    ];
    state.submitted = null;
    state.hintUsed = false;
  }

  function render() {
    const cats = ['ALL', ...new Set(problems.map((p) => p.category))];
    const filtered = problems.filter((p) => state.category === 'ALL' || p.category === state.category);
    const active = problems.find((p) => p.id === state.selectedId) || filtered[0] || problems[0];
    if (active) state.selectedId = active.id;

    const latestMap = new Map();
    for (const log of store.state.fermiLogs) latestMap.set(log.id, log);

    const liveEval = active ? evaluateFermiNodes(state.nodes, active.answer) : { valid: false };

    const html = `
      <div class="split-sidebar">
        <aside class="card stack">
          <div>
            <h2 style="margin-bottom:4px;">페르미 · 제1원리 랩 (${problems.length}선)</h2>
            <p class="muted" style="margin:0;">완료 문제: <strong class="tabular">${latestMap.size} / ${problems.length}</strong></p>
          </div>
          <label for="fermi-cat-filter" class="visually-hidden">카테고리 필터</label>
          <select id="fermi-cat-filter">
            ${cats.map((c) => `<option value="${c}" ${state.category === c ? 'selected' : ''}>${c === 'ALL' ? '전체 카테고리' : c}</option>`).join('')}
          </select>
          <div class="scroll-list" id="fermi-list">
            ${filtered
              .map((p) => {
                const prev = latestMap.get(p.id);
                return `
                  <button type="button" class="list-item ${active && p.id === active.id ? 'active' : ''}" data-fermi-id="${p.id}">
                    <div class="row-between">
                      <strong>${p.id}. ${escapeHtml(p.question)}</strong>
                      <span class="tag ${prev ? (prev.logError <= 0.5 ? 'tag-ok' : 'tag-warn') : ''}">${prev ? `±${prev.logError.toFixed(2)}자릿수` : `난이도 ${p.difficulty}`}</span>
                    </div>
                    <span class="muted">${escapeHtml(p.category)} · 단위: ${escapeHtml(p.unit)}</span>
                  </button>`;
              })
              .join('')}
          </div>
        </aside>

        <div class="card stack" id="fermi-workspace">
          ${
            active
              ? `
                <div class="row-between">
                  <span class="tag tag-accent">${active.id} · ${escapeHtml(active.category)}</span>
                  <span class="tag">목표 단위: ${escapeHtml(active.unit)} · 난이도 ${active.difficulty}/5</span>
                </div>
                <h2 style="margin:0;">${escapeHtml(active.question)}</h2>

                <div class="row-between">
                  <strong>하위 변수 분해 트리 빌더 (A × B ÷ C)</strong>
                  <div class="row">
                    <button type="button" class="btn-secondary btn-sm" id="fermi-add-node">+ 변수 추가</button>
                    <button type="button" class="btn-ghost btn-sm" id="fermi-load-hint">전문가 변수 뼈대 힌트</button>
                  </div>
                </div>

                <div class="table-wrap fermi-table-wrap" tabindex="0" role="region" aria-label="페르미 하위 변수 입력 표">
                  <table class="fermi-table">
                    <thead>
                      <tr>
                        <th scope="col">연산</th>
                        <th scope="col">하위 변수명</th>
                        <th scope="col">하한 (Low)</th>
                        <th scope="col">최선 추정 (Est)</th>
                        <th scope="col">상한 (High)</th>
                        <th scope="col">단위 / 삭제</th>
                      </tr>
                    </thead>
                    <tbody id="fermi-nodes-body">
                      ${state.nodes
                        .map(
                          (nd, idx) => `
                          <tr data-row-idx="${idx}">
                            <td>
                              ${
                                idx === 0
                                  ? '<span class="mono">시작</span>'
                                  : `<select class="fermi-op" aria-label="${idx + 1}번 변수 연산자">
                                      ${['×', '÷', '+', '−'].map((op) => `<option value="${op}" ${nd.op === op ? 'selected' : ''}>${op}</option>`).join('')}
                                     </select>`
                              }
                            </td>
                            <td><input type="text" class="fermi-label" value="${escapeHtml(nd.label)}" aria-label="${idx + 1}번 변수 이름"></td>
                            <td><input type="number" step="any" class="fermi-low tabular" value="${nd.low}" style="width:100px;" aria-label="${idx + 1}번 하한"></td>
                            <td><input type="number" step="any" class="fermi-est tabular" value="${nd.est}" style="width:100px;" aria-label="${idx + 1}번 추정"></td>
                            <td><input type="number" step="any" class="fermi-high tabular" value="${nd.high}" style="width:100px;" aria-label="${idx + 1}번 상한"></td>
                            <td>
                              <div class="row" style="flex-wrap:nowrap;">
                                <input type="text" class="fermi-unit" value="${escapeHtml(nd.unit || '')}" style="width:70px;" aria-label="${idx + 1}번 단위">
                                ${
                                  state.nodes.length > 1
                                    ? `<button type="button" class="btn-ghost btn-sm fermi-del-node" data-del-idx="${idx}" title="변수 삭제">✕</button>`
                                    : ''
                                }
                              </div>
                            </td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>

                <div class="card-sub row-between" id="fermi-live-box">
                  ${
                    liveEval.valid
                      ? `<div>
                           <strong>실시간 산출 추정값:</strong>
                           <span class="mono" style="font-size:18px; margin-left:8px;">${formatSci(liveEval.est)} ${escapeHtml(active.unit)}</span>
                           <span class="muted tabular" style="margin-left:10px;">(최악·최선 구간 Interval Bounds: ${formatSci(liveEval.low)} ~ ${formatSci(liveEval.high)})</span>
                         </div>`
                      : `<div style="color:var(--bad);"><strong>입력 점검 필요:</strong> ${escapeHtml(liveEval.error)}</div>`
                  }
                  <div class="row">
                    <button type="button" class="btn-primary" id="fermi-submit-btn" ${liveEval.valid ? '' : 'disabled'}>추정 제출 및 기준치 대조</button>
                  </div>
                </div>

                ${
                  state.submitted && state.submitted.problemId === active.id
                    ? `
                      <hr>
                      <div class="stack" id="fermi-result-box">
                        <div class="grid-3">
                          <div class="kpi-card">
                            <div class="kpi-label">내 추정 vs 기준치</div>
                            <div class="kpi-val mono">${formatSci(state.submitted.eval.est)} <span class="muted" style="font-size:13px;">vs ${formatSci(active.answer)}</span></div>
                            <div class="kpi-sub">비율: ${state.submitted.eval.ratio.toFixed(2)}배</div>
                          </div>
                          <div class="kpi-card">
                            <div class="kpi-label">자릿수 오차 (|log10 오차|)</div>
                            <div class="kpi-val tabular" style="color:${state.submitted.eval.logError <= 0.5 ? 'var(--ok)' : 'var(--warn)'};">${state.submitted.eval.logError.toFixed(3)}</div>
                            <div class="kpi-sub">${state.submitted.eval.logError <= 0.5 ? '목표치(0.5 자릿수 이내) 합격' : '분해 가정 정밀화 필요'}</div>
                          </div>
                          <div class="kpi-card">
                            <div class="kpi-label">구간 포착 (최악·최선 경계)</div>
                            <div class="kpi-val" style="color:${state.submitted.eval.captured ? 'var(--ok)' : 'var(--bad)'};">${state.submitted.eval.captured ? '✓ 포착 성공' : '✗ 구간 이탈(과신)'}</div>
                            <div class="kpi-sub">산출 경계: ${formatSci(state.submitted.eval.low)} ~ ${formatSci(state.submitted.eval.high)}</div>
                          </div>
                        </div>

                        <div class="canvas-box">
                          <canvas id="fermi-chart" aria-label="로그 스케일 페르미 구간 비교 차트"></canvas>
                        </div>

                        ${(() => {
                          const ranked = computeFermiSensitivity(state.submitted.nodes || []);
                          const top = ranked[0];
                          const totalPositive = ranked.some((r) => r.spanLog10 > 0);
                          return `
                            <div class="card-sub stack" id="fermi-sensitivity-box">
                              <div class="row-between">
                                <strong>변수별 OAT 출력 불확실성 & 로그 분산 기여율 (제곱 비중 · 토네이도 차트)</strong>
                                ${
                                  top
                                    ? `<span class="tag tag-warn">최대 병목 변수: ${escapeHtml(top.label)} (${top.sharePct}%)</span>`
                                    : ''
                                }
                              </div>
                              <p class="muted" style="margin:0;">
                                다른 변수를 추정값(est)에 고정하고 각 변수만 하한~상한으로 움직였을 때(OAT) 최종 출력의 자릿수 변동폭 제곱(로그 분산 기여율) 비중 순위다.
                                ${
                                  top && totalPositive
                                    ? `1순위 보정 대상은 <strong>${escapeHtml(top.label)}</strong>(${top.sharePct}% 차지)이며, 이 변수의 조사·범위 축소가 전체 오차 절감에 가장 큰 레버리지를 가진다.`
                                    : '모든 변수 구간 폭이 0으로 입력되어 단일 점 추정이 수행되었다.'
                                }
                              </p>
                              <div class="canvas-box">
                                <canvas id="fermi-tornado-chart" aria-label="변수별 불확실성 기여도 토네이도 차트"></canvas>
                              </div>
                              <div class="table-wrap">
                                <table>
                                  <thead>
                                    <tr><th scope="col">순위</th><th scope="col">내 분해 변수</th><th scope="col">구간 폭 (자릿수)</th><th scope="col">불확실성 비중</th></tr>
                                  </thead>
                                  <tbody>
                                    ${ranked
                                      .map(
                                        (it, rIdx) => `
                                          <tr>
                                            <td class="mono">#${rIdx + 1}</td>
                                            <td>${escapeHtml(it.label)}</td>
                                            <td class="mono">${it.spanLog10.toFixed(2)} 자릿수</td>
                                            <td class="tabular"><strong>${it.sharePct}%</strong></td>
                                          </tr>`
                                      )
                                      .join('')}
                                  </tbody>
                                </table>
                              </div>
                            </div>`;
                        })()}

                        <div class="card-sub">
                          <strong>기준치 출처 및 논리:</strong>
                          <p style="margin:4px 0 0;">${escapeHtml(active.answerNote)}</p>
                        </div>

                        <div class="table-wrap">
                          <table>
                            <thead>
                              <tr><th scope="col">연산</th><th scope="col">모범 변수</th><th scope="col">하한 / 추정 / 상한</th><th scope="col">가정 근거</th></tr>
                            </thead>
                            <tbody>
                              ${active.decomposition
                                .map(
                                  (d) => `
                                  <tr>
                                    <td class="mono">${escapeHtml(d.op)}</td>
                                    <td>${escapeHtml(d.label)} (${escapeHtml(d.unit)})</td>
                                    <td class="mono">${formatSci(d.low)} / <strong>${formatSci(d.est)}</strong> / ${formatSci(d.high)}</td>
                                    <td>${escapeHtml(d.why)}</td>
                                  </tr>`
                                )
                                .join('')}
                            </tbody>
                          </table>
                        </div>

                        <div class="card-sub">
                          <strong>흔한 가정 함정 (Pitfalls):</strong>
                          <ul style="margin:6px 0 0; padding-left:18px;">
                            ${active.pitfalls.map((pf) => `<li>${escapeHtml(pf)}</li>`).join('')}
                          </ul>
                        </div>
                      </div>`
                    : ''
                }
              `
              : '<p class="muted">표시할 페르미 문제가 없다.</p>'
          }
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    if (state.submitted && state.submitted.problemId === active?.id && state.submitted.eval.valid) {
      drawFermiLogChart(container.querySelector('#fermi-chart'), {
        low: state.submitted.eval.low,
        est: state.submitted.eval.est,
        high: state.submitted.eval.high,
        answer: active.answer,
      });
      drawFermiSensitivityChart(
        container.querySelector('#fermi-tornado-chart'),
        computeFermiSensitivity(state.submitted.nodes || [])
      );
    }

    // Bind table live editing without full re-render on every keystroke so focus stays smooth
    function updateLivePreviewOnly() {
      const box = container.querySelector('#fermi-live-box');
      const submitBtn = container.querySelector('#fermi-submit-btn');
      const res = active ? evaluateFermiNodes(state.nodes, active.answer) : { valid: false };
      if (!box) return;
      const summaryDiv = box.firstElementChild;
      if (res.valid) {
        clearAndSetHtml(
          summaryDiv,
          `<strong>실시간 산출 추정값:</strong>
           <span class="mono" style="font-size:18px; margin-left:8px;">${formatSci(res.est)} ${escapeHtml(active.unit)}</span>
           <span class="muted tabular" style="margin-left:10px;">(최악·최선 구간 Interval Bounds: ${formatSci(res.low)} ~ ${formatSci(res.high)})</span>`
        );
        if (submitBtn) submitBtn.disabled = false;
      } else {
        clearAndSetHtml(
          summaryDiv,
          `<div style="color:var(--bad);"><strong>입력 점검 필요:</strong> ${escapeHtml(res.error)}</div>`
        );
        if (submitBtn) submitBtn.disabled = true;
      }
    }

    container.querySelector('#fermi-cat-filter').addEventListener('change', (e) => {
      state.category = e.target.value;
      render();
    });

    container.querySelectorAll('[data-fermi-id]').forEach((b) =>
      b.addEventListener('click', () => {
        state.selectedId = b.dataset.fermiId;
        seedBlankNodes();
        render();
      })
    );

    container.querySelectorAll('#fermi-nodes-body tr').forEach((tr) => {
      const idx = Number(tr.dataset.rowIdx);
      tr.querySelector('.fermi-op')?.addEventListener('change', (e) => {
        state.nodes[idx].op = e.target.value;
        updateLivePreviewOnly();
      });
      tr.querySelector('.fermi-label')?.addEventListener('input', (e) => {
        state.nodes[idx].label = e.target.value;
      });
      tr.querySelector('.fermi-low')?.addEventListener('input', (e) => {
        state.nodes[idx].low = e.target.value;
        updateLivePreviewOnly();
      });
      tr.querySelector('.fermi-est')?.addEventListener('input', (e) => {
        state.nodes[idx].est = e.target.value;
        updateLivePreviewOnly();
      });
      tr.querySelector('.fermi-high')?.addEventListener('input', (e) => {
        state.nodes[idx].high = e.target.value;
        updateLivePreviewOnly();
      });
      tr.querySelector('.fermi-unit')?.addEventListener('input', (e) => {
        state.nodes[idx].unit = e.target.value;
      });
    });

    container.querySelectorAll('.fermi-del-node').forEach((btn) =>
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.delIdx);
        state.nodes.splice(idx, 1);
        if (state.nodes.length) state.nodes[0].op = '×';
        render();
      })
    );

    container.querySelector('#fermi-add-node')?.addEventListener('click', () => {
      state.nodes.push({ label: `변수 ${state.nodes.length + 1}`, op: '×', low: 1, est: 2, high: 5, unit: '단위' });
      render();
    });

    container.querySelector('#fermi-load-hint')?.addEventListener('click', () => {
      if (!active) return;
      state.nodes = active.decomposition.map((d) => ({
        label: d.label,
        op: d.op,
        low: '',
        est: '',
        high: '',
        unit: d.unit,
      }));
      state.nodes[0].op = '×';
      state.hintUsed = true;
      state.submitted = null;
      render();
    });

    container.querySelector('#fermi-submit-btn')?.addEventListener('click', () => {
      if (!active) return;
      const res = evaluateFermiNodes(state.nodes, active.answer);
      if (!res.valid) {
        updateLivePreviewOnly();
        return;
      }
      state.submitted = { problemId: active.id, eval: res, nodes: structuredClone(state.nodes), hintUsed: state.hintUsed };
      store.logFermiAttempt({
        id: active.id,
        question: active.question,
        category: active.category,
        est: res.est,
        low: res.low,
        high: res.high,
        answer: active.answer,
        logError: res.logError,
        captured: res.captured,
        hintUsed: state.hintUsed,
      });
      render();
    });
  }

  render();
}
