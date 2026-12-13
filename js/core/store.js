/**
 * Persistent state, patch overlay & snapshot rollback manager, and backup/restore.
 * Zero external servers — 100% browser localStorage + deep-cloned in-memory state.
 */
import { BAYES_CONFIG, calculateSM2 } from './math.js';
import { findDangerousKey, validatePatchPayload } from './patchValidator.js';

export const STORAGE_KEY = 'polymath_os_v3';

const DEFAULT_PALACES = [
  {
    id: 'palace-brain-hw',
    name: '제1궁전: 뇌 하드웨어 스튜디오',
    layout: 'studio',
    createdAt: 1700000000000,
    loci: [
      { id: 'L1', x: 0.14, y: 0.22, label: '현관 철문', concept: '아세틸콜린 게이팅(집중)', pao: '01 아인슈타인', vivid: '현관 문고리에 거대한 황금 열쇠(아세틸콜린)가 꽂혀 전기가 튀며 뇌 문이 열린다.' },
      { id: 'L2', x: 0.36, y: 0.22, label: '수면 캡슐', concept: '서파수면(SWS) 해마-신피질 전이', pao: '12 나폴레옹', vivid: '캡슐 안 서파 파도 위로 해마 모양의 택배 상자들이 신피질 선반으로 날아간다.' },
      { id: 'L3', x: 0.62, y: 0.24, label: '러닝머신 데스크', concept: '유산소 운동과 BDNF 해마 가소성', pao: '23 메시', vivid: '러닝머신 위를 전력 질주할 때마다 바닥에서 형광 녹색 BDNF 비료가 뿜어져 뇌 뿌리에 스민다.' },
      { id: 'L4', x: 0.84, y: 0.38, label: '카지노 슬롯머신', concept: '도파민 보상 예측 오류(RPE)', pao: '34 셜록', vivid: '슬롯머신이 터질 때마다 기대보다 큰 보상이 나와 기저선 물탱크를 출렁이게 만든다.' },
      { id: 'L5', x: 0.72, y: 0.74, label: '암실 차트 보드', concept: '툴민 논증 6요소 해체', pao: '45 파인만', vivid: '어두운 보드에 X-Ray 광선을 쏘자 화려한 문장의 숨은 전제 뼈대가 형광으로 드러난다.' },
      { id: 'L6', x: 0.28, y: 0.74, label: '금고형 계산대', concept: '베이즈 사전확률과 우도비', pao: '56 베이즈', vivid: '금고 다이얼을 우도비 배수만큼 돌릴 때마다 기저율 추의 균형이 재조정된다.' },
    ],
    sm2: { repetition: 0, interval: 1, ef: 2.5, dueAt: 0 },
  },
  {
    id: 'palace-models-museum',
    name: '제2궁전: 멘탈 모델 전략 박물관',
    layout: 'museum',
    createdAt: 1700000001000,
    loci: [
      { id: 'L1', x: 0.16, y: 0.25, label: '대리석 로비', concept: 'M001 제1원리 사고 & M002 역발상', pao: '07 다윈', vivid: '로비 대리석 동상을 망치로 깨고 원자 블록부터 거꾸로 조립해 출구부터 거슬러 걷는다.' },
      { id: 'L2', x: 0.45, y: 0.22, label: '병목 유리관', concept: 'M037 제약 이론 & M033 레버리지', pao: '19 멍거', vivid: '모래시계 허리가 좁아진 병목 유리관에 지렛대를 대자 전체 공장이 단번에 뚫린다.' },
      { id: 'L3', x: 0.80, y: 0.28, label: '과녁 표적실', concept: 'M065 굿하트의 법칙 & M056 인센티브', pao: '42 테틀록', vivid: '과녁 점수를 측정 지표로 삼자 궁수들이 화살을 쏜 뒤 종이 과녁을 직접 옮겨 붙인다.' },
      { id: 'L4', x: 0.76, y: 0.72, label: '거북이 수조', concept: 'M091 시간 지연 & M096 코브라 효과', pao: '77 메도우스', vivid: '온수 수도꼭지를 급히 돌리자 10분 뒤 수조가 끓어 넘치며 뱀들이 사방에서 튀어나온다.' },
      { id: 'L5', x: 0.22, y: 0.72, label: '쌍둥이 체스판', concept: 'M080 죄수의 딜레마 & M084 BATNA', pao: '88 폰노이만', vivid: '체스판 한쪽에 비상 탈출구(BATNA) 문이 열려 있는 플레이어가 웃으며 협상안을 민다.' },
    ],
    sm2: { repetition: 0, interval: 1, ef: 2.5, dueAt: 0 },
  },
];

