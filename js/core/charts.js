/**
 * DPR-aware Canvas 2D charting utilities (zero dependencies).
 * Colors dynamically adapt to light/dark computed theme.
 */

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  const dark =
    document.querySelector('meta[name="color-scheme"]')?.content === 'dark' ||
    (document.querySelector('meta[name="color-scheme"]')?.content !== 'light' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  return {
    bg: styles.getPropertyValue('--surface-card').trim() || (dark ? '#111827' : '#ffffff'),
    grid: dark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.12)',
    text: styles.getPropertyValue('--text-muted').trim() || (dark ? '#94a3b8' : '#475569'),
    strong: styles.getPropertyValue('--text-main').trim() || (dark ? '#f1f5f9' : '#0f172a'),
    primary: dark ? '#60a5fa' : '#1d4ed8',
    secondary: dark ? '#34d399' : '#059669',
    accent: dark ? '#fbbf24' : '#d97706',
    danger: dark ? '#f87171' : '#dc2626',
  };
}

function setupCanvas(canvas, cssHeight = 230) {
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, Math.round(rect.width || canvas.parentElement?.clientWidth || 480));
  const h = cssHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * Multi-series line chart (0..1 or auto-scaled Y)
 */
export function drawLineChart(canvas, { labels = [], series = [], yMin = 0, yMax = 1, ySuffix = '', emptyMessage = '데이터가 기록되면 추이 그래프가 표시된다.' }) {
  if (!canvas) return;
  const c = getThemeColors();
  const { ctx, w, h } = setupCanvas(canvas, 220);
  const pad = { l: 44, r: 16, t: 28, b: 30 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  // Horizontal grid
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = c.text;
  ctx.textAlign = 'right';
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = yMin + ((yMax - yMin) * i) / ticks;
    const y = pad.t + ph - (ph * i) / ticks;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();
    const labelStr = ySuffix === '%' ? `${Math.round(val * 100)}%` : val.toFixed(2).replace(/\.00$/, '');
    ctx.fillText(labelStr, pad.l - 6, y + 4);
  }

  // Legend
  let lx = pad.l;
  ctx.textAlign = 'left';
  series.forEach((s) => {
    ctx.fillStyle = s.color || c.primary;
    ctx.fillRect(lx, 8, 12, 4);
    ctx.fillStyle = c.strong;
    ctx.fillText(s.label, lx + 16, 14);
    lx += ctx.measureText(s.label).width + 32;
  });

  const hasAnyData = series.some((s) => Array.isArray(s.data) && s.data.length > 0);
  if (!hasAnyData) {
    ctx.fillStyle = c.text;
    ctx.textAlign = 'center';
    ctx.fillText(emptyMessage, w / 2, pad.t + ph / 2 + 4);
    return;
  }

  // X labels
  const n = Math.max(1, labels.length);
  ctx.fillStyle = c.text;
  ctx.textAlign = 'center';
  labels.forEach((lbl, idx) => {
    const x = n === 1 ? pad.l + pw / 2 : pad.l + (pw * idx) / (n - 1);
    ctx.fillText(String(lbl), x, h - 10);
  });

  // Lines & points
  series.forEach((s) => {
    const pts = s.data || [];
    if (!pts.length) return;
    const color = s.color || c.primary;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach((val, idx) => {
      const clamped = Math.max(yMin, Math.min(yMax, Number(val)));
      const x = pts.length === 1 ? pad.l + pw / 2 : pad.l + (pw * idx) / (pts.length - 1);
      const y = pad.t + ph - ((clamped - yMin) / (yMax - yMin || 1)) * ph;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = color;
    pts.forEach((val, idx) => {
      const clamped = Math.max(yMin, Math.min(yMax, Number(val)));
      const x = pts.length === 1 ? pad.l + pw / 2 : pad.l + (pw * idx) / (pts.length - 1);
      const y = pad.t + ph - ((clamped - yMin) / (yMax - yMin || 1)) * ph;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

/**
 * 7-Domain Radar Chart
 */
export function drawRadarChart(canvas, labels, values) {
  if (!canvas) return;
  const c = getThemeColors();
  const { ctx, w, h } = setupCanvas(canvas, 250);
  const cx = w / 2;
  const cy = h / 2 + 8;
  const r = Math.min(w, h) * 0.34;
  const count = labels.length;

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  // Rings
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring++) {
    const rr = (r * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const ang = -Math.PI / 2 + (Math.PI * 2 * (i % count)) / count;
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Spokes + labels
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = c.strong;
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / count;
    const x2 = cx + Math.cos(ang) * r;
    const y2 = cy + Math.sin(ang) * r;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const lx = cx + Math.cos(ang) * (r + 18);
    const ly = cy + Math.sin(ang) * (r + 18);
    ctx.textAlign = Math.cos(ang) > 0.2 ? 'left' : Math.cos(ang) < -0.2 ? 'right' : 'center';
    ctx.fillText(labels[i], lx, ly + 4);
  }

  // Value polygon
  ctx.beginPath();
  values.forEach((v, i) => {
    const norm = Math.max(0.05, Math.min(1, v / 100));
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / count;
    const x = cx + Math.cos(ang) * r * norm;
    const y = cy + Math.sin(ang) * r * norm;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
  ctx.fill();
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * Horizontal Bar Chart (e.g. Mental Model domain concentration)
 */
export function drawBarChart(canvas, items) {
  if (!canvas) return;
  const c = getThemeColors();
  const { ctx, w, h } = setupCanvas(canvas, 220);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  if (!items.length) {
    ctx.fillStyle = c.text;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('데이터가 누적되면 차트가 표시된다.', w / 2, h / 2);
    return;
  }

  const maxV = Math.max(1, ...items.map((x) => x.value));
  const pad = { l: 86, r: 36, t: 16, b: 16 };
  const rowH = (h - pad.t - pad.b) / items.length;
  ctx.font = '11.5px system-ui, sans-serif';

  items.forEach((it, idx) => {
    const y = pad.t + idx * rowH + rowH * 0.2;
    const bh = Math.max(10, rowH * 0.58);
    const bw = ((w - pad.l - pad.r) * it.value) / maxV;
    ctx.fillStyle = c.strong;
    ctx.textAlign = 'right';
    ctx.fillText(it.label, pad.l - 8, y + bh * 0.72);

    ctx.fillStyle = it.color || c.primary;
    ctx.fillRect(pad.l, y, Math.max(2, bw), bh);

    ctx.fillStyle = c.text;
    ctx.textAlign = 'left';
    ctx.fillText(String(it.value), pad.l + bw + 6, y + bh * 0.72);
  });
}

/**
 * Log10 interval chart for Fermi estimation comparison
 */
export function drawFermiLogChart(canvas, { low, est, high, answer }) {
  if (!canvas) return;
  const c = getThemeColors();
  const { ctx, w, h } = setupCanvas(canvas, 140);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  const lowVal = Number(low);
  const estVal = Number(est);
  const highVal = Number(high);
  const ansVal = Number(answer);
  const posVals = [lowVal > 0 ? lowVal : null, estVal, highVal, ansVal].filter((v) => Number.isFinite(v) && v > 0);
  if (posVals.length < 2) return;

  const logs = posVals.map((v) => Math.log10(v));
  const minL = Math.floor(Math.min(...logs)) - 0.5;
  const maxL = Math.ceil(Math.max(...logs)) + 0.5;
  const padL = 32;
  const padR = 32;
  const xFor = (v) => padL + ((Math.log10(v) - minL) / (maxL - minL || 1)) * (w - padL - padR);

  // Axis
  const axisY = 92;
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, axisY);
  ctx.lineTo(w - padR, axisY);
  ctx.stroke();

  ctx.font = '11px ui-monospace, monospace';
  ctx.fillStyle = c.text;
  ctx.textAlign = 'center';
  for (let p = Math.ceil(minL); p <= Math.floor(maxL); p++) {
    const px = xFor(10 ** p);
    ctx.beginPath();
    ctx.moveTo(px, axisY - 4);
    ctx.lineTo(px, axisY + 4);
    ctx.stroke();
    ctx.fillText(`10^${p}`, px, axisY + 18);
  }

  // User interval bar (clamp low <= 0 cleanly to left boundary without distorting log10 axis)
  const lowClampedZero = !Number.isFinite(lowVal) || lowVal <= 0;
  const xLow = lowClampedZero ? padL : xFor(lowVal);
  const xHigh = Number.isFinite(highVal) && highVal > 0 ? xFor(highVal) : xLow + 8;
  const xEst = Number.isFinite(estVal) && estVal > 0 ? xFor(estVal) : xLow;
  const barW = Math.max(4, xHigh - xLow);

  ctx.fillStyle = 'rgba(59, 130, 246, 0.28)';
  ctx.fillRect(xLow, 42, barW, 16);
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(xLow, 42);
  ctx.lineTo(xLow + barW, 42);
  ctx.lineTo(xLow + barW, 58);
  ctx.lineTo(xLow, 58);
  if (!lowClampedZero) ctx.lineTo(xLow, 42);
  ctx.stroke();

  if (lowClampedZero) {
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, 40);
    ctx.lineTo(padL, 60);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = c.accent;
    ctx.textAlign = 'left';
    ctx.fillText('≤0', padL + 2, 34);
  }

  // User Est marker
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.arc(xEst, 50, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillText('내 추정', xEst, 34);

  // Reference Answer marker
  if (ansVal > 0) {
    const xRef = xFor(ansVal);
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.moveTo(xRef, 68);
    ctx.lineTo(xRef - 6, 80);
    ctx.lineTo(xRef + 6, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillText('기준치', xRef, 128);
  }
}

/**
 * Calibration Curve Chart (Separate Bayes 0-100% and Gatekeeper 25-100% series + 45 deg diagonal)
 */
export function drawCalibrationChart(canvas, bayesLogs = [], gatekeeperLogs = []) {
  if (!canvas) return;
  const c = getThemeColors();
  const { ctx, w, h } = setupCanvas(canvas, 220);
  const pad = { l: 46, r: 18, t: 26, b: 32 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  // Grid & Axes (0..100%)
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = c.text;
  for (let i = 0; i <= 4; i++) {
    const pct = i * 25;
    const y = pad.t + ph - (ph * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(`${pct}%`, pad.l - 6, y + 4);

    const x = pad.l + (pw * i) / 4;
    ctx.textAlign = 'center';
    ctx.fillText(`${pct}%`, x, h - 10);
  }

  // 45-degree ideal calibration diagonal
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = c.secondary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t);
  ctx.stroke();
  ctx.restore();

  const bayesPairs = [];
  for (const bl of bayesLogs) {
    const p = bl.userProbs?.[bl.userProbs.length - 1];
    if (typeof p === 'number') bayesPairs.push({ p: p * 100, y: bl.outcome ? 100 : 0 });
  }
  const gkPairs = [];
  for (const gk of gatekeeperLogs) {
    for (const ib of gk.itemBreakdown || []) {
      const conf = Number(ib.ans?.conf);
      if (Number.isFinite(conf)) gkPairs.push({ p: conf, y: ib.isRight ? 100 : 0 });
    }
  }

  // Separate Legend
  ctx.textAlign = 'left';
  ctx.fillStyle = c.secondary;
  ctx.fillText('--- 이상적(45°)', pad.l, 14);
  ctx.fillStyle = c.primary;
  ctx.fillText('● 베이즈(0~100%)', pad.l + 94, 14);
  ctx.fillStyle = c.accent;
  ctx.fillText('■ 관문(25~100%)', pad.l + 206, 14);

  if (!bayesPairs.length && !gkPairs.length) {
    ctx.fillStyle = c.text;
    ctx.textAlign = 'center';
    ctx.fillText('베이즈 예측 또는 게이트키퍼 응시 후 캘리브레이션 곡선이 그려진다.', w / 2, h / 2);
    return;
  }

  const binAndPlot = (pairs, color, shape, labelDy) => {
    if (!pairs.length) return;
    const bins = [[], [], [], [], []];
    for (const pr of pairs) {
      const bi = Math.min(4, Math.max(0, Math.floor(pr.p / 20)));
      bins[bi].push(pr);
    }
    const pts = [];
    bins.forEach((arr) => {
      if (!arr.length) return;
      const meanP = arr.reduce((a, b) => a + b.p, 0) / arr.length;
      const meanY = arr.reduce((a, b) => a + b.y, 0) / arr.length;
      pts.push({ x: pad.l + (meanP / 100) * pw, y: pad.t + ph - (meanY / 100) * ph, n: arr.length });
    });
    if (pts.length >= 2) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }
    ctx.fillStyle = color;
    pts.forEach((pt) => {
      if (shape === 'square') {
        ctx.fillRect(pt.x - 4, pt.y - 4, 8, 8);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`n=${pt.n}`, pt.x, pt.y + labelDy);
    });
  };

  binAndPlot(bayesPairs, c.primary, 'circle', -8);
  binAndPlot(gkPairs, c.accent, 'square', 14);
}

/**
 * Horizontal Tornado Bar Chart for Fermi Variable Uncertainty Contributions
 */
export function drawFermiSensitivityChart(canvas, sensitivityItems = []) {
  if (!canvas) return;
  const c = getThemeColors();
  const rows = sensitivityItems.slice(0, 6);
  const hCss = Math.max(140, rows.length * 32 + 44);
  const { ctx, w, h } = setupCanvas(canvas, hCss);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);

  if (!rows.length) return;
  const maxSpan = Math.max(0.1, ...rows.map((r) => Number(r.spanLog10) || 0));
  const pad = { l: 138, r: 68, t: 24, b: 14 };
  const pw = Math.max(60, w - pad.l - pad.r);

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = c.strong;
  ctx.textAlign = 'left';
  ctx.fillText('변수별 로그 불확실성 기여 토네이도 차트 (log10(상한/하한))', 12, 15);

  rows.forEach((it, idx) => {
    const y = pad.t + idx * 30;
    const label = it.label.length > 14 ? `${it.label.slice(0, 14)}…` : it.label;
    ctx.fillStyle = c.text;
    ctx.textAlign = 'right';
    ctx.fillText(label, pad.l - 8, y + 15);

    const barW = Math.max(4, (Number(it.spanLog10) / maxSpan) * pw);
    ctx.fillStyle = idx === 0 ? c.danger : idx === 1 ? c.accent : c.primary;
    ctx.fillRect(pad.l, y + 4, barW, 16);

    ctx.fillStyle = c.strong;
    ctx.textAlign = 'left';
    ctx.fillText(`${it.spanLog10.toFixed(2)} (${it.sharePct}%)`, pad.l + barW + 6, y + 16);
  });
}
