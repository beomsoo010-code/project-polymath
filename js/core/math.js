/**
 * Exact mathematical engines for PROJECT POLYMATH:
 * 1. Sequential Bayesian Updating & Brier Score + Bias Diagnostics
 * 2. Fermi Decomposition with proper interval arithmetic & log10 order-of-magnitude error
 * 3. SuperMemo SM-2 spaced repetition algorithm
 */

export const BAYES_CONFIG = Object.freeze({
  BRIER_EXCELLENT: 0.16,
  BRIER_PASS: 0.18,
  BRIER_WARN: 0.20,
  NOISE_LOG_LR_MAX: Math.log(1.25),
  NOISE_SHIFT_MAX: 0.03,
  TRAP_LOG_LR_ERR_MAX: 0.70,
});

function logit(p) {
  const c = Math.min(0.995, Math.max(0.005, Number(p) || 0.5));
  return Math.log(c / (1 - c));
}

export function clampProb(p) {
  const n = Number(p);
  if (!Number.isFinite(n)) return 0.5;
  return Math.min(0.999, Math.max(0.001, n));
}

export function probToOdds(p) {
  const cp = clampProb(p);
  return cp / (1 - cp);
}

export function oddsToProb(odds) {
  if (!Number.isFinite(odds) || odds < 0) return 0.5;
  return odds / (1 + odds);
}

/**
 * Computes exact sequential Bayesian trajectory.
 * @param {number} prior in (0,1)
 * @param {Array<{pEH:number, pEnH:number, kind?:string}>} clues
 * @returns {{ posteriors: number[], likelihoodRatios: number[] }}
 */
export function computeBayesTrajectory(prior, clues) {
  let odds = probToOdds(prior);
  const posteriors = [clampProb(prior)];
  const likelihoodRatios = [];
  for (const clue of clues) {
    const pEH = clampProb(clue.pEH);
    const pEnH = clampProb(clue.pEnH);
    const lr = pEH / pEnH;
    odds *= lr;
    likelihoodRatios.push(lr);
    posteriors.push(clampProb(oddsToProb(odds)));
  }
  return { posteriors, likelihoodRatios };
}

export function brierScore(prob, outcomeBool) {
  const p = Number(prob);
  const y = outcomeBool ? 1 : 0;
  if (!Number.isFinite(p)) return 1;
  return (p - y) ** 2;
}

/**
 * Diagnoses user probability updates vs exact Bayes trajectory in log-odds space.
 */
export function diagnoseBayesRun({ prior, clues, userProbs, exactProbs, outcome }) {
  const y = outcome ? 1 : 0;
  const userFinal = userProbs[userProbs.length - 1];
  const exactFinal = exactProbs[exactProbs.length - 1];
  const userBrier = brierScore(userFinal, outcome);
  const exactBrier = brierScore(exactFinal, outcome);

  const userMeanBrier = userProbs.reduce((acc, p) => acc + brierScore(p, outcome), 0) / userProbs.length;
  const exactMeanBrier = exactProbs.reduce((acc, p) => acc + brierScore(p, outcome), 0) / exactProbs.length;

  const initDiff = Math.abs(userProbs[0] - prior);
  let noiseOverreactionCount = 0;
  let conservatismCount = 0;
  let overreactionCount = 0;

  for (let i = 0; i < clues.length; i++) {
    const refPrev = i === 0 ? prior : userProbs[i];
    const uCur = userProbs[i + 1];
    const uLogLr = logit(uCur) - logit(refPrev);
    const lr = clampProb(clues[i].pEH) / clampProb(clues[i].pEnH);
    const eLogLr = Math.log(lr);
    const absELogLr = Math.abs(eLogLr);
    const convergedOnStep1 = i === 0 && Math.abs(userProbs[1] - exactProbs[1]) <= 0.06;
    const isNearNeutral = absELogLr <= BAYES_CONFIG.NOISE_LOG_LR_MAX || clues[i].kind === 'noise';
    const isTrapSignal = clues[i].kind === 'trap' && absELogLr > BAYES_CONFIG.NOISE_LOG_LR_MAX;
    const userMovedStep1 = i > 0 || Math.abs(uCur - userProbs[0]) > BAYES_CONFIG.NOISE_SHIFT_MAX;
    const movingTowardPrior =
      i === 0 &&
      uCur >= Math.min(userProbs[0], prior) - 1e-9 &&
      uCur <= Math.max(userProbs[0], prior) + 1e-9;

    let countedTrapOver = false;
    if (isNearNeutral) {
      if (
        !convergedOnStep1 &&
        !movingTowardPrior &&
        userMovedStep1 &&
        Math.abs(uLogLr) > BAYES_CONFIG.NOISE_LOG_LR_MAX &&
        Math.abs(uLogLr - eLogLr) > BAYES_CONFIG.NOISE_LOG_LR_MAX
      ) {
        noiseOverreactionCount++;
      }
    } else if (isTrapSignal && !convergedOnStep1) {
      const sameSign = Math.sign(uLogLr) === Math.sign(eLogLr);
      if (
        (sameSign && Math.abs(uLogLr) > absELogLr + BAYES_CONFIG.TRAP_LOG_LR_ERR_MAX) ||
        (Math.abs(uLogLr) > 0.25 && !sameSign)
      ) {
        noiseOverreactionCount++;
        countedTrapOver = true;
      }
    }

    if (!convergedOnStep1 && absELogLr >= 0.35 && !countedTrapOver) {
      if (Math.sign(uLogLr) !== Math.sign(eLogLr) || Math.abs(uLogLr) < absELogLr * 0.45) {
        conservatismCount++;
      } else if (!isTrapSignal && Math.abs(uLogLr) > absELogLr * 1.75) {
        overreactionCount++;
      }
    }
  }

  const extremeError =
    (userFinal >= 0.9 && y === 0) || (userFinal <= 0.1 && y === 1);

  const flags = [];
  if (initDiff >= 0.15) flags.push('기저율 이탈(초기 예측이 사전확률에서 크게 벗어남)');
  if (noiseOverreactionCount > 0) flags.push(`노이즈/함정 과잉반응(${noiseOverreactionCount}회)`);
  if (conservatismCount > 0) flags.push(`보수주의 편향/업데이트 지연(${conservatismCount}회)`);
  if (overreactionCount > 0) flags.push(`단서 과대반응(${overreactionCount}회)`);
  if (extremeError) flags.push('극단 과신(90% 이상 또는 10% 이하에서 오답)');

  const verdictTier = userBrier <= BAYES_CONFIG.BRIER_EXCELLENT
    ? 'excellent'
    : userBrier <= BAYES_CONFIG.BRIER_PASS
      ? 'pass'
      : userBrier <= BAYES_CONFIG.BRIER_WARN
        ? 'warn'
        : 'fail';

  return {
    userFinal,
    exactFinal,
    userBrier,
    exactBrier,
    userMeanBrier,
    exactMeanBrier,
    noiseOverreactionCount,
    verdictTier,
    flags: flags.length ? flags : ['양호한 베이즈 캘리브레이션'],
  };
}