export function createInitialState(baseVersion = 'v1.0') {
  return {
    schemaVersion: 3,
    baseVersion,
    knowledgeVersion: baseVersion,
    activeStage: 1,
    unlockedStages: [1],
    currentDay: 1,
    themePreference: 'system', // 'system' | 'dark' | 'light'
    chapterStatus: {},
    caseLogs: [],
    bayesLogs: [],
    fermiLogs: [],
    bioLogs: [],
    palaces: structuredClone(DEFAULT_PALACES),
    feynmanLogs: [],
    customPassages: [],
    gatekeeperLogs: [],
    biasNotes: [],
    backlog: [],
    userNotes: '',
    patchesApplied: [],
    patchOverlays: {
      models: [],
      cases: [],
      bayes: [],
      fermi: [],
      feynman: [],
      benchmark: [],
      bibleChapters: [],
    },
    patchSnapshots: [],
  };
}

function mergeArrayById(baseArr, overlayArr, keyField = 'id') {
  const map = new Map();
  for (const item of baseArr || []) {
    map.set(item[keyField], structuredClone(item));
  }
  for (const item of overlayArr || []) {
    map.set(item[keyField], structuredClone(item));
  }
  return Array.from(map.values());
}

export class PolymathStore {
  constructor(baseData) {
    this.baseData = structuredClone(baseData);
    this.baseVersion = this._detectBaseVersion(baseData);
    this.state = this._loadState();
    this.listeners = new Set();
    this._rebuildEffectiveData();
  }

  _detectBaseVersion(baseData) {
    const ch1 = (baseData.bible || [])[0];
    const m = ch1?.version?.match(/v\d+\.\d+/);
    return m ? m[0] : 'v1.0';
  }

