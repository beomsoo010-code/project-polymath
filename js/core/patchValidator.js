/**
 * Strict validator & Markdown parser for Engine 6 Live Knowledge Patcher.
 * Supports:
 *   1) JSON Patch packages (models, cases, bayes, fermi, feynman, benchmark, bibleChapters)
 *   2) Markdown single/multi-chapter files parsed into bibleChapters patches
 */
import { evaluateFermiNodes } from './math.js';

const FORBIDDEN_RE = /(TODO|FIXME|TBD|XXX|lorem\s+ipsum|예시\s*텍스트|추가\s*예정|작성\s*예정)/i;
const VALID_DOMAINS = new Set(['EPI', 'MAT', 'PHY', 'BIO', 'ECO', 'PSY', 'GAM', 'SYS']);
const VALID_CASE_CATS = new Set(['경영위기', '정책딜레마', '투자판단', '법·협상분쟁', '과학·기술 이상현상']);
const VALID_BENCH_TYPES = new Set(['bayes', 'fermi', 'model', 'bias', 'reading', 'logic']);

function hasForbidden(obj) {
  return FORBIDDEN_RE.test(JSON.stringify(obj));
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export function findDangerousKey(node, path = 'root') {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const hit = findDangerousKey(node[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  for (const k of Object.keys(node)) {
    if (DANGEROUS_KEYS.has(k)) return `${path}.${k}`;
    const hit = findDangerousKey(node[k], `${path}.${k}`);
    if (hit) return hit;
  }
  return null;
}

export function parseMarkdownPatch(mdText, filename = 'chapter-patch.md') {
  const txt = String(mdText || '').trim();
  if (txt.length < 400) {
    return { ok: false, errors: [`Markdown 분량이 너무 짧다(${txt.length}자 < 400자).`] };
  }
  const chMatches = [...txt.matchAll(/^##\s+제(\d+)장\.\s+(.+)$/gm)];
  if (chMatches.length === 0) {
    return {
      ok: false,
      errors: ['Markdown 내 `## 제N장. 장 제목` 헤더를 찾지 못했다. 바이블 표준 형식을 확인하라.'],
    };
  }
  const chapters = [];
  for (let i = 0; i < chMatches.length; i++) {
    const m = chMatches[i];
    const start = m.index;
    const end = i + 1 < chMatches.length ? chMatches[i + 1].index : txt.length;
    const block = txt.slice(start, end).trim();
    const chNum = Number(m[1]);
    const title = m[2].trim();
    const metaMatch = block.match(/^>\s*\*\*핵심 질문:\*\*\s*(.+?)\s*·\s*\*\*커리큘럼:\*\*\s*(.+?)\s*·\s*\*\*연결 엔진:\*\*\s*(.+)$/m);
    const verMatch = block.match(/-\s*\*\*버전:\*\*\s*(.+)$/m);
    chapters.push({
      chapter: chNum,
      title,
      coreQuestion: metaMatch ? metaMatch[1].trim() : '패치로 업데이트된 핵심 질문',
      stage: metaMatch ? metaMatch[2].trim() : 'Stage 1–4',
      engine: metaMatch ? metaMatch[3].trim() : '통합 엔진',
      version: verMatch ? verMatch[1].trim() : 'v1.1 (Markdown Patch)',
      markdown: block,
    });
  }

  return {
    ok: true,
    patch: {
      patchMeta: {
        id: `md-patch-${Date.now()}`,
        targetVersion: chapters[0].version.match(/v\d+\.\d+/)?.[0] || 'v1.1',
        summary: `Markdown 장 패치 (${filename}: 제${chapters.map((c) => c.chapter).join(', ')}장)`,
        author: 'Markdown Upload',
      },
      bibleChapters: chapters,
    },
  };
}

export function validatePatchPayload(patchObj, currentData) {
  const errors = [];
  const warnings = [];

  if (!patchObj || typeof patchObj !== 'object' || Array.isArray(patchObj)) {
    return { ok: false, errors: ['최상위 JSON은 객체({})여야 한다.'], warnings, diff: null };
  }

  const dangerousKey = findDangerousKey(patchObj);
  if (dangerousKey) {
    return { ok: false, errors: [`보안 차단: 허용되지 않는 프로토타입 오염 키 감지 (${dangerousKey})`], warnings, diff: null };
  }

  // Validate patchMeta
  const meta = patchObj.patchMeta;
  if (!meta || typeof meta !== 'object') {
    errors.push('patchMeta 객체가 필수다.');
  } else {
    if (!meta.id || typeof meta.id !== 'string') errors.push('patchMeta.id(문자열)가 필요하다.');
    if (!meta.targetVersion || typeof meta.targetVersion !== 'string') {
      errors.push('patchMeta.targetVersion(예: "v1.1")이 필요하다.');
    }
    if (!meta.summary || typeof meta.summary !== 'string' || meta.summary.trim().length < 4) {
      errors.push('patchMeta.summary(4자 이상 변경 요약)가 필요하다.');
    }
  }

  if (hasForbidden(patchObj)) {
    errors.push('패치 내부에 금지 플레이스홀더(TODO/TBD/XXX/lorem/예시 텍스트/추가 예정)가 포함되어 있다.');
  }

  const sections = ['models', 'cases', 'bayes', 'fermi', 'feynman', 'benchmark', 'bibleChapters'];
  let totalItems = 0;
  for (const s of sections) {
    if (patchObj[s] !== undefined) {
      if (!Array.isArray(patchObj[s])) errors.push(`${s} 필드는 배열([])이어야 한다.`);
      else totalItems += patchObj[s].length;
    }
  }
  if (totalItems === 0) {
    errors.push('models, cases, bayes, fermi, feynman, benchmark, bibleChapters 중 최소 1개 이상 항목이 있어야 한다.');
  }

  // Known model IDs = existing + incoming models in this patch
  const knownModelIds = new Set((currentData.models || []).map((m) => m.id));
  if (Array.isArray(patchObj.models)) {
    for (const m of patchObj.models) {
      if (m && typeof m.id === 'string') knownModelIds.add(m.id);
    }
  }

  const diff = {};
  const recordDiff = (key, incoming, existingArr, idField = 'id') => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const existingSet = new Set((existingArr || []).map((x) => x[idField]));
    let added = 0;
    let updated = 0;
    const seenInPatch = new Set();
    incoming.forEach((item, idx) => {
      const k = item?.[idField];
      if (seenInPatch.has(k)) {
        errors.push(`${key}[${idx}].${idField}: 패치 내 중복 ID "${k}"`);
      }
      seenInPatch.add(k);
      if (existingSet.has(k)) updated++;
      else added++;
    });
    diff[key] = { added, updated, total: incoming.length };
  };

  // Validate models
  if (Array.isArray(patchObj.models)) {
    patchObj.models.forEach((m, i) => {
      const p = `models[${i}]`;
      if (!m || typeof m !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      for (const f of ['id', 'name', 'en', 'domain']) {
        if (!m[f] || typeof m[f] !== 'string' || m[f].trim().length < 2) {
          errors.push(`${p}.${f}: 필수 문자열 누락`);
        }
      }
      for (const f of ['principle', 'when', 'misuse', 'example', 'question']) {
        if (!m[f] || typeof m[f] !== 'string' || m[f].trim().length < 15) {
          errors.push(`${p}.${f}: 최소 15자 이상 실전 설명 필요`);
        }
      }
      if (!/\[(?:A|B|C|P)\]/.test(`${m.principle || ''} ${m.example || ''}`)) {
        errors.push(`${p}: 근거등급 태그([A]/[B]/[C]/[P]) 및 학술 출처(예: (Author, Year) [B]) 필수`);
      }
      if (!VALID_DOMAINS.has(m.domain)) errors.push(`${p}.domain: 허용되지 않은 도메인 "${m.domain}"`);
      if (!Array.isArray(m.links) || m.links.length < 4) {
        errors.push(`${p}.links: 최소 4개 이상의 연관 모델 ID 배열이 필요함`);
      } else {
        m.links.forEach((lid, li) => {
          if (lid === m.id) errors.push(`${p}.links[${li}]: 자기 참조 금지`);
          if (!knownModelIds.has(lid)) errors.push(`${p}.links[${li}]: 존재하지 않는 모델 ID "${lid}"`);
        });
      }
    });
    recordDiff('models', patchObj.models, currentData.models, 'id');
  }

  // Validate cases
  if (Array.isArray(patchObj.cases)) {
    patchObj.cases.forEach((c, i) => {
      const p = `cases[${i}]`;
      if (!c || typeof c !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      for (const f of ['id', 'title', 'category', 'situation', 'question', 'analysis', 'commonTrap']) {
        if (!c[f] || typeof c[f] !== 'string') errors.push(`${p}.${f}: 필수 문자열 누락`);
      }
      if (c.category && !VALID_CASE_CATS.has(c.category)) {
        warnings.push(`${p}.category: 표준 5대 카테고리 외 값 "${c.category}"`);
      }
      if (!Array.isArray(c.keyModels) || c.keyModels.length < 2) {
        errors.push(`${p}.keyModels: 최소 2개 모델 ID 필요`);
      } else {
        c.keyModels.forEach((mid, mi) => {
          if (!knownModelIds.has(mid)) errors.push(`${p}.keyModels[${mi}]: 알 수 없는 모델 ID "${mid}"`);
        });
      }
      if (!c.effects || !Array.isArray(c.effects.first) || !Array.isArray(c.effects.second) || !Array.isArray(c.effects.third)) {
        errors.push(`${p}.effects: first, second, third 배열 필수`);
      }
      if (!Array.isArray(c.blindSpots) || c.blindSpots.length < 2) {
        errors.push(`${p}.blindSpots: 최소 2개 이상 필요`);
      }
    });
    recordDiff('cases', patchObj.cases, currentData.cases, 'id');
  }

  // Validate bayes
  if (Array.isArray(patchObj.bayes)) {
    patchObj.bayes.forEach((b, i) => {
      const p = `bayes[${i}]`;
      if (!b || typeof b !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      for (const f of ['id', 'title', 'domain', 'context', 'hypothesis', 'priorNote', 'resolution', 'biasTarget']) {
        if (!b[f] || typeof b[f] !== 'string') errors.push(`${p}.${f}: 필수 문자열 누락`);
      }
      if (typeof b.prior !== 'number' || b.prior < 0.01 || b.prior > 0.99) {
        errors.push(`${p}.prior: 0.01~0.99 사이 숫자여야 함`);
      }
      if (typeof b.outcome !== 'boolean') errors.push(`${p}.outcome: true/false 불리언이어야 함`);
      if (!Array.isArray(b.clues) || b.clues.length < 2) {
        errors.push(`${p}.clues: 최소 2개 이상 단서 필요`);
      } else {
        b.clues.forEach((cl, ci) => {
          if (!cl?.text || typeof cl.pEH !== 'number' || typeof cl.pEnH !== 'number') {
            errors.push(`${p}.clues[${ci}]: text, pEH, pEnH 필수`);
          } else if (cl.pEH < 0.01 || cl.pEH > 0.99 || cl.pEnH < 0.01 || cl.pEnH > 0.99) {
            errors.push(`${p}.clues[${ci}]: 확률은 0.01~0.99 범위여야 함`);
          }
        });
      }
    });
    recordDiff('bayes', patchObj.bayes, currentData.bayes, 'id');
  }

  // Validate fermi
  if (Array.isArray(patchObj.fermi)) {
    patchObj.fermi.forEach((f, i) => {
      const p = `fermi[${i}]`;
      if (!f || typeof f !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      for (const k of ['id', 'question', 'unit', 'answerNote', 'category']) {
        if (!f[k] || typeof f[k] !== 'string') errors.push(`${p}.${k}: 필수 문자열 누락`);
      }
      if (typeof f.answer !== 'number' || f.answer <= 0) errors.push(`${p}.answer: 양수여야 함`);
      if (!Array.isArray(f.decomposition) || f.decomposition.length < 2) {
        errors.push(`${p}.decomposition: 최소 2개 변수 필요`);
      } else {
        const res = evaluateFermiNodes(f.decomposition, f.answer);
        if (!res.valid) errors.push(`${p}.decomposition: ${res.error}`);
        else if (res.logError !== null && res.logError > 1.0) {
          warnings.push(`${p}.decomposition: 기준치 대비 자릿수 오차 ${res.logError.toFixed(2)}`);
        }
      }
    });
    recordDiff('fermi', patchObj.fermi, currentData.fermi, 'id');
  }

  // Validate feynman
  if (Array.isArray(patchObj.feynman)) {
    patchObj.feynman.forEach((fy, i) => {
      const p = `feynman[${i}]`;
      if (!fy || typeof fy !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      for (const k of ['id', 'title', 'field', 'text', 'coreStructure', 'kidExplanation']) {
        if (!fy[k] || typeof fy[k] !== 'string') errors.push(`${p}.${k}: 필수 문자열 누락`);
      }
      if (!Array.isArray(fy.jargon) || fy.jargon.length < 2) errors.push(`${p}.jargon: 2개 이상 필요`);
      if (!Array.isArray(fy.redTeam) || fy.redTeam.length !== 3) {
        errors.push(`${p}.redTeam: 정확히 3개 반론-방어 쌍 필요`);
      } else {
        fy.redTeam.forEach((rt, ridx) => {
          if (!rt || typeof rt !== 'object' || typeof rt.attack !== 'string' || rt.attack.trim().length < 5 || typeof rt.defense !== 'string' || rt.defense.trim().length < 5) {
            errors.push(`${p}.redTeam[${ridx}]: attack·defense 각 5자 이상 문자열 필요`);
          }
        });
      }
      if (!Array.isArray(fy.checkQuestions) || fy.checkQuestions.length < 1) {
        errors.push(`${p}.checkQuestions: 최소 1개 이상 필요`);
      }
    });
    recordDiff('feynman', patchObj.feynman, currentData.feynman, 'id');
  }

  // Validate benchmark
  if (Array.isArray(patchObj.benchmark)) {
    patchObj.benchmark.forEach((q, i) => {
      const p = `benchmark[${i}]`;
      if (!q || typeof q !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      if (!q.id || !q.prompt || !q.explanation) errors.push(`${p}: id, prompt, explanation 필수`);
      if (![1, 2, 3, 4].includes(q.stage)) errors.push(`${p}.stage: 1..4 정수여야 함`);
      if (!VALID_BENCH_TYPES.has(q.type)) errors.push(`${p}.type: 유효하지 않은 타입 "${q.type}"`);
      if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`${p}.options: 정확히 4개 보기 필요`);
      if (![0, 1, 2, 3].includes(q.answer)) errors.push(`${p}.answer: 0..3 정수여야 함`);
      if (!Array.isArray(q.chapters) || q.chapters.length === 0 || q.chapters.some((c) => !Number.isInteger(c) || c < 1 || c > 28)) {
        errors.push(`${p}.chapters: 1..28 정수 장 번호 1개 이상 배열 필요`);
      }
    });
    recordDiff('benchmark', patchObj.benchmark, currentData.benchmark, 'id');
  }

  // Validate bibleChapters
  if (Array.isArray(patchObj.bibleChapters)) {
    patchObj.bibleChapters.forEach((ch, i) => {
      const p = `bibleChapters[${i}]`;
      if (!ch || typeof ch !== 'object') { errors.push(`${p}: 객체여야 함`); return; }
      if (!Number.isInteger(ch.chapter) || ch.chapter < 1 || ch.chapter > 28) {
        errors.push(`${p}.chapter: 1..28 정수여야 함`);
      }
      if (!ch.title || typeof ch.title !== 'string') errors.push(`${p}.title: 필수`);
      if (!ch.markdown || typeof ch.markdown !== 'string' || ch.markdown.length < 300) {
        errors.push(`${p}.markdown: 최소 300자 이상 본문 필요`);
      }
    });
    recordDiff('bibleChapters', patchObj.bibleChapters, currentData.bible, 'chapter');
  }

  return { ok: errors.length === 0, errors, warnings, diff };
}