/**
 * Computes true One-at-a-Time (OAT) output uncertainty span and squared log-variance contribution %.
 * Accounts for ×, ÷, +, − across the entire variable chain.
 * @param {Array<{label?:string, op?:string, low:number|string, est:number|string, high:number|string}>} nodes
 */
export function computeFermiSensitivity(nodes) {
  if (!Array.isArray(nodes) || !nodes.length) return [];
  const baseNodes = nodes.map((n, idx) => ({
    op: idx === 0 ? '×' : String(n.op || '×').trim(),
    low: Number(n.est),
    est: Number(n.est),
    high: Number(n.est),
  }));

  const items = nodes.map((n, idx) => {
    const low = Number(n.low);
    const high = Number(n.high);
    const est = Number(n.est);
    let spanLog10 = 0;

    if (Number.isFinite(low) && Number.isFinite(high) && high > low && Number.isFinite(est)) {
      const lowChain = baseNodes.map((b, bi) => (bi === idx ? { ...b, low, est: low, high: low } : b));
      const highChain = baseNodes.map((b, bi) => (bi === idx ? { ...b, low: high, est: high, high } : b));
      const rLow = evaluateFermiNodes(lowChain);
      const rHigh = evaluateFermiNodes(highChain);
      if (rLow.valid && rHigh.valid && rLow.est > 0 && rHigh.est > 0) {
        spanLog10 = Math.abs(Math.log10(rHigh.est / rLow.est));
      } else if (low > 0) {
        spanLog10 = Math.log10(high / low);
      }
    }

    return {
      index: idx + 1,
      label: String(n.label || `변수 ${idx + 1}`),
      low,
      est,
      high,
      spanLog10,
      varianceWeight: spanLog10 ** 2,
    };
  });

  const totalVar = items.reduce((s, x) => s + x.varianceWeight, 0);
  return items
    .map((it) => ({
      ...it,
      sharePct: totalVar > 0 ? Math.round((it.varianceWeight / totalVar) * 100) : 0,
    }))
    .sort((a, b) => b.varianceWeight - a.varianceWeight || b.spanLog10 - a.spanLog10);
}

/**
 * Evaluates Fermi variable chain with proper interval arithmetic.
 * Operators supported: '×' / '*', '÷' / '/', '+', '−' / '-'.
 */
