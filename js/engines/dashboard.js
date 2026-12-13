import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';
import { drawLineChart, drawRadarChart, drawBarChart, drawCalibrationChart } from '../core/charts.js';

export function renderDashboardView(container, store, _ctx, appApi) {
  function computeDomainScores() {
    const ch = store.state.chapterStatus || {};
    const avgPart = (nums) => {
      const done = nums.filter((n) => ch[n]?.completed).length;
      return Math.round((done / nums.length) * 100);
    };
    const gkLogs = store.state.gatekeeperLogs || [];
    const bioLogs = store.state.bioLogs || [];
    const fyLogs = store.state.feynmanLogs || [];
    const caseLogs = store.state.caseLogs || [];
    const bayesLogs = store.state.bayesLogs || [];
    const fermiLogs = store.state.fermiLogs || [];

    // Part 1: Bio-Floor compliance (sleep >= 6.5h, aerobic >= 150m, error 12-20%, focusBreaks <= 3) + Ch1-4 mastery
    const bioScore = bioLogs.length
      ? Math.round(
          (bioLogs.reduce((acc, b) => {
            const sOk = b.sleepHours >= 6.5 ? 0.35 : 0;
            const aOk = b.aerobicMins >= 150 ? 0.25 : Math.min(0.25, (b.aerobicMins / 150) * 0.25);
            const eOk = b.errorRatePct >= 12 && b.errorRatePct <= 20 ? 0.20 : 0.08;
            const fOk = (Number(b.focusBreaks) || 0) <= 3 ? 0.20 : 0;
            return acc + (sOk + aOk + eOk + fOk) * 100;
          }, 0) / bioLogs.length)
        )
      : 0;
    const p1 = Math.round(avgPart([1, 2, 3, 4]) * 0.5 + bioScore * 0.5);

    // Part 2: Reading/Logic Gatekeeper accuracy + Ch5-8 mastery
    const rlItems = gkLogs.flatMap((g) => (g.itemBreakdown || []).filter((ib) => ib.q?.type === 'reading' || ib.q?.type === 'logic'));
    const rlAcc = rlItems.length ? Math.round((rlItems.filter((ib) => ib.isRight).length / rlItems.length) * 100) : 0;
    const p2 = rlItems.length ? Math.round(avgPart([5, 6, 7, 8]) * 0.5 + rlAcc * 0.5) : avgPart([5, 6, 7, 8]);

    // Part 3: Memory & Feynman quality (SM-2 practiced quality + Feynman rubric/jargon score) + Ch9-12 mastery
    const fyScore = fyLogs.length ? Math.round(fyLogs.reduce((a, b) => a + (Number(b.totalScore) || 0), 0) / fyLogs.length) : 0;
    const palaceDone = (store.state.palaces || []).filter((p) => (p.sm2?.repetition || 0) > 0).length;
    const palaceScore = store.state.palaces?.length ? Math.min(100, Math.round((palaceDone / store.state.palaces.length) * 100)) : 0;
    const p3Practical = fyLogs.length && palaceDone ? Math.round(fyScore * 0.65 + palaceScore * 0.35) : fyLogs.length ? fyScore : palaceScore;
    const p3 = p3Practical > 0 ? Math.round(avgPart([9, 10, 11, 12]) * 0.4 + p3Practical * 0.6) : avgPart([9, 10, 11, 12]);

    // Part 4: Mental Models Case overlap + Fermi order accuracy + Ch13-16 mastery
    const avgCaseOverlap = caseLogs.length
      ? Math.round(caseLogs.reduce((a, b) => a + (Number(b.overlapPct) || 0), 0) / caseLogs.length)
      : 0;
    const p4 = caseLogs.length ? Math.round(avgPart([13, 14, 15, 16]) * 0.4 + avgCaseOverlap * 0.6) : avgPart([13, 14, 15, 16]);

    // Part 5: Probabilistic Brier + Fermi accuracy + Ch17-20 mastery (0 when completely unpracticed)
    let probPractical = 0;
    if (bayesLogs.length || fermiLogs.length) {
      const bScore = bayesLogs.length
        ? Math.max(0, Math.min(100, Math.round((1 - (bayesLogs.reduce((a, b) => a + b.userBrier, 0) / bayesLogs.length) / 0.35) * 100)))
        : 0;
      const fPassRate = fermiLogs.length
        ? Math.round((fermiLogs.filter((f) => (f.logError ?? 9) <= 0.5).length / fermiLogs.length) * 100)
        : 0;
      probPractical = bayesLogs.length && fermiLogs.length
        ? Math.round(bScore * 0.6 + fPassRate * 0.4)
        : bayesLogs.length ? bScore : fPassRate;
    }
    const p5 = probPractical > 0 ? Math.round(avgPart([17, 18, 19, 20]) * 0.3 + probPractical * 0.7) : avgPart([17, 18, 19, 20]);

    // Part 6: Synthesis (Feynman Red-Team depth + Case multi-order + Ch21-24 mastery)
    const redScore = fyLogs.length
      ? Math.round(fyLogs.reduce((a, b) => a + ((Number(b.redTeamCount) || 0) / 3) * 100, 0) / fyLogs.length)
      : 0;
    const p6Practical = redScore && avgCaseOverlap ? Math.round(redScore * 0.5 + avgCaseOverlap * 0.5) : (redScore || avgCaseOverlap);
    const p6 = p6Practical > 0 ? Math.round(avgPart([21, 22, 23, 24]) * 0.5 + p6Practical * 0.5) : avgPart([21, 22, 23, 24]);

    // Part 7: Meta-learning & Gatekeeper verification (passed stage progress + Ch25-28 mastery)
    const bestGkScore = gkLogs.length ? Math.round(Math.max(...gkLogs.map((g) => Number(g.scorePct) || 0))) : 0;
    const stageRatio = Math.round(((store.state.unlockedStages.length - 1) / 3) * 100);
    const p7Practical = gkLogs.length ? Math.round(bestGkScore * 0.6 + stageRatio * 0.4) : 0;
    const p7 = p7Practical > 0 ? Math.round(avgPart([25, 26, 27, 28]) * 0.4 + p7Practical * 0.6) : avgPart([25, 26, 27, 28]);

    return [p1, p2, p3, p4, p5, p6, p7];
  }

  function buildSm2DueList() {
    const now = Date.now();
    const items = [];
    for (const p of store.state.palaces || []) {
      const dueAt = p.sm2?.dueAt || 0;
      items.push({
        type: '기억의 궁전',
        title: p.name,
        interval: p.sm2?.interval || 1,
        ef: p.sm2?.ef || 2.5,
        dueAt,
        isDue: dueAt <= now,
        subtab: 'palace',
      });
    }
    const latestFy = new Map();
    for (const fl of store.state.feynmanLogs || []) latestFy.set(fl.passageId, fl);
    for (const fl of latestFy.values()) {
      const dueAt = fl.sm2?.dueAt || 0;
      items.push({
        type: '파인만 해체',
        title: `${fl.passageId}. ${fl.title}`,
        interval: fl.sm2?.interval || 1,
        ef: fl.sm2?.ef || 2.5,
        dueAt,
        isDue: dueAt <= now,
        subtab: 'feynman',
      });
    }
    return items.sort((a, b) => a.dueAt - b.dueAt);
  }

  function render() {
    const st = store.state;
    const chaptersDone = Object.values(st.chapterStatus).filter((x) => x.completed).length;
    const avgBrier = st.bayesLogs.length
      ? (st.bayesLogs.reduce((a, b) => a + b.userBrier, 0) / st.bayesLogs.length).toFixed(3)
      : '—';
    const avgFermiErr = st.fermiLogs.length
      ? (st.fermiLogs.reduce((a, b) => a + (b.logError || 0), 0) / st.fermiLogs.length).toFixed(2)
      : '—';
    const openGaps = st.backlog.filter((b) => b.status !== 'done').length;

    const latestBio = st.bioLogs?.length ? st.bioLogs[st.bioLogs.length - 1] : null;
    const sleepLow = latestBio && latestBio.sleepHours < 6.5;
    const errInWindow = latestBio && latestBio.errorRatePct >= 12 && latestBio.errorRatePct <= 20;

    const domainScores = computeDomainScores();
    const modelMap = new Map(store.data.models.map((m) => [m.id, m]));
    const domCounts = { EPI: 0, MAT: 0, PHY: 0, BIO: 0, ECO: 0, PSY: 0, GAM: 0, SYS: 0 };
    for (const cl of st.caseLogs) {
      for (const mid of cl.chosenModels || []) {
        const m = modelMap.get(mid);
        if (m && domCounts[m.domain] !== undefined) domCounts[m.domain]++;
      }
    }

    const sm2Queue = buildSm2DueList();
    const sm2DueCount = sm2Queue.filter((x) => x.isDue).length;

    const html = `
      <div class="stack">
        <div class="card row-between">
          <div>
            <h2 style="margin:0;">365일 의식적 연습 관제 대시보드</h2>
            <p class="muted" style="margin:2px 0 0;">현재 Stage ${st.activeStage} / 4 · 해금 단계: [${st.unlockedStages.join(', ')}] · 지식베이스 ${escapeHtml(st.knowledgeVersion)}</p>
          </div>
          <div class="row">
            <label for="dash-day-input">일차:</label>
            <input type="number" id="dash-day-input" min="1" max="365" value="${st.currentDay}" style="width:76px;" class="tabular">
            <button type="button" class="btn-secondary btn-sm" id="btn-export-backup">JSON 백업 저장</button>
            <button type="button" class="btn-secondary btn-sm" id="btn-import-trigger">백업 복원</button>
            <input type="file" id="import-backup-file" accept=".json,application/json" hidden>
            <button type="button" class="btn-danger btn-sm" id="btn-reset-all">기록 초기화</button>
          </div>
        </div>

        <div class="grid-4">
          <div class="kpi-card">
            <div class="kpi-label">바이블 체화 진도</div>
            <div class="kpi-val tabular">${chaptersDone} / ${store.data.bible.length}장</div>
            <div class="kpi-sub">Day ${st.currentDay} / 365 (${Math.round((st.currentDay / 365) * 100)}%)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">평균 Brier Score</div>
            <div class="kpi-val tabular">${avgBrier}</div>
            <div class="kpi-sub">베이즈 훈련 ${st.bayesLogs.length}회 (목표 ≤ 0.18)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">페르미 평균 자릿수 오차</div>
            <div class="kpi-val tabular">${avgFermiErr}</div>
            <div class="kpi-sub">페르미 추정 ${st.fermiLogs.length}회 (목표 ≤ 0.50)</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">미해결 결함 백로그 (Gap)</div>
            <div class="kpi-val tabular" style="color:${openGaps > 0 ? 'var(--warn)' : 'var(--ok)'};">${openGaps}건</div>
            <div class="kpi-sub">케이스 ${st.caseLogs.length}회 · 파인만 ${st.feynmanLogs.length}회</div>
          </div>
        </div>

        <details class="card" id="starter-routine-card">
          <summary style="cursor:pointer; font-weight:700;">하루 30분 입문 루틴 (첫 2주 실전 체감 가이드 — 눌러서 펼치기)</summary>
          <div class="stack" style="margin-top:10px;">
            <p class="muted" style="margin:0;">통독 대신 매일 30분 블라인드 훈련 + 즉시 오차 피드백으로 사고 배선을 교체한다:</p>
            <div class="grid-3">
              <div class="card-sub stack">
                <strong>① 0~10분 · 바닥 점검 + 바이블 1절</strong>
                <span class="muted">Bio-Floor 수면·이탈 기록 후 현재 Stage 바이블 핵심 프로토콜 1개만 정독한다.</span>
                <button type="button" class="btn-secondary btn-sm" data-nav="bible">바이블 열기 ↗</button>
              </div>
              <div class="card-sub stack">
                <strong>② 10~22분 · 베이즈 1선 또는 블라인드 케이스 1선</strong>
                <span class="muted">정답을 보지 않고 사전확률 50% 또는 1·2·3차 파급효과를 직접 써 내려간다.</span>
                <div class="row">
                  <button type="button" class="btn-primary btn-sm" data-nav="bayes">베이즈 도장 ↗</button>
                  <button type="button" class="btn-secondary btn-sm" data-nav="models" data-sub="cases">블라인드 케이스 ↗</button>
                </div>
              </div>
              <div class="card-sub stack">
                <strong>③ 22~30분 · 파인만 4단계 + 1줄 오답노트</strong>
                <span class="muted">전문용어 없이 10살 설명 + 레드팀 반박 3쌍을 쓰고, 막힌 지점을 백로그에 잠근다.</span>
                <button type="button" class="btn-secondary btn-sm" data-nav="memory" data-sub="feynman">파인만 스튜디오 ↗</button>
              </div>
            </div>
          </div>
        </details>

        <div class="card stack" id="bio-floor-panel">
          <div class="row-between">
            <div>
              <h3 style="margin:0;">생물학적 바닥(Bio-Floor) & 의식적 연습 일일 로거</h3>
              <p class="muted" style="margin:2px 0 0;">제1~4장 연동: 수면 6.5시간 미만 시 공고화 경고 발동 · 주간 유산소 150분 기준 · 최적 가소성 오류율 12~20% 창 점검</p>
            </div>
            <span class="tag ${sleepLow ? 'tag-bad' : latestBio ? 'tag-ok' : ''}">
              ${latestBio ? `최근: 수면 ${latestBio.sleepHours}h · 유산소 ${latestBio.aerobicMins}분 · 오류율 ${latestBio.errorRatePct}% · 이탈 ${latestBio.focusBreaks ?? 0}회` : '오늘 기록 대기'}
            </span>
          </div>
          <div class="grid-4">
            <div>
              <label for="bio-sleep-input">전일 수면 시간(h)</label>
              <input type="number" step="0.5" min="0" max="24" id="bio-sleep-input" value="${latestBio ? latestBio.sleepHours : 7.5}" style="width:100%;">
            </div>
            <div>
              <label for="bio-aerobic-input">주간 누적 유산소(분)</label>
              <input type="number" step="10" min="0" max="1500" id="bio-aerobic-input" value="${latestBio ? latestBio.aerobicMins : 150}" style="width:100%;">
            </div>
            <div>
              <label for="bio-error-input">의식적 연습 오류율(%)</label>
              <input type="number" step="1" min="0" max="100" id="bio-error-input" value="${latestBio ? latestBio.errorRatePct : 15}" style="width:100%;">
            </div>
            <div>
              <label for="bio-focus-breaks-input">세션 주의 이탈 횟수(회)</label>
              <input type="number" step="1" min="0" max="200" id="bio-focus-breaks-input" value="${latestBio ? (latestBio.focusBreaks ?? 0) : 1}" style="width:100%;">
            </div>
          </div>
          <div class="row">
            <label for="bio-date-input">기록 일자</label>
            <input type="date" id="bio-date-input" value="${escapeHtml(latestBio?.dateStr || new Date().toLocaleDateString('sv-SE'))}" max="${escapeHtml(new Date().toLocaleDateString('sv-SE'))}" style="width:auto;">
            <button type="button" class="btn-primary" id="btn-log-bio">생물학·연습 상태 기록</button>
          </div>
          ${
            sleepLow
              ? `<div class="card-sub" id="bio-sleep-warning" style="border-color:var(--bad); color:var(--bad);">
                   <strong>⚠️ 수면 6.5시간 미만 — 공고화 저하 경고:</strong> 서파수면(SWS) 결손 상태에서는 신규 고난도 추론 학습 효율이 급감한다. 오늘은 엔진 4 SM-2 복습과 오류 로그 재점검을 권장한다.
                 </div>`
              : ''
          }
          ${
            latestBio
              ? `<div class="card-sub" id="bio-window-status">
                   <strong>판정 (${escapeHtml(latestBio.dateStr || new Date(latestBio.createdAt).toLocaleDateString('sv-SE'))}):</strong> ${sleepLow ? '<span style="color:var(--bad);">수면 바닥 미달(&lt;6.5h)</span>' : '수면 바닥 정상(≥6.5h)'} · 유산소 ${latestBio.aerobicMins >= 150 ? '목표(150분+) 달성' : `${150 - latestBio.aerobicMins}분 추가 권장`} ·
                   ${errInWindow ? '<span style="color:var(--ok);">최적 가소성 오류율 창(12~20%) 적중</span>' : latestBio.errorRatePct < 12 ? '<span style="color:var(--warn);">오류율 12% 미만 — 안전지대 정체 위험, 난이도 상향 필요</span>' : '<span style="color:var(--warn);">오류율 20% 초과 — 하위 기술 분해 후 감속 필요</span>'} ·
                   ${(Number(latestBio.focusBreaks) || 0) <= 3 ? '<span style="color:var(--ok);">집중 이탈 안정(≤3회)</span>' : `<span style="color:var(--warn);">집중 이탈 과다(${latestBio.focusBreaks}회 > 3회 — 알림 격리 필요)</span>`}
                 </div>`
              : ''
          }
        </div>

        <div class="grid-2">
          <div class="card stack">
            <h3 style="margin:0;">7대 전방위 지능 도메인 밸런스</h3>
            <div class="canvas-box"><canvas id="chart-radar" aria-label="7대 도메인 레이더 차트"></canvas></div>
          </div>
          <div class="card stack">
            <h3 style="margin:0;">초예측 실측 캘리브레이션 곡선 (대각선=이상적)</h3>
            <div class="canvas-box"><canvas id="chart-calibration" aria-label="예측 확신도 대 실측 적중률 캘리브레이션 곡선"></canvas></div>
          </div>
          <div class="card stack">
            <h3 style="margin:0;">베이즈 Brier Score 추이 (낮을수록 우수)</h3>
            <div class="canvas-box"><canvas id="chart-brier" aria-label="Brier 점수 추이 차트"></canvas></div>
          </div>
          <div class="card stack">
            <h3 style="margin:0;">페르미 오차 자릿수 추이 (|log10|)</h3>
            <div class="canvas-box"><canvas id="chart-fermi-trend" aria-label="페르미 오차 추이 차트"></canvas></div>
          </div>
        </div>

        <div class="grid-3">
          <div class="card stack">
            <h3 style="margin:0;">멘탈 모델 사용 편중도</h3>
            <div class="canvas-box"><canvas id="chart-model-dist" aria-label="멘탈 모델 도메인 분포 막대 차트"></canvas></div>
          </div>

          <div class="card stack">
            <div class="row-between">
              <h3 style="margin:0;">SM-2 오늘의 복습 대기열</h3>
              <span class="tag ${sm2DueCount > 0 ? 'tag-warn' : 'tag-ok'}">도래 ${sm2DueCount}건</span>
            </div>
            <div class="scroll-list" style="max-height:220px;" id="sm2-due-list">
              ${
                sm2Queue.length
                  ? sm2Queue
                      .map(
                        (it) => `
                        <div class="card-sub row-between">
                          <div>
                            <span class="tag ${it.isDue ? 'tag-warn' : 'tag-ok'}">${it.isDue ? '복습 도래' : `${it.interval}일 간격`}</span>
                            <strong style="margin-left:4px;">${escapeHtml(it.title)}</strong>
                            <div class="muted">${escapeHtml(it.type)} · EF ${it.ef}</div>
                          </div>
                          <button type="button" class="btn-secondary btn-sm" data-nav="memory" data-sub="${it.subtab}">복습 ↗</button>
                        </div>`
                      )
                      .join('')
                  : '<p class="muted">등록된 SM-2 복습 항목이 없다.</p>'
              }
            </div>
          </div>

          <div class="card stack">
            <div class="row-between">
              <h3 style="margin:0;">인지편향 오답 노트</h3>
              <button type="button" class="btn-secondary btn-sm" id="btn-add-bias-note">+ 오답 기록</button>
            </div>
            <div class="row">
              <input type="text" id="bias-tag-in" aria-label="편향 유형" placeholder="편향 유형 (예: 기저율 무시)" style="flex:1;">
              <input type="text" id="bias-detail-in" aria-label="맥락 및 교정 원칙" placeholder="맥락 및 교정 원칙" style="flex:2;">
            </div>
            <div class="scroll-list" style="max-height:175px;">
              ${
                st.biasNotes.length
                  ? st.biasNotes
                      .slice()
                      .reverse()
                      .map(
                        (bn) => `
                        <div class="card-sub">
                          <div class="row-between">
                            <strong>${escapeHtml(bn.tag)}</strong>
                            <span class="tag">${escapeHtml(bn.source)}</span>
                          </div>
                          <p class="muted" style="margin:4px 0 0;">${escapeHtml(bn.detail)}</p>
                        </div>`
                      )
                      .join('')
                  : '<p class="muted">누적된 인지편향 오답이 아직 없다.</p>'
              }
            </div>
          </div>
        </div>
      </div>
    `;

    clearAndSetHtml(container, html);

    drawRadarChart(
      container.querySelector('#chart-radar'),
      ['1.뇌하드웨어', '2.구조해독', '3.기억체계', '4.멘탈모델', '5.확률예측', '6.이종융합', '7.메타러닝'],
      domainScores
    );
    drawCalibrationChart(container.querySelector('#chart-calibration'), st.bayesLogs, st.gatekeeperLogs);

    const bayesPts = st.bayesLogs.slice(-12).map((b) => b.userBrier);
    drawLineChart(container.querySelector('#chart-brier'), {
      labels: bayesPts.map((_, i) => `#${i + 1}`),
      yMin: 0,
      yMax: 0.5,
      emptyMessage: '베이즈 시나리오를 1회 이상 완료하면 Brier 추이가 표시된다.',
      series: [{ label: 'Brier Score', data: bayesPts, color: '#60a5fa' }],
    });

    const fermiPts = st.fermiLogs.slice(-12).map((f) => Math.min(2.5, f.logError || 0));
    drawLineChart(container.querySelector('#chart-fermi-trend'), {
      labels: fermiPts.map((_, i) => `#${i + 1}`),
      yMin: 0,
      yMax: 2.5,
      emptyMessage: '페르미 추정 랩을 1회 이상 기록하면 오차 추이가 표시된다.',
      series: [{ label: '자릿수 오차(|log10|)', data: fermiPts, color: '#fbbf24' }],
    });

    drawBarChart(
      container.querySelector('#chart-model-dist'),
      Object.entries(domCounts).map(([k, v]) => ({ label: k, value: v, color: '#34d399' }))
    );

    // Event handlers
    container.querySelector('#dash-day-input').addEventListener('change', (e) => {
      store.setCurrentDay(e.target.value);
      render();
    });

    container.querySelector('#btn-log-bio').addEventListener('click', () => {
      const sh = container.querySelector('#bio-sleep-input').value;
      const am = container.querySelector('#bio-aerobic-input').value;
      const er = container.querySelector('#bio-error-input').value;
      const fb = container.querySelector('#bio-focus-breaks-input')?.value ?? 0;
      const dateStr = container.querySelector('#bio-date-input')?.value || '';
      store.logBioSession({ sleepHours: sh, aerobicMins: am, errorRatePct: er, focusBreaks: fb, dateStr });
      render();
    });

    container.querySelector('#btn-add-bias-note').addEventListener('click', () => {
      const tag = container.querySelector('#bias-tag-in').value.trim();
      const detail = container.querySelector('#bias-detail-in').value.trim();
      if (!tag || !detail) return;
      store.addBiasNote({ source: '수동 오답노트', tag, detail });
      render();
    });

    container.querySelectorAll('[data-nav]').forEach((b) =>
      b.addEventListener('click', () => appApi.navigateTo(b.dataset.nav, b.dataset.sub ? { subtab: b.dataset.sub } : {}))
    );

    container.querySelector('#btn-export-backup').addEventListener('click', () => {
      const jsonStr = store.exportFullBackup();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `polymath-backup-day${st.currentDay}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      appApi.showBanner('전체 학습 기록 JSON 백업을 다운로드했다.');
    });

    const fileInput = container.querySelector('#import-backup-file');
    container.querySelector('#btn-import-trigger').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      const text = await f.text();
      const res = store.importFullBackup(text);
      if (!res.ok) appApi.showBanner(`백업 복원 실패: ${res.error}`, true);
      else {
        appApi.showBanner('백업 파일에서 전체 상태를 성공적으로 복원했다.');
        render();
      }
      fileInput.value = '';
    });

    container.querySelector('#btn-reset-all').addEventListener('click', async () => {
      const ok = await appApi.confirmAction(
        '전체 기록 초기화',
        '모든 훈련 로그, 백로그, 패치 이력이 초기 상태로 되돌아간다. 먼저 JSON 백업을 저장했는지 확인하라. 계속할까?'
      );
      if (ok) {
        store.resetAllProgress();
        appApi.showBanner('모든 상태가 초기값으로 리셋되었다.');
        render();
      }
    });
  }

  render();
}