  _loadState() {
    const fallback = createInitialState(this.baseVersion);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const merged = {
        ...fallback,
        ...parsed,
        baseVersion: this.baseVersion,
        patchOverlays: {
          ...fallback.patchOverlays,
          ...(parsed.patchOverlays || {}),
        },
      };
      if (!Array.isArray(merged.palaces) || merged.palaces.length === 0) {
        merged.palaces = structuredClone(DEFAULT_PALACES);
      }
      if (!Array.isArray(merged.unlockedStages) || merged.unlockedStages.length === 0) {
        merged.unlockedStages = [1];
      }
      // Keep base version if no patches applied
      if (!merged.patchesApplied?.length) {
        merged.knowledgeVersion = this.baseVersion;
      }
      return merged;
    } catch {
      return fallback;
    }
  }

  _save() {
    this.lastSaveError = null;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (err) {
      if (this.state.patchSnapshots?.length > 5) {
        this.state.patchSnapshots = this.state.patchSnapshots.slice(-5);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        } catch (err2) {
          this.lastSaveError = err2?.message || String(err2);
          console.warn('localStorage quota exceeded after snapshot trim:', err2);
        }
      } else {
        this.lastSaveError = err?.message || String(err);
        console.warn('localStorage save warning:', err);
      }
    }
    for (const fn of this.listeners) {
      try { fn(this.state, this.data); } catch (e) { console.error(e); }
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _rebuildEffectiveData() {
    const ov = this.state.patchOverlays;
    this.data = {
      models: mergeArrayById(this.baseData.models, ov.models, 'id'),
      cases: mergeArrayById(this.baseData.cases, ov.cases, 'id'),
      bayes: mergeArrayById(this.baseData.bayes, ov.bayes, 'id'),
      fermi: mergeArrayById(this.baseData.fermi, ov.fermi, 'id'),
      feynman: mergeArrayById(
        [...(this.baseData.feynman || []), ...(this.state.customPassages || [])],
        ov.feynman,
        'id'
      ),
      benchmark: mergeArrayById(this.baseData.benchmark, ov.benchmark, 'id'),
      bible: mergeArrayById(this.baseData.bible, ov.bibleChapters, 'chapter').sort(
        (a, b) => a.chapter - b.chapter
      ),
    };
  }

  // --- Mutations ---
  toggleChapterMastered(chapterNum) {
    const prev = this.state.chapterStatus[chapterNum] || { completed: false };
    this.state.chapterStatus[chapterNum] = {
      ...prev,
      completed: !prev.completed,
      updatedAt: Date.now(),
    };
    this._save();
  }

  logCaseAttempt(entry) {
    this.state.caseLogs.push({ ...entry, createdAt: Date.now() });
    if (entry.missedModels?.length || entry.blindSpotsMissed?.length) {
      this.addBacklogItem({
        title: `케이스 [${entry.id}] 맹점 보완: ${entry.title}`,
        detail: `누락 모델: ${(entry.missedModels || []).join(', ') || '없음'} / 놓친 맹점 ${entry.blindSpotsMissed?.length || 0}건`,
        source: '엔진 1 (복합 케이스)',
        chapters: [13, 15, 16],
        priority: entry.overlapPct < 60 ? 'high' : 'medium',
      });
    }
    this._save();
  }

  updateLastCaseBlindSpots(caseId, blindSpots) {
    for (let i = this.state.caseLogs.length - 1; i >= 0; i--) {
      if (this.state.caseLogs[i].id === caseId) {
        this.state.caseLogs[i].blindSpotsMissed = Array.isArray(blindSpots) ? [...blindSpots] : [];
        this._save();
        return true;
      }
    }
    return false;
  }

  logBayesAttempt(entry) {
    this.state.bayesLogs.push({ ...entry, createdAt: Date.now() });
    const badFlags = (entry.flags || []).filter((f) => !f.includes('양호'));
    for (const flag of badFlags) {
      this.state.biasNotes.push({
        id: `BN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source: `베이즈 [${entry.id}]`,
        tag: entry.biasTarget || '확률 편향',
        detail: `${flag} (Brier ${entry.userBrier.toFixed(3)} vs 이론 ${entry.exactBrier.toFixed(3)})`,
        createdAt: Date.now(),
      });
    }
    if (entry.userBrier > BAYES_CONFIG.BRIER_WARN || badFlags.length > 0) {
      this.addBacklogItem({
        title: `베이즈 [${entry.id}] 캘리브레이션 교정 (${entry.biasTarget})`,
        detail: `Brier ${entry.userBrier.toFixed(3)} | 진단: ${badFlags.join('; ') || '고오차'}`,
        source: '엔진 2 (베이즈 도장)',
        chapters: [17, 18, 20],
        priority: entry.userBrier > 0.35 ? 'high' : 'medium',
      });
    }
    this._save();
  }

  logFermiAttempt(entry) {
    this.state.fermiLogs.push({ ...entry, createdAt: Date.now() });
    if (entry.logError !== null && entry.logError > 0.5) {
      this.addBacklogItem({
        title: `페르미 [${entry.id}] 변수 분해 오차 (${entry.logError.toFixed(2)} 자릿수)`,
        detail: `${entry.question} — 추정과 기준치의 자릿수 괴리 교정 필요`,
        source: '엔진 3 (페르미 랩)',
        chapters: [13, 19],
        priority: entry.logError > 1.0 ? 'high' : 'medium',
      });
    }
    this._save();
  }

  logBioSession({ sleepHours, aerobicMins, errorRatePct, focusBreaks = 0, dateStr = '', note = '' }) {
    const sh = Math.max(0, Math.min(24, Number(sleepHours) || 0));
    const am = Math.max(0, Math.min(1500, Number(aerobicMins) || 0));
    const er = Math.max(0, Math.min(100, Number(errorRatePct) || 0));
    const fb = Math.max(0, Math.min(200, Math.round(Number(focusBreaks) || 0)));
    const todayStr = new Date().toLocaleDateString('sv-SE');
    const trimmedDate = String(dateStr || '').trim();
    let cleanDate = todayStr;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      const dt = new Date(`${trimmedDate}T00:00:00Z`);
      if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === trimmedDate) {
        cleanDate = trimmedDate > todayStr ? todayStr : trimmedDate;
      }
    }
    const entry = {
      sleepHours: sh,
      aerobicMins: am,
      errorRatePct: er,
      focusBreaks: fb,
      dateStr: cleanDate,
      note: String(note || ''),
      createdAt: Date.now(),
    };
    this.state.bioLogs.push(entry);
    if (sh < 6.5) {
      this.addBacklogItem({
        title: `[생물학적 바닥 경고] 수면 ${sh.toFixed(1)}h (<6.5h) 공고화 손실`,
        detail: '서파수면(SWS) 부족으로 신규 학습 공고화 저하. 신규 개념 대신 SM-2 오류 복습으로 전환 권고.',
        source: '엔진 5 (Bio-Floor)',
        chapters: [1, 2],
        priority: 'high',
      });
    }
    if (fb > 3) {
      this.addBacklogItem({
        title: `[주의 단절 경고] 90분 세션 집중 이탈 ${fb}회 (>3회) 초점 손실`,
        detail: '반복된 주의 단절로 아세틸콜린(ACh) 게이팅 유지 실패. 제4장 프로토콜에 따라 알림 격리·무음 차단 후 재수행 요망.',
        source: '엔진 5 (Bio-Floor)',
        chapters: [1, 4],
        priority: fb >= 6 ? 'high' : 'medium',
      });
    }
    this._save();
    return entry;
  }

  upsertPalace(palace) {
    const idx = this.state.palaces.findIndex((p) => p.id === palace.id);
    if (idx >= 0) this.state.palaces[idx] = structuredClone(palace);
    else this.state.palaces.push(structuredClone(palace));
    this._save();
  }

  updatePalaceSM2(palaceId, quality, locusScores = null) {
    const p = this.state.palaces.find((x) => x.id === palaceId);
    if (!p) return;
    p.sm2 = calculateSM2(p.sm2 || {}, quality);
    if (Array.isArray(locusScores)) {
      p.lastDrillScores = [...locusScores];
    }
    this._save();
    return p.sm2;
  }

  addCustomPassage(passage) {
    this.state.customPassages.push(structuredClone(passage));
    this._rebuildEffectiveData();
    this._save();
  }

  logFeynmanAttempt(entry) {
    const prev = [...this.state.feynmanLogs].reverse().find((x) => x.passageId === entry.passageId);
    const sm2 = calculateSM2(prev?.sm2 || {}, entry.sm2Quality);
    const record = { ...entry, sm2, createdAt: Date.now() };
    this.state.feynmanLogs.push(record);
    if (entry.totalScore < 75 || (entry.jargonViolations?.length || 0) > 0) {
      this.addBacklogItem({
        title: `파인만 [${entry.passageId}] 설명 해체 미흡 (${entry.totalScore}점)`,
        detail: `전문용어 위반 ${entry.jargonViolations?.length || 0}회, 7단계 자기검증 보완 필요`,
        source: '엔진 4 (파인만 스튜디오)',
        chapters: [5, 6, 12],
        priority: 'medium',
      });
    }
    this._save();
    return record;
  }

  logGatekeeperAttempt(result) {
    this.state.gatekeeperLogs.push({ ...result, createdAt: Date.now() });
    const isFull = result.mode === 'full';
    const isStrict = result.strictGateMode !== false;
    const weak = Array.isArray(result.weakChapters) ? result.weakChapters : [];
    if (isStrict) {
      if (result.promoted) {
        const nextStage = Math.min(4, result.stage + 1);
        if (!this.state.unlockedStages.includes(nextStage)) {
          this.state.unlockedStages.push(nextStage);
          this.state.unlockedStages.sort((a, b) => a - b);
        }
        this.state.activeStage = Math.max(this.state.activeStage, nextStage);
        this.state.currentDay = Math.max(this.state.currentDay, (this.state.activeStage - 1) * 90 + 1);
      } else if (isFull && result.examPassed && !result.promoted) {
        this.addBacklogItem({
          title: `[실전 요건 미달] Stage ${result.stage} 지필 통과 · 실전 누적 부족으로 승급 보류`,
          detail: `지필 정답률 ${result.scorePct.toFixed(1)}% 충족. Stage ${result.stage} 실전 누적 요건(고유 ID 3건+ · 엄격 모드 ON)을 채운 뒤 정규 승급하라.`,
          source: '엔진 6 (게이트키퍼)',
          chapters: weak,
          priority: 'medium',
        });
      } else if (isFull && !result.examPassed && weak.length > 0) {
        this.addBacklogItem({
          title: `[강제 회귀] Stage ${result.stage} 관문 불합격 — 제${weak.join(', ')}장 재훈련`,
          detail: `정답률 ${result.scorePct.toFixed(1)}%, 과신 갭 ${result.overconfidencePp.toFixed(1)}pp, Brier ${result.brier.toFixed(3)}. 합격 기준 미달로 승급 차단됨.`,
          source: '엔진 6 (게이트키퍼)',
          chapters: weak,
          priority: 'high',
        });
        for (const ch of weak) {
          if (this.state.chapterStatus[ch]) {
            this.state.chapterStatus[ch].completed = false;
          }
        }
      }
    }
    this._save();
  }

  addBiasNote(note) {
    this.state.biasNotes.push({
      id: `BN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...note,
      createdAt: Date.now(),
    });
    this._save();
  }

  addBacklogItem(item) {
    // Deduplicate open item with same title
    const existing = this.state.backlog.find(
      (b) => b.title === item.title && b.status !== 'done'
    );
    if (existing) {
      existing.detail = item.detail;
      existing.priority = item.priority || existing.priority;
      existing.updatedAt = Date.now();
      this._save();
      return;
    }
    this.state.backlog.unshift({
      id: `GAP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: item.title,
      detail: item.detail || '',
      source: item.source || '수동 등록',
      chapters: Array.isArray(item.chapters) ? item.chapters : [],
      priority: item.priority || 'medium',
      status: 'open',
      createdAt: Date.now(),
    });
    this._save();
  }

  setBacklogStatus(id, status) {
    const b = this.state.backlog.find((x) => x.id === id);
    if (b) {
      b.status = status;
      b.updatedAt = Date.now();
      this._save();
    }
  }

  setUserNotes(text) {
    this.state.userNotes = String(text || '');
    this._save();
  }

  setCurrentDay(day) {
    this.state.currentDay = Math.max(1, Math.min(365, Math.round(Number(day) || 1)));
    this._save();
  }

  setThemePreference(pref) {
    this.state.themePreference = pref;
    this._save();
  }

  // --- Patch Application & Rollback ---
  applyValidatedPatch(patchObj) {
    // Take pre-patch snapshot for 1-click rollback
    const snapshot = {
      snapshotId: `SNAP-${Date.now()}`,
      previousVersion: this.state.knowledgeVersion,
      patchId: patchObj.patchMeta.id,
      patchOverlays: structuredClone(this.state.patchOverlays),
      patchesApplied: structuredClone(this.state.patchesApplied),
      savedAt: Date.now(),
    };
    this.state.patchSnapshots.push(snapshot);

    const ov = this.state.patchOverlays;
    const counts = {};
    const mergeOverlay = (key, incoming, idField = 'id') => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      ov[key] = mergeArrayById(ov[key], incoming, idField);
      counts[key] = incoming.length;
    };

    mergeOverlay('models', patchObj.models, 'id');
    mergeOverlay('cases', patchObj.cases, 'id');
    mergeOverlay('bayes', patchObj.bayes, 'id');
    mergeOverlay('fermi', patchObj.fermi, 'id');
    mergeOverlay('feynman', patchObj.feynman, 'id');
    mergeOverlay('benchmark', patchObj.benchmark, 'id');
    mergeOverlay('bibleChapters', patchObj.bibleChapters, 'chapter');

    this.state.knowledgeVersion = patchObj.patchMeta.targetVersion;
    this.state.patchesApplied.push({
      patchId: patchObj.patchMeta.id,
      version: patchObj.patchMeta.targetVersion,
      summary: patchObj.patchMeta.summary,
      author: patchObj.patchMeta.author || 'User Patch',
      appliedAt: Date.now(),
      counts,
    });

    this._rebuildEffectiveData();
    this._save();
    return { version: this.state.knowledgeVersion, counts };
  }

  rollbackLastPatch() {
    if (!this.state.patchSnapshots.length) {
      return { ok: false, error: '롤백할 패치 이력이 없다.' };
    }
    const snap = this.state.patchSnapshots.pop();
    this.state.knowledgeVersion = snap.previousVersion;
    this.state.patchOverlays = structuredClone(snap.patchOverlays);
    this.state.patchesApplied = structuredClone(snap.patchesApplied);
    this._rebuildEffectiveData();
    this._save();
    return { ok: true, restoredVersion: snap.previousVersion, rolledBackPatch: snap.patchId };
  }

  // --- Backup & Restore ---
  exportFullBackup() {
    return JSON.stringify(this.state, null, 2);
  }

  importFullBackup(jsonString) {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      return { ok: false, error: `JSON 문법 오류: ${e.message}` };
    }
    const danger = findDangerousKey(parsed);
    if (danger) {
      return { ok: false, error: `보안 차단: 프로토타입 오염 키 감지 (${danger})` };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.schemaVersion !== 'number') {
      return { ok: false, error: '올바른 PROJECT POLYMATH 백업 파일이 아니다(schemaVersion 누락).' };
    }
    const arrayFields = [
      'palaces', 'caseLogs', 'bayesLogs', 'fermiLogs', 'bioLogs', 'feynmanLogs',
      'gatekeeperLogs', 'backlog', 'unlockedStages', 'biasNotes', 'patchesApplied', 'patchSnapshots', 'customPassages',
    ];
    for (const f of arrayFields) {
      if (parsed[f] !== undefined && !Array.isArray(parsed[f])) {
        return { ok: false, error: `백업 파일 형식 오류: ${f} 필드는 배열이어야 한다.` };
      }
    }
    if (parsed.chapterStatus !== undefined && (!parsed.chapterStatus || typeof parsed.chapterStatus !== 'object' || Array.isArray(parsed.chapterStatus))) {
      return { ok: false, error: '백업 파일 형식 오류: chapterStatus 필드는 객체여야 한다.' };
    }
    if (parsed.patchOverlays !== undefined) {
      if (!parsed.patchOverlays || typeof parsed.patchOverlays !== 'object' || Array.isArray(parsed.patchOverlays)) {
        return { ok: false, error: '백업 파일 형식 오류: patchOverlays 필드는 객체여야 한다.' };
      }
      for (const ok of ['models', 'cases', 'bayes', 'fermi', 'feynman', 'benchmark', 'bibleChapters']) {
        if (parsed.patchOverlays[ok] !== undefined) {
          if (!Array.isArray(parsed.patchOverlays[ok])) {
            return { ok: false, error: `백업 파일 형식 오류: patchOverlays.${ok} 필드는 배열이어야 한다.` };
          }
          for (let i = 0; i < parsed.patchOverlays[ok].length; i++) {
            const item = parsed.patchOverlays[ok][i];
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
              return { ok: false, error: `백업 파일 형식 오류: patchOverlays.${ok}[${i}] 항목이 객체가 아니다.` };
            }
            if (ok === 'bibleChapters') {
              if (!Number.isInteger(item.chapter) || item.chapter < 1 || item.chapter > 28) {
                return { ok: false, error: `백업 파일 형식 오류: patchOverlays.bibleChapters[${i}].chapter가 유효하지 않다.` };
              }
            } else if (typeof item.id !== 'string' || !item.id.trim()) {
              return { ok: false, error: `백업 파일 형식 오류: patchOverlays.${ok}[${i}].id가 누락되었다.` };
            }
          }
        }
      }
    }
    const allowedOverlayKeys = ['models', 'cases', 'bayes', 'fermi', 'feynman', 'benchmark', 'bibleChapters'];
    if (parsed.patchOverlays !== undefined) {
      const unknownOverlayKeys = Object.keys(parsed.patchOverlays).filter((k) => !allowedOverlayKeys.includes(k));
      if (unknownOverlayKeys.length > 0) {
        return { ok: false, error: `백업 파일 형식 오류: 허용되지 않는 patchOverlays 섹션(${unknownOverlayKeys.join(', ')})` };
      }
      const hasOverlayItems = allowedOverlayKeys.some(
        (k) => Array.isArray(parsed.patchOverlays[k]) && parsed.patchOverlays[k].length > 0
      );
      if (hasOverlayItems) {
        const overlayPayload = {
          patchMeta: {
            id: 'backup-overlay-verify',
            targetVersion: String(parsed.knowledgeVersion || this.baseVersion || 'v1.0'),
            summary: '백업 복원 패치 오버레이 무결성 검증',
          },
        };
        for (const k of allowedOverlayKeys) {
          if (Array.isArray(parsed.patchOverlays[k]) && parsed.patchOverlays[k].length > 0) {
            overlayPayload[k] = parsed.patchOverlays[k];
          }
        }
        const ovCheck = validatePatchPayload(overlayPayload, this.baseData);
        if (!ovCheck.ok) {
          return { ok: false, error: `백업 패치 오버레이 무결성 오류: ${ovCheck.errors.join(' / ')}` };
        }
      }
    }
    const base = createInitialState(this.baseVersion);
    this.state = {
      ...base,
      ...parsed,
      baseVersion: this.baseVersion,
      patchOverlays: {
        ...base.patchOverlays,
        ...(parsed.patchOverlays || {}),
      },
    };
    if (!Array.isArray(this.state.palaces) || this.state.palaces.length === 0) {
      this.state.palaces = base.palaces;
    }
    const cleanStages = [...new Set((this.state.unlockedStages || []).map(Number).filter((s) => Number.isInteger(s) && s >= 1 && s <= 4))];
    if (!cleanStages.includes(1)) cleanStages.unshift(1);
    cleanStages.sort((a, b) => a - b);
    this.state.unlockedStages = cleanStages;
    this._rebuildEffectiveData();
    this._save();
    return { ok: true };
  }

  resetAllProgress() {
    this.state = createInitialState(this.baseVersion);
    this._rebuildEffectiveData();
    this._save();
  }
}