export function evaluateFermiNodes(nodes, referenceAnswer) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { valid: false, error: '변수를 최소 1개 이상 입력하라.' };
  }

  const parseNode = (n, idx) => {
    if (
      n.low === '' || n.est === '' || n.high === '' ||
      n.low == null || n.est == null || n.high == null
    ) {
      return { err: `${idx + 1}번째 변수(${n.label || idx + 1})의 하한·추정·상한 값을 모두 입력하라.` };
    }
    const low = Number(n.low);
    const est = Number(n.est);
    const high = Number(n.high);
    const op = idx === 0 ? '×' : String(n.op || '×').trim();
    if (!Number.isFinite(low) || !Number.isFinite(est) || !Number.isFinite(high)) {
      return { err: `${idx + 1}번째 변수에 유효한 숫자를 입력하라.` };
    }
    if (low > est || est > high) {
      return { err: `${idx + 1}번째 변수(${n.label || idx + 1})는 하한 ≤ 추정 ≤ 상한이어야 한다.` };
    }
    if (idx > 0 && (op === '÷' || op === '/') && (low <= 0 || est <= 0 || high <= 0)) {
      return { err: `${idx + 1}번째 변수(${n.label || idx + 1})는 나눗셈이므로 0보다 커야 한다.` };
    }
    return { op, low, est, high };
  };

  const first = parseNode(nodes[0], 0);
  if (first.err) return { valid: false, error: first.err };

  let low = first.low;
  let est = first.est;
  let high = first.high;

  for (let i = 1; i < nodes.length; i++) {
    const cur = parseNode(nodes[i], i);
    if (cur.err) return { valid: false, error: cur.err };

    if (cur.op === '×' || cur.op === '*') {
      const products = [low * cur.low, low * cur.high, high * cur.low, high * cur.high];
      low = Math.min(...products);
      high = Math.max(...products);
      est = est * cur.est;
    } else if (cur.op === '÷' || cur.op === '/') {
      const quotients = [low / cur.low, low / cur.high, high / cur.low, high / cur.high];
      low = Math.min(...quotients);
      high = Math.max(...quotients);
      est = est / cur.est;
    } else if (cur.op === '+') {
      low = low + cur.low;
      high = high + cur.high;
      est = est + cur.est;
    } else if (cur.op === '−' || cur.op === '-') {
      low = low - cur.high;
      high = high - cur.low;
      est = est - cur.est;
    } else {
      return { valid: false, error: `지원하지 않는 연산자: ${cur.op}` };
    }
  }

  if (!Number.isFinite(est) || est <= 0) {
    return {
      valid: false,
      error: `최종 추정값이 양수가 아니다(${Number.isFinite(est) ? est.toFixed(2) : 'NaN'}). 변수 연산을 점검하라.`,
    };
  }

  const ref = Number(referenceAnswer);
  const logError = ref > 0 ? Math.abs(Math.log10(est) - Math.log10(ref)) : null;
  const ratio = ref > 0 ? est / ref : null;
  const captured = ref > 0 ? (low <= ref && ref <= high) : false;

  return {
    valid: true,
    low,
    est,
    high,
    logError,
    ratio,
    captured,
  };
}

export function formatSci(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return 'N/A';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e6 || abs < 1e-2) {
    return n.toExponential(2);
  }
  if (abs >= 100) return Math.round(n).toLocaleString('ko-KR');
  return Number(n.toPrecision(3)).toLocaleString('ko-KR');
}

/**
 * Exact SuperMemo SM-2 algorithm.
 * @param {{ interval?: number, repetition?: number, ef?: number }} prev
 * @param {number} quality 0..5
 * @param {number} nowMs
 */
export function calculateSM2(prev, quality, nowMs = Date.now()) {
  const qRaw = Number(quality);
  const q = Number.isFinite(qRaw) ? Math.max(0, Math.min(5, Math.round(qRaw))) : 3;
  const rawRep = Number(prev?.repetition ?? 0);
  let rep = Number.isFinite(rawRep) && rawRep >= 0 ? Math.floor(rawRep) : 0;
  const rawInterval = Number(prev?.interval ?? 0);
  let interval = Number.isFinite(rawInterval) && rawInterval >= 0 ? Math.round(rawInterval) : 0;
  const rawEf = Number(prev?.ef ?? 2.5);
  let ef = Number.isFinite(rawEf) && rawEf >= 1.3 ? rawEf : 2.5;
  const safeNow = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const prevUpdated = Number(prev?.updatedAt);
  const elapsedDays = Number.isFinite(prevUpdated) && prevUpdated > 0 ? Math.max(0, (safeNow - prevUpdated) / 86400000) : null;
  const isEarlyReview = elapsedDays !== null && interval > 0 && q >= 3 && elapsedDays < interval * 0.5;

  if (q < 3) {
    rep = 0;
    interval = 1;
    ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  } else if (isEarlyReview) {
    interval = Math.max(1, interval);
  } else {
    if (rep === 0) interval = 1;
    else if (rep === 1) interval = 6;
    else interval = Math.max(1, Math.round(interval * ef));
    rep += 1;
    ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  }

  if (!Number.isFinite(ef) || ef < 1.3) ef = 1.3;
  ef = Math.min(3.0, Math.round(ef * 100) / 100);

  const dueAt = safeNow + interval * 86400000;
  return { repetition: rep, interval, ef, quality: q, dueAt, updatedAt: safeNow };
}
