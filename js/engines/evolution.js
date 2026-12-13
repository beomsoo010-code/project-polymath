import { escapeHtml, clearAndSetHtml } from '../core/sanitize.js';
import { validatePatchPayload, parseMarkdownPatch } from '../core/patchValidator.js';

const SAMPLE_PATCH = {
  patchMeta: {
    id: 'patch-sample-v3_5',
    targetVersion: 'v3.5',
    summary: '시스템 공진·사후판단 보강 모델 1종, 복합 케이스 1선 추가',
    author: 'Polymath Knowledge Engineer',
  },
  models: [
    {
      id: 'M101',
      name: '에이전트 기반 임계전이',
      en: 'Agent-Based Critical Transition',
      domain: 'SYS',
      principle: '개별 행위자의 국소 상호작용 규칙이 임계 밀도를 넘으면 거시적 시스템 상태가 불연속적으로 급변하는 상전이 현상이다(Schelling, 1978) [P], (Scheffer et al., 2009) [B].',
      when: '평균 지표는 평온하지만 개별 참여자 사이의 모방·연결 밀도가 임계치에 근접한 쏠림 직전 국면.',
      misuse: '모든 점진적 완만한 추세를 임계전이라 부르며 사후 정당화하는 오류.',
      example: '예금 인출 속도가 유동성 임계치를 넘자 건전해 보이던 은행망 전체가 연쇄 뱅크런으로 붕괴한다 [P].',
      question: '평균값 뒤에 임계 밀도에 근접한 국소 연쇄 조건이 숨어 있는가?',
      links: ['M094', 'M030', 'M090', 'M093'],
    },
  ],
  cases: [
    {
      id: 'C41',
      title: '생성형 AI 고객지원 전면 대체 후 이탈률 역전 위기',
      blindTitle: '고객지원 자동화 전면 도입 이후 6개월 차 고가치 이탈 급증 사건',
      category: '경영위기',
      difficulty: 4,
      situation: '연간 CS 비용 120억 원을 줄이기 위해 숙련 상담원 70%를 AI 봇으로 교체했다. 초기 60일간 응대 시간 65% 단축, 건당 처리율 92%를 달성해 경영진이 자축했다. 그러나 6개월 뒤 핵심 고가치 유료 고객군(매출의 48%) 재계약률이 84%에서 61%로 급락했다. 봇은 정형 문의는 빠르게 닫았지만 복합 예외·감정적 분쟁 고객을 무한 루프에 가두었다.',
      blindSituation: '연매출 2,000억 원 규모 구독형 B2B 플랫폼 A사는 연간 운영비 120억 원 절감을 목표로 고객상담 인력 70%를 자동 응답 시스템으로 대체했다. 도입 첫 2개월간 평균 처리시간은 65% 줄고 1차 종결률은 92%를 기록했으나, 반년 뒤 매출의 48%를 차지하는 최상위 계약군의 갱신율이 84%에서 61%로 급락했다.',
      question: '비용 절감 목표와 고가치 고객 이탈 방어를 동시에 해결할 재설계 방안은 무엇인가?',
      blindQuestion: 'A사 경영진은 연간 운영비 120억 원 절감 목표와 최상위 계약군 갱신율 방어를 동시에 달성하기 위해 상담 자동화 구조를 어떻게 재설계해야 하는가?',
      keyModels: ['M065', 'M091', 'M058', 'M099'],
      effects: {
        first: ['단기 응대 건당 처리 비용 급감', '평균 응대 시간 지표 개선'],
        second: ['복합 불만 고객의 은밀한 이탈 증가(불만 티켓 감소로 지표는 오히려 개선처럼 보임)', '숙련 상담 조직 해체로 예외 처리 역량 소실'],
        third: ['고가치 고객 역선택 이탈로 LTV 훼손', '재채용 및 신뢰 회복 비용이 초기 절감액을 초과'],
      },
      analysis: '굿하트의 법칙(M065)에 따라 평균 응대 시간과 봇 해결률을 목표로 삼자 어려운 문제를 조기 종료해 이탈을 가속했다. 시간 지연(M091) 탓에 해지 주기(6개월)가 되어서야 피해가 드러났다. 파레토 법칙(M099)에 기반해 상위 20% 고가치·고복잡도 문의는 인간 시니어 에스컬레이션 직통으로 분리하고, AI는 1차 분류와 정보 수집 보조로 재배치해야 한다.',
      blindSpots: ['티켓 재접수 감소를 해결로 오인한 측정 편향', '해지 주기라는 시간 지연을 무시한 조기 성공 선언', '단순 문의와 고가치 예외 문의의 혼합 평균 함정'],
      commonTrap: 'AI 프롬프트를 조금 더 다듬으면 복합 예외 고객도 곧 해결될 것이라 믿고 인간 에스컬레이션 복원을 미루는 것.',
      evReference: '의사결정 시점 정량 비교: 전면 자동화 인건비 절감(+120억/년) vs 상위 계약군 23%p 이탈 손실(연 매출 960억 × 0.23 = -220.8억/년, 순기대손실 -100.8억/년). 하이브리드 티어링(상위 20% 시니어 직통, 30% 인력 유지) 선택 시 순기대효익 +68억/년.',
    },
  ],
};

export function generateDynamicVariantQuestions(stage, attempt) {
  const k = Math.max(1, attempt);
  const ansSlot = (offset) => (stage + k + offset) % 4;
  const placeOptions = (correctText, wrongs, slot) => {
    const opts = [];
    let wi = 0;
    for (let i = 0; i < 4; i++) {
      opts.push(i === slot ? correctText : wrongs[wi++]);
    }
    return opts;
  };

  if (stage === 1) {
    const trials = [40, 60, 80, 100][k % 4];
    const errLow = Math.round(trials * 0.12);
    const errHigh = Math.round(trials * 0.20);
    const sleepH = [5.5, 6.0, 5.0, 6.2][(stage + k) % 4];
    const netInc = [120, 180, 240, 150][k % 4];
    const ocf = [20, 30, 40, 25][(k * 3 + 1) % 4];
    const assets = [500, 600, 800, 1000][k % 4];
    const accRatio = ((netInc - ocf) / assets) * 100;
    const baseRate = [1, 2, 4, 5][k % 4];
    const fpRate = [5, 10, 8, 12][(k * 3) % 4];
    const fp = fpRate / 100;
    const base = baseRate / 100;
    const exactPct1 = (100 * (base * 0.9)) / (base * 0.9 + (1 - base) * fp);
    const mythCases = [
      { claim: '특정 기억 게임 훈련만으로 일반 지능(g)이 상승한다', premise: '과제 점수가 곧 g-factor 상승이다', n: 32, metric: 'N-Back 과제 점수' },
      { claim: '시각·청각 학습 스타일(VAK) 맞춤 강의가 성적을 올린다', premise: '선호 양식과 교차 상호작용이 성립한다', n: 44, metric: '자기보고 만족도' },
      { claim: '고속 안구 스캔 훈련으로 독해 속도를 5배 높일 수 있다', premise: '고정 시간 단축이 의미 추론 이해도와 비례한다', n: 38, metric: '분당 단어 통과 수' },
      { claim: '우뇌형 감성 자극 훈련으로 수리 추론 능력이 배가된다', premise: '국소 반구 활성화가 작업기억을 대체한다', n: 50, metric: '연상 자가평정 점수' },
    ];
    const mc = mythCases[k % 4];
    return [
      {
        id: `DYN-1-${k}-1`,
        stage: 1,
        type: 'reading',
        prompt: `[동적 변형 #1] 총 ${trials}회 난이도 적응형 인출 세션을 실행할 때 신경가소성 최적 오류율 창(12~20%)에 정확히 부합하는 오답 개수 범위와, 전일 수면이 ${sleepH}시간일 때의 올바른 대처는?`,
        options: placeOptions(
          `오답 ${errLow}~${errHigh}회 구간 유지 · 수면 <6.5h 결손이므로 신규 학습을 줄이고 SM-2 복습 전환`,
          [
            `오답 0~2회(완벽 정답) 추구 · 수면 부족은 카페인으로 상쇄하고 신규 고난도 추론 강행`,
            `오답 ${Math.round(trials * 0.45)}회 이상 투입 · 수면 시간과 해마 공고화는 무관함`,
            `오답 ${errLow}~${errHigh}회 유지 · ${sleepH}시간 수면은 충분하므로 4시간 연속 고강도 학습`,
          ],
          ansSlot(0)
        ),
        answer: ansSlot(0),
        chapters: [1, 2],
        explanation: `성인 신경가소성 오류 창 12~20%는 ${trials}회 중 ${errLow}~${errHigh}회이며, 수면 ${sleepH}h(<6.5h)에서는 서파수면 공고화가 훼손되므로 SM-2 복습 우선이 원칙이다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-1-${k}-2`,
        stage: 1,
        type: 'logic',
        prompt: `[동적 변형 #2] 재무·실적 보고서 검토에서 당기순이익 ${netInc}억 원, 영업활동현금흐름 ${ocf}억 원, 평균 총자산 ${assets}억 원일 때 발생액 비율(Accruals Ratio)과 분모·현금 교차 판정은?`,
        options: placeOptions(
          `발생액 비율 ${accRatio.toFixed(1)}%로 이익의 현금 뒷받침이 취약한 이익 지속성 위험 신호`,
          [
            `발생액 비율 ${(accRatio * 0.25).toFixed(1)}%로 모든 순이익이 현금으로 회수된 건전 상태`,
            `당기순이익이 양수(${netInc}억)이므로 영업현금흐름과 무관하게 고성장 확정`,
            `발생액 비율은 총매출로 나누어야 하므로 현금흐름 괴리는 분석 불필요`,
          ],
          ansSlot(1)
        ),
        answer: ansSlot(1),
        chapters: [7, 8],
        explanation: `발생액 비율 = (${netInc} - ${ocf}) / ${assets} = ${accRatio.toFixed(1)}%다. 순이익 대비 영업현금흐름 괴리가 클수록 회계적 이익 지속성과 분식 위험을 의심해야 한다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-1-${k}-3`,
        stage: 1,
        type: 'logic',
        prompt: `[동적 변형 #3] 툴민(Toulmin) 논증 해체 시 표본 n=${mc.n}명의 근거(G) "${mc.metric}이(가) 상승했다"에서 결론(C) "${mc.claim}"으로 도약할 때, 가장 취약한 암묵적 전제(Warrant)와 1순위 결정적 반박(Rebuttal)은?`,
        options: placeOptions(
          `숨은 전제: "${mc.premise}" / 반박: 능동 통제군 대조 실험·메타분석에서 원전이 효과=0`,
          [
            `숨은 전제: "표본 n=${mc.n}이면 통계적 검정력이 충분하다" / 반박: 표본을 2배로 늘리면 원전이가 자동 입증됨`,
            `숨은 전제: "좌뇌와 우뇌의 기능 비대칭이 존재한다" / 반박: 양손 운동을 병행하면 IQ가 상승함`,
            `숨은 전제: "실험 시간이 부족했다" / 반박: 참가자 피로도를 제거하면 단일 과제 효과가 일반화됨`,
          ],
          ansSlot(2)
        ),
        answer: ansSlot(2),
        chapters: [5, 6],
        explanation: `근거(${mc.metric} 상승)에서 결론(${mc.claim})으로 도약하는 숨은 전제(${mc.premise})는 능동 통제군을 둔 메타분석에서 원전이(far transfer)=0으로 반박된다.`,
        timeLimitSec: 90,
      },
      {
        id: `DYN-1-${k}-4`,
        stage: 1,
        type: 'reading',
        prompt: `[동적 변형 #4] 모니터링 시스템이 이상 거래 탐지(민감도 90%, 위양성률 ${fpRate}%)를 보고하고 실제 위반 기저율이 ${baseRate}%일 때, 보고서가 '적발 건수'만 KPI로 묶을 경우 동시에 검토해야 할 두 핵심 감사 항목은?`,
        options: placeOptions(
          `대리 지표 게이밍(기준 완화·분모 축소) 및 양성 예측도(${exactPct1.toFixed(1)}%) 왜곡 여부`,
          [
            `표지 디자인과 요약문 분량이 임원 선호 포맷에 맞는지 여부`,
            `적발 건수 증가가 곧 전체 모집단 위반 소멸과 동일하다는 상관 가정 수용`,
            `단일 연도 수치만 크면 되므로 이전 시계열 기준점·모집단 크기 대조 생략`,
          ],
          ansSlot(3)
        ),
        answer: ansSlot(3),
        chapters: [3, 4, 8],
        explanation: `기저율 ${baseRate}%, 민감도 90%, 위양성률 ${fpRate}% 기준 실제 양성 예측도 P(H|+) = (${baseRate}×0.9) / (${baseRate}×0.9 + ${100 - baseRate}×${fp.toFixed(2)}) = ${exactPct1.toFixed(1)}%다. 대리 지표 게이밍과 PPV 왜곡을 함께 감사해야 한다.`,
        timeLimitSec: 120,
      },
    ];
  }

  if (stage === 2) {
    const ef = [2.2, 2.4, 2.5, 2.6][k % 4];
    const i2 = 6;
    const i3 = Math.round(i2 * ef);
    const rawMat = [40, 50, 80, 100][(stage + k) % 4];
    const marketP = [600, 750, 960, 1200][(k * 3 + 2) % 4];
    const idiotIdx = marketP / rawMat;
    const inflow = [30, 40, 50, 35][k % 4];
    const outflow = [18, 25, 20, 15][k % 4];
    const months = [4, 5, 6, 3][(k + 1) % 4];
    const stockDelta = (inflow - outflow) * months;
    const tVal = 10;
    const rVal = [6, 7, 5, 8][k % 4];
    const pVal = 2;
    const minDelta = (tVal - rVal) / (tVal - pVal);
    const lociCount = [6, 8, 10, 12][k % 4];
    const memPairs = [
      '민법 시효 요건 vs 형법 구성요건',
      '재무비율 공식 vs 거시지표 선행성',
      '병리 기전 단계 vs 약리 상호작용',
      '게임이론 균형 조건 vs 시스템 지연 루프',
    ][k % 4];
    return [
      {
        id: `DYN-2-${k}-1`,
        stage: 2,
        type: 'model',
        prompt: `[동적 변형 #1] SuperMemo SM-2에서 현재 EF=${ef.toFixed(2)}, 2회차 복습 간격 I(2)=${i2}일인 기억 궁전을 복습 시점 도래 후 품질 q=4(EF 변화 0.00)로 인출했을 때 3회차 복습 간격 I(3)은?`,
        options: placeOptions(
          `${i3}일 (n=3 · I(3)=round(${i2}×${ef.toFixed(2)}))`,
          [`1일 (q=4는 초기화 기준)`, `${i2 + 1}일 (선형 +1일 가산)`, `${Math.round(i3 * 2.5)}일 (EF 중복 승수)`],
          ansSlot(0)
        ),
        answer: ansSlot(0),
        chapters: [9, 11],
        explanation: `q=4에서는 n이 2→3으로 증가하며 EF는 불변(${ef.toFixed(2)}), 3회차 간격은 round(${i2} × ${ef.toFixed(2)}) = ${i3}일이다.`,
        timeLimitSec: 90,
      },
      {
        id: `DYN-2-${k}-2`,
        stage: 2,
        type: 'model',
        prompt: `[동적 변형 #2] 제1원리(M001) 원재료 시세 분해 결과 바닥 원재료 합계가 ${rawMat}만 원이고 현재 완제품 시장 호가가 ${marketP}만 원일 때 변환 비효율 배수(Idiot Index)와 1차 원가 절감 우선순위는?`,
        options: placeOptions(
          `${idiotIdx.toFixed(1)}배 — 연성 제약(공정·관행 마진·유통 단계) 박리를 통한 구조 재설계 우선 대상`,
          [
            `${(rawMat / marketP).toFixed(2)}배 — 원재료 가격 상승만 억제하면 해결됨`,
            `${idiotIdx.toFixed(1)}배 — 열역학 경성 제약을 위반한 수치이므로 제조 포기 필요`,
            `1.0배 — 완제품 시장가가 곧 경성 물리 원가의 하한선임`,
          ],
          ansSlot(1)
        ),
        answer: ansSlot(1),
        chapters: [13, 14],
        explanation: `Idiot Index = ${marketP} / ${rawMat} = ${idiotIdx.toFixed(1)}배로 물리 원가 대비 높은 공정·거래비용 마진이 개입했음을 뜻하므로 연성 제약을 제거한 재설계 레버가 크다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-2-${k}-3`,
        stage: 2,
        type: 'model',
        prompt: `[동적 변형 #3] 시스템 다이내믹스(M092)에서 기술 부채 스톡의 월 유입률 ${inflow}단위, 월 해소율 ${outflow}단위가 ${months}개월 지속될 때 순증분과, 반복 죄수의 딜레마(T=${tVal}, R=${rVal}, P=${pVal})에서 협력이 내쉬 균형이 되기 위한 최소 할인인자 δ는?`,
        options: placeOptions(
          `순증 +${stockDelta}단위 · 최소 할인인자 δ ≥ ${minDelta.toFixed(3)}`,
          [
            `순증 +${inflow - outflow}단위 · 최소 할인인자 δ ≥ 0.100`,
            `순증 -${stockDelta}단위 · 최소 할인인자 δ ≥ ${(rVal / tVal).toFixed(3)}`,
            `유입과 해소가 존재하므로 스톡은 항상 0에 수렴 · δ 무관`,
          ],
          ansSlot(2)
        ),
        answer: ansSlot(2),
        chapters: [15, 16],
        explanation: `스톡 순증분 = (${inflow} - ${outflow}) × ${months} = +${stockDelta}, 반복 게임 협력 조건 δ ≥ (T-R)/(T-P) = (${tVal}-${rVal})/(${tVal}-${pVal}) = ${minDelta.toFixed(3)}다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-2-${k}-4`,
        stage: 2,
        type: 'model',
        prompt: `[동적 변형 #4] 추상 쟁점 ${lociCount}쌍(${memPairs})을 기억의 궁전(Ch10)과 교차 연습(Ch11)으로 장기 체화할 때, PAO·거점 설계와 부호화-복습 조합으로 가장 타당한 것은?`,
        options: placeOptions(
          `고유 2D 거점에 1개념 1장소(${lociCount}거점 분리) · 정적 사물+동작 결합 후 교차 인출 + 거점별 최소값 SM-2 반영`,
          [
            `동일 거점 방에 ${lociCount}쌍을 몰아넣고 텍스트 10회 연속 통독 후 1회만 대충 회상`,
            `블록 연습으로 1유형만 50번 반복한 뒤 모든 거점을 평균 없이 일괄 q=5 처리`,
            `공간 경로 없이 음운 루프로만 2초 이내 고속 반복 암송`,
          ],
          ansSlot(3)
        ),
        answer: ansSlot(3),
        chapters: [10, 12],
        explanation: `간섭을 막으려면 ${lociCount}개 고유 거점에 다중 감각 행동 심상으로 분리 부호화하고, 유형 간 변별을 위해 교차 인출하며, 가장 취약한 거점까지 반영해 SM-2를 산출해야 한다.`,
        timeLimitSec: 90,
      },
    ];
  }

  if (stage === 4) {
    const cal = [0.01, 0.02, 0.03, 0.04][k % 4];
    const res = [0.07, 0.08, 0.09, 0.10][(k * 3 + 1) % 4];
    const unc = 0.25;
    const brierDecomp = cal - res + unc;
    const genMin = [15, 20, 25, 30][k % 4];
    const incMin = [15, 20, 20, 25][(k + 1) % 4];
    const cullPct = [70, 75, 80, 85][k % 4];
    const hopPair = [
      '생물학 면역계 ↔ 사이버 보안 침입 탐지',
      '열역학 상전이 ↔ 금융 시장 유동성 붕괴',
      '항해 관성 유도 ↔ 자율로봇 센서 융합',
      '진화 게임이론 ↔ 공공조달 입찰 설계',
    ][k % 4];
    const paretoK = [15, 20, 25, 10][k % 4];
    const totalHrs = [120, 150, 180, 200][(stage + k) % 4];
    const coreHrs = Math.round(totalHrs * 0.75);
    const chunks = [3, 4][k % 2];
    const memoCtx = ['이사회 신규 사업 투자 심의', '정책 규제 개혁 부처 조정', 'M&A 인수 타당성 최종 의결', '대규모 R&D 예산 재배분 심의'][k % 4];
    return [
      {
        id: `DYN-4-${k}-1`,
        stage: 4,
        type: 'bayes',
        prompt: `[동적 변형 #1] 캘리브레이션 연습 지표 분해(Murphy 1973)에서 Calibration=${cal.toFixed(2)}, Resolution=${res.toFixed(2)}, 기저 불확실성 Uncertainty=${unc.toFixed(2)}일 때 총 Brier Score와 1순위 개선 방향은?`,
        options: placeOptions(
          `BS=${brierDecomp.toFixed(3)} · 50% 안전지대를 벗어나 독립 증거로 해상도(Resolution) 추가 제고`,
          [
            `BS=${(cal + res + unc).toFixed(3)} · 모든 문항을 50%에 수렴시켜 해상도를 0으로 축소`,
            `BS=${(unc - res).toFixed(3)} · 불확실성(Uncertainty)을 예측가 의지로 직접 제거`,
            `BS=0.250 · 확률 대신 이분법(예/아니오)만 제출해 제곱 오차 차단`,
          ],
          ansSlot(0)
        ),
        answer: ansSlot(0),
        chapters: [25, 26],
        explanation: `Brier = Calibration(${cal.toFixed(2)}) - Resolution(${res.toFixed(2)}) + Uncertainty(${unc.toFixed(2)}) = ${brierDecomp.toFixed(3)}다. 해상도는 높을수록 Brier를 낮춘다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-4-${k}-2`,
        stage: 4,
        type: 'logic',
        prompt: `[동적 변형 #2] 이종 도메인 융합('${hopPair}') BVSR 파이프라인(Ch21, Ch24)에서 생성 세션(${genMin}분)과 반증 도태 세션을 운영할 때 과학적 근거와 일치하는 제약 설계는?`,
        options: placeOptions(
          `DMN 생성(${genMin}분·삭제 잠금·3홉 이상 관계 매핑) → ${incMin}분 저인지 부화 분리 → ECN 물리·기저법칙 반증으로 하위 ${cullPct}% 도태`,
          [
            `아이디어 생성과 비판을 1분마다 교차 가동하고 대면 브레인스토밍으로 10개 동시 착수`,
            `어휘가 비슷한 동일 산업 내 1홉 사례만 수집해 성공 아이디어만 보관`,
            `반증 조건 없이 기발한 은유만 30개 나열한 뒤 영감으로 1개 채택`,
          ],
          ansSlot(1)
        ),
        answer: ansSlot(1),
        chapters: [21, 24],
        explanation: `생성(DMN ${genMin}분)과 검증(ECN)을 분리하고 ${incMin}분 저인지 부화 후 기저 제약을 위반한 하위 ${cullPct}% 변이를 냉혹히 도태하는 것이 BVSR 구조다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-4-${k}-3`,
        stage: 4,
        type: 'model',
        prompt: `[동적 변형 #3] 90일 신규 도메인 역설계(총 ${totalHrs}시간 예산)에서 핵심 멱법칙 레버(${paretoK}% 원리)와 역발상 프리모템을 결합할 때 최적 자원 배분 및 제약 조건 설계는?`,
        options: placeOptions(
          `전체 지도 2~3h 조감 후 핵심 레버에 ${coreHrs}h(75%) 집중 · 착수 전 프리모템 치명 실패 경로 역산 후 강제 제약(3개 과업 상한) 고정`,
          [
            `개론서 10권을 1쪽부터 동일 속도로 ${totalHrs}h 통독 후 마지막 주에 1회 문제 풀이`,
            `실패 시나리오 상상은 사기를 꺾으므로 낙관적 경로 1개만 계획 오류 없이 집행`,
            `참고 창을 켠 채 용어를 그대로 복사하며 백지 재구성 평가 회피`,
          ],
          ansSlot(2)
        ),
        answer: ansSlot(2),
        chapters: [22, 23, 25],
        explanation: `90일 압축 정복은 선형 망라주의를 버리고 멱법칙 핵심 레버(예산 70~80% 투입) + 프리모템 역발상(흡수 장벽 제거) + 백지 인출·블라인드 검정으로 전이된다.`,
        timeLimitSec: 120,
      },
      {
        id: `DYN-4-${k}-4`,
        stage: 4,
        type: 'reading',
        prompt: `[동적 변형 #4] 1페이지 킬러 메모(Ch27, Ch28 · ${memoCtx}) 작성 시 의사결정자의 작업기억 한계(${chunks}개 청크)와 적대적 이사회 반론 방어를 동시에 충족하는 구조는?`,
        options: placeOptions(
          `SCQA 도입 2문장 직후 결론 선행 → MECE ${chunks}개 근거 기둥(≤4) → 최강 반론 명시 후 수치 논파(양면 반박)`,
          [
            `탐색 시간순으로 25쪽 배경 서술 후 마지막 결론 문단에 핵심 판단 배치(미괄식)`,
            `근거 기둥 8개를 중복 열거하고 반론은 청중 불안을 피하기 위해 전부 삭제`,
            `일면적 장밋빛 사례 5건만 나열하여 상대방 논거 현저성 차단`,
          ],
          ansSlot(3)
        ),
        answer: ansSlot(3),
        chapters: [27, 28],
        explanation: `독자 중심 두괄식 SCQA + 작업기억 3~4 청크 MECE 기둥 + 반론을 먼저 인용하고 수치로 반박하는 양면적 설득 구조(Allen 1991; O'Keefe 1999)가 설득 우위를 만든다.`,
        timeLimitSec: 90,
      },
    ];
  }

  // Stage 3 (Ch 17–20): Parameterized Bayes, Odds, Half-Kelly, Fermi OAT Sensitivity
  const priorPct = [2, 4, 5, 8][(stage + k) % 4];
  const sensPct = [80, 85, 90, 95][(stage * 2 + k) % 4];
  const fprPct = [5, 8, 10, 12][(stage + k * 3 + 1) % 4];
  const p0 = priorPct / 100;
  const s = sensPct / 100;
  const f = fprPct / 100;
  const exactPct = (100 * (p0 * s)) / (p0 * s + (1 - p0) * f);
  const slot1 = ansSlot(0);
  const opts1 = placeOptions(
    `약 ${exactPct.toFixed(1)}%`,
    [`약 ${sensPct.toFixed(1)}%`, `약 ${(priorPct * 0.5).toFixed(1)}%`, `약 ${Math.min(99, exactPct + 24).toFixed(1)}%`],
    slot1
  );

  const basePct = [10, 15, 20, 25][(stage + k * 3) % 4];
  const lr1 = [3, 4, 5, 6][(stage + k) % 4];
  const lr2 = [0.25, 0.5, 0.4, 0.2][(stage * 3 + k) % 4];
  const o0 = (basePct / 100) / (1 - basePct / 100);
  const o2 = o0 * lr1 * lr2;
  const p2Pct = (100 * o2) / (1 + o2);
  const slot2 = ansSlot(1);
  const opts2 = placeOptions(
    `약 ${p2Pct.toFixed(1)}%`,
    [`약 ${Math.min(98, p2Pct + 22).toFixed(1)}%`, `약 ${Math.max(2, p2Pct - 18).toFixed(1)}%`, `약 ${(basePct + 30).toFixed(1)}%`],
    slot2
  );

  const winP = [0.55, 0.60, 0.65, 0.50][(stage + k) % 4];
  const bOdds = [2, 3, 2.5, 4][(stage + k * 3 + 2) % 4];
  const fullKelly = ((winP * (bOdds + 1) - 1) / bOdds) * 100;
  const halfKelly = fullKelly / 2;
  const slot3 = ansSlot(2);
  const opts3 = placeOptions(
    `자본의 약 ${halfKelly.toFixed(1)}%`,
    [`자본의 약 ${Math.min(95, fullKelly + 15).toFixed(1)}%`, `자본의 약 ${Math.max(1, halfKelly * 0.35).toFixed(1)}%`, `자본의 100% (전액 베팅)`],
    slot3
  );

  const sA = [1.2, 1.5, 1.4, 1.3][(stage + k) % 4];
  const sB = [6, 8, 10, 12][(stage * 2 + k) % 4];
  const sC = [1.5, 2.0, 1.8, 1.6][(stage + k * 3) % 4];
  const vA = Math.log10(sA) ** 2;
  const vB = Math.log10(sB) ** 2;
  const vC = Math.log10(sC) ** 2;
  const shareB = Math.round((vB / (vA + vB + vC)) * 100);
  const shareA = Math.max(1, Math.round((vA / (vA + vB + vC)) * 100));
  const totalSpan = sA * sB * sC;
  const slot4 = ansSlot(3);
  const opts4 = placeOptions(
    `변수 B (로그 분산 비중 약 ${shareB}%) · 전체 구간 배율 약 ${totalSpan.toFixed(1)}배`,
    [
      `변수 A (로그 분산 비중 약 ${shareA}%) · 전체 구간 배율 약 ${(totalSpan / (sC * sC)).toFixed(1)}배`,
      `변수 B (로그 분산 비중 33%) · 전체 구간 배율 약 ${(sA + sB + sC).toFixed(1)}배`,
      `세 변수 균등 배분(각 33%) · 전체 구간 배율 약 ${((sA * sB) / sC).toFixed(1)}배`,
    ],
    slot4
  );

  return [
    {
      id: `DYN-3-${k}-B1`,
      stage: 3,
      type: 'bayes',
      prompt: `[동적 변형 #1] 사전 기저율이 ${priorPct}%인 희귀 결함 검사에서 민감도(P(E|H))가 ${sensPct}%, 위양성률(P(E|¬H))이 ${fprPct}%일 때 양성 판정 후 사후확률 P(H|E)에 가장 가까운 값은?`,
      options: opts1,
      answer: slot1,
      chapters: [17, 18],
      explanation: `자연빈도 1,000건 기준 진양성 ${(10 * priorPct * s).toFixed(1)}건, 위양성 ${(10 * (100 - priorPct) * f).toFixed(1)}건이므로 P(H|E) ≈ ${exactPct.toFixed(1)}%다. 기저율을 무시하고 민감도(${sensPct}%)로 착각하면 기저율 오류가 된다.`,
      timeLimitSec: 120,
    },
    {
      id: `DYN-3-${k}-B2`,
      stage: 3,
      type: 'bayes',
      prompt: `[동적 변형 #2] 초기 사전확률이 ${basePct}%인 가설 H에 대해 첫 단서의 우도비 LR1=${lr1}, 두 번째 반증 단서의 우도비 LR2=${lr2}를 순차 반영한 최종 사후확률은?`,
      options: opts2,
      answer: slot2,
      chapters: [17, 18],
      explanation: `초기 오즈 O0 = ${(o0).toFixed(3)}에 LR1(${lr1}) × LR2(${lr2})를 곱하면 최종 오즈 ${o2.toFixed(3)}, 사후확률 ≈ ${p2Pct.toFixed(1)}%다.`,
      timeLimitSec: 120,
    },
    {
      id: `DYN-3-${k}-F1`,
      stage: 3,
      type: 'fermi',
      prompt: `[동적 변형 #3] 승리 확률 p=${Math.round(winP * 100)}%, 순배당 b=${bOdds}배인 독립 반복 투자에서 변동성 감쇠와 모수 오차를 방어하기 위한 하프 켈리(Half-Kelly) 권장 투입 비중은?`,
      options: opts3,
      answer: slot3,
      chapters: [19, 20],
      explanation: `풀 켈리 f* = (p(b+1)-1)/b = ${fullKelly.toFixed(1)}%이며, 실전 모수 불확실성을 방어하는 하프 켈리는 f*/2 = ${halfKelly.toFixed(1)}%다.`,
      timeLimitSec: 120,
    },
    {
      id: `DYN-3-${k}-F2`,
      stage: 3,
      type: 'fermi',
      prompt: `[동적 변형 #4] 곱셈형 페르미 추정식 Y = A × B ÷ C에서 각 변수의 최악·최선 구간 배율(상한/하한, Interval Bounds)이 A=${sA}배, B=${sB}배, C=${sC}배일 때, 로그 분산 기여도(OAT 민감도)에 따른 1순위 리서치 집중 변수와 최악·최선 출력 구간 배율은?`,
      options: opts4,
      answer: slot4,
      chapters: [19, 20],
      explanation: `구간 연산(Interval Arithmetic) 구조에서 분모 C의 오차 배율 역시 출력 상한/하한 배율에 곱으로 누적(${sA}×${sB}×${sC}=${totalSpan.toFixed(1)}배)되며, 로그 제곱 분산 비중이 ${shareB}%로 압도적인 변수 B를 1순위로 좁혀야 한다.`,
      timeLimitSec: 120,
    },
  ];
}

export function renderEvolutionView(container, store, navContext = {}, appApi) {
  const state = {
    subtab: navContext.subtab || 'gatekeeper', // 'gatekeeper' | 'backlog' | 'patcher' | 'prompt'
    // Gatekeeper state
    selectedStage: store.state.activeStage || 1,
    examMode: 'full', // 'full' (20) | 'quick' (6)
    examActive: false,
    examQuestions: [],
    qIndex: 0,
    answers: {}, // { qId: { choice: number|null, conf: number, timedOut: boolean } }
    timeLeft: 0,
    timerId: null,
    examResult: null,
    strictGateMode: true,
    // Backlog state
    prioFilter: 'ALL',
    statusFilter: 'open',
    // Patcher state
    rawPatchText: '',
    parsedPatch: null,
    validationResult: null,
    parseError: '',
    // Prompt generator
    generatedPrompt: '',
  };

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startExam(stage, mode) {
    stopTimer();
    const pool = (store.data.benchmark || []).filter((q) => q.stage === stage);
    const priorAttempts = (store.state.gatekeeperLogs || []).filter((g) => g.stage === stage).length;
    let selected;
    if (mode === 'quick') {
      const count = Math.min(6, pool.length);
      const offset = pool.length ? (priorAttempts * count) % pool.length : 0;
      const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
      selected = rotated.slice(0, count);
    } else {
      selected = [...pool];
      if (priorAttempts > 0 && selected.length > 4) {
        const shift = (priorAttempts * 5) % selected.length;
        selected = [...selected.slice(shift), ...selected.slice(0, shift)];
        if (priorAttempts % 2 === 1) selected.reverse();
        const variants = generateDynamicVariantQuestions(stage, priorAttempts);
        selected = [...selected.slice(0, selected.length - variants.length), ...variants];
      }
    }
    state.selectedStage = stage;
    state.examMode = mode;
    state.examActive = true;
    state.examQuestions = selected;
    state.qIndex = 0;
    state.answers = {};
    selected.forEach((q) => {
      state.answers[q.id] = { choice: null, conf: 70, timedOut: false, remainingSec: q.timeLimitSec || 90 };
    });
    state.examResult = null;
    startQuestionTimer();
    render();
  }

  function startQuestionTimer() {
    stopTimer();
    const q = state.examQuestions[state.qIndex];
    if (!q) return;
    const ans = state.answers[q.id];
    if (ans && ans.timedOut) {
      state.timeLeft = 0;
      return;
    }
    state.timeLeft = Number.isFinite(ans?.remainingSec) ? ans.remainingSec : (q.timeLimitSec || 90);
    if (ans) ans.remainingSec = state.timeLeft;
    state.timerId = setInterval(() => {
      state.timeLeft = Math.max(0, state.timeLeft - 1);
      if (state.answers[q.id]) state.answers[q.id].remainingSec = state.timeLeft;
      const el = container.querySelector('#gk-timer');
      if (el) el.textContent = `남은 시간: ${state.timeLeft}초`;
      if (state.timeLeft <= 0) {
        stopTimer();
        if (state.answers[q.id]) {
          state.answers[q.id].timedOut = true;
          state.answers[q.id].remainingSec = 0;
        }
        render();
      }
    }, 1000);
  }

  function evaluatePracticalGates() {
    const stLogs = store.state;
    const firstByKey = (arr, keyFn) => {
      const m = new Map();
      for (const item of arr || []) {
        const key = keyFn(item);
        if (key && !m.has(key)) m.set(key, item);
      }
      return [...m.values()];
    };

    const uniqCases = firstByKey(stLogs.caseLogs, (c) => c.id);
    const uniqBayes = firstByKey(stLogs.bayesLogs, (b) => b.id);
    const uniqFermi = firstByKey(stLogs.fermiLogs, (f) => f.id).filter((f) => !f.hintUsed);
    const uniqFy = firstByKey(stLogs.feynmanLogs, (f) => f.passageId || f.id);

    const recentCases = uniqCases.slice(-5);
    const recentBayes = uniqBayes.slice(-5);
    const recentFermi = uniqFermi.slice(-5);
    const recentFy = uniqFy.slice(-5);

    const avgBrier = recentBayes.length
      ? recentBayes.reduce((a, b) => a + b.userBrier, 0) / recentBayes.length
      : null;
    const avgFermi = recentFermi.length
      ? recentFermi.reduce((a, b) => a + (b.logError ?? 9), 0) / recentFermi.length
      : null;
    const avgCase = recentCases.length
      ? recentCases.reduce((a, b) => a + (b.overlapPct || 0), 0) / recentCases.length
      : 0;
    const avgFy = recentFy.length
      ? recentFy.reduce((a, b) => a + (b.totalScore || 0), 0) / recentFy.length
      : 0;

    const bioByDate = new Map();
    for (const b of stLogs.bioLogs || []) {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(String(b.dateStr || '').trim())
        ? String(b.dateStr).trim()
        : new Date(b.createdAt || Date.now()).toLocaleDateString('sv-SE');
      bioByDate.set(d, b);
    }
    const bioDays = bioByDate.size;
    const bioPassDays = [...bioByDate.values()].filter((b) => b.sleepHours >= 6.5).length;

    const distinctCaseIds = uniqCases.length;
    const distinctBayesIds = uniqBayes.length;
    const distinctFermiIds = uniqFermi.length;
    const distinctFyIds = uniqFy.length;
    const fyNoJargon = distinctFyIds >= 3 && recentFy.every((f) => (f.jargonViolations?.length || 0) === 0);

    return {
      1: bioDays >= 3 && bioPassDays >= 2,
      2: distinctCaseIds >= 3 && avgCase >= 60,
      3: distinctBayesIds >= 3 && avgBrier !== null && avgBrier <= 0.18 && distinctFermiIds >= 3 && avgFermi !== null && avgFermi <= 0.50,
      4: distinctFyIds >= 3 && avgFy >= 75 && fyNoJargon,
      metrics: {
        bioTotal: bioDays,
        bioPassCount: bioPassDays,
        bioDays,
        bioPassDays,
        bioLogsCount: (stLogs.bioLogs || []).length,
        caseCount: distinctCaseIds,
        avgCase,
        bayesCount: distinctBayesIds,
        avgBrier,
        fermiCount: distinctFermiIds,
        avgFermi,
        fyCount: distinctFyIds,
        avgFy,
      },
    };
  }

  function gradeExam() {
    stopTimer();
    const qs = state.examQuestions;
    if (!qs.length) return;
    let correct = 0;
    let confSum = 0;
    let brierSum = 0;
    const weakChapterCounts = new Map();
    const itemBreakdown = [];

    for (const q of qs) {
      const ans = state.answers[q.id] || { choice: null, conf: 50, timedOut: false };
      const isRight = ans.choice === q.answer && !ans.timedOut;
      if (isRight) correct++;
      else {
        for (const ch of q.chapters || []) {
          weakChapterCounts.set(ch, (weakChapterCounts.get(ch) || 0) + 1);
        }
      }
      const p = Math.max(0.25, Math.min(1, Number(ans.conf) / 100));
      confSum += p * 100;
      brierSum += (p - (isRight ? 1 : 0)) ** 2;
      itemBreakdown.push({ q, ans, isRight });
    }

    const scorePct = (correct / qs.length) * 100;
    const avgConfPct = confSum / qs.length;
    const overconfidencePp = avgConfPct - scorePct;
    const brier = brierSum / qs.length;

    const minAcc = state.selectedStage <= 2 ? 70 : 75;
    const maxOver = state.selectedStage <= 2 ? 10 : 8;
    const maxBrier = state.selectedStage <= 2 ? 0.20 : 0.18;
    const examPassed = scorePct >= minAcc && overconfidencePp <= maxOver && brier <= maxBrier;

    const practicalMap = evaluatePracticalGates();
    const practicalPassed = !!practicalMap[state.selectedStage];
    const isFullExam = state.examMode === 'full';
    const promoted = isFullExam && examPassed && practicalPassed && state.strictGateMode;
    const passed = promoted;

    const weakChapters = [...weakChapterCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map((x) => x[0]);

    const result = {
      stage: state.selectedStage,
      mode: state.examMode,
      total: qs.length,
      correct,
      scorePct,
      avgConfPct,
      overconfidencePp,
      brier,
      passed,
      promoted,
      examPassed,
      practicalPassed,
      strictGateMode: state.strictGateMode,
      minAcc,
      maxOver,
      maxBrier,
      weakChapters,
      itemBreakdown,
    };
    state.examActive = false;
    state.examResult = result;
    store.logGatekeeperAttempt(result);
    render();
  }

  function buildUpgradePrompt() {
    const st = store.state;
    const data = store.data;
    const openGaps = st.backlog.filter((b) => b.status !== 'done').slice(0, 8);
    const avgBrier = st.bayesLogs.length
      ? (st.bayesLogs.reduce((a, b) => a + b.userBrier, 0) / st.bayesLogs.length).toFixed(3)
      : '측정 전';
    const avgFermi = st.fermiLogs.length
      ? (st.fermiLogs.reduce((a, b) => a + (b.logError || 0), 0) / st.fermiLogs.length).toFixed(2)
      : '측정 전';
    const avgCaseOverlap = st.caseLogs.length
      ? Math.round(st.caseLogs.reduce((a, b) => a + b.overlapPct, 0) / st.caseLogs.length) + '%'
      : '측정 전';

    const weakChapterList = [];
    for (let ch = 1; ch <= 28; ch++) {
      if (!st.chapterStatus[ch]?.completed) weakChapterList.push(ch);
    }
    const lastGk = st.gatekeeperLogs[st.gatekeeperLogs.length - 1];
    const recentBias = st.biasNotes.slice(-5).map((b) => `- [${b.tag}] ${b.detail}`).join('\n') || '- 아직 누적된 편향 기록 없음';
    const gapText = openGaps.length
      ? openGaps.map((g, i) => `${i + 1}. [${g.priority.toUpperCase()}] ${g.title} — ${g.detail} (관련 장: ${g.chapters.join(', ') || '미지정'})`).join('\n')
      : '- 현재 미해결 백로그 없음 (심화 난이도 상향 패치 권장)';

    return `# PROJECT POLYMATH — 다음 진화 회차 업그레이드 패치 생성 요청 프롬프트
당신은 인지과학자, 폴리매스 전략가, 그리고 PROJECT POLYMATH 데이터 아키텍트다.
현재 지식베이스 버전은 \`${st.knowledgeVersion}\`이며, 아래 사용자 실전 훈련 데이터와 약점을 정밀 분석하여 즉시 **엔진 6 JSON Knowledge Patcher에 붙여넣어 병합할 수 있는 유효한 JSON 패치 패키지**를 생성하라.

## 1. 현재 시스템 지표 및 사용자 성과 진단
- 현재 도달 단계: Stage ${st.activeStage} / 4 (Day ${st.currentDay} / 365)
- 보유 지식베이스 규모: 모델 ${data.models.length}개 · 복합케이스 ${data.cases.length}선 · 베이즈 ${data.bayes.length}선 · 페르미 ${data.fermi.length}선 · 파인만 ${data.feynman.length}선 · 관문문항 ${data.benchmark.length}개 · 바이블 ${data.bible.length}장
- 베이즈 평균 Brier Score: ${avgBrier} (목표 ≤ 0.18)
- 페르미 평균 자릿수 오차(|log10|): ${avgFermi} (목표 ≤ 0.50)
- 복합 케이스 핵심 모델 적중률: ${avgCaseOverlap}
- 최근 관문(Gatekeeper) 결과: ${lastGk ? `Stage ${lastGk.stage} / 정답률 ${lastGk.scorePct.toFixed(1)}% / 과신 ${lastGk.overconfidencePp.toFixed(1)}pp / Brier ${lastGk.brier.toFixed(3)} / ${lastGk.passed ? '합격' : '불합격'}` : '미응시'}
- 미체화 바이블 장: ${weakChapterList.slice(0, 10).map((c) => `제${c}장`).join(', ') || '전 장 체화 완료'}

## 2. 최우선 보완 결함 백로그 (EVOLUTION_BACKLOG)
${gapText}

## 3. 최근 적발된 인지편향 오답 패턴
${recentBias}

## 4. 사용자 추가 메모 및 요청
${st.userNotes.trim() || '(사용자 추가 메모 없음)'}

## 5. 출력 요구사항 (엄격 준수)
1. 뻔한 자기계발 구호, 유사과학(좌뇌/우뇌, 포토리딩, Dual N-Back IQ 향상 등), 플레이스홀더(\`TODO\`, \`TBD\`, \`생략\`, \`...\`)를 절대 포함하지 마라.
2. 위 취약 영역을 집중 타격하는 **신규 멘탈 모델 2개, 신규 고난도 복합 케이스 2선, 신규 베이즈 시나리오 2선, 신규 페르미 문제 2선, 신규 블라인드 관문 문항 4개**를 아래 JSON 스키마 그대로 생성하라.
3. 페르미 문제는 반드시 첫 변수 \`est\`에서 순차 연산한 결과가 \`answer\`와 \`±0.4\` 자릿수 이내여야 하며 \`low <= est <= high\`를 준수하라.
4. 출력은 마크다운 설명 없이 **오직 순수 유효 JSON 객체 1개**만 반환하라:

\`\`\`json
{
  "patchMeta": {
    "id": "patch-evo-${Date.now()}",
    "targetVersion": "vNext",
    "summary": "취약 영역 정밀 보강 패치 요약",
    "author": "AI Evolution Assistant"
  },
  "models": [
    {
      "id": "M102",
      "name": "한글명",
      "en": "English Name",
      "domain": "EPI|MAT|PHY|BIO|ECO|PSY|GAM|SYS",
      "principle": "160~300자 원리 (Author, Year) [B]",
      "when": "100~200자 적용 조건",
      "misuse": "100~200자 오용·한계",
      "example": "110~220자 현실 사례",
      "question": "체크 질문 1문장",
      "links": ["M001", "M014", "M065", "M078"]
    }
  ],
  "cases": [],
  "bayes": [],
  "fermi": [],
  "benchmark": []
}
\`\`\`
`;
  }

  function renderSubnav() {
    const openGaps = store.state.backlog.filter((b) => b.status !== 'done').length;
    return `
      <div class="subtabs">
        <button type="button" class="subtab-btn ${state.subtab === 'gatekeeper' ? 'active' : ''}" data-subtab="gatekeeper">① 블라인드 승급 게이트키퍼</button>
        <button type="button" class="subtab-btn ${state.subtab === 'backlog' ? 'active' : ''}" data-subtab="backlog">② 결함 진단 백로그 (${openGaps})</button>
        <button type="button" class="subtab-btn ${state.subtab === 'patcher' ? 'active' : ''}" data-subtab="patcher">③ 라이브 JSON/MD 패처 (${store.state.knowledgeVersion})</button>
        <button type="button" class="subtab-btn ${state.subtab === 'prompt' ? 'active' : ''}" data-subtab="prompt">④ AI 업그레이드 프롬프트 생성기</button>
      </div>
    `;
  }

  function renderGatekeeper() {
    const st = store.state;
    const stages = [1, 2, 3, 4];

    if (state.examActive && state.examQuestions.length) {
      const q = state.examQuestions[state.qIndex];
      const curAns = state.answers[q.id];
      const isTimedOut = !!curAns?.timedOut;
      return `
        ${renderSubnav()}
        <div class="card stack" id="gk-exam-card" data-q-id="${escapeHtml(q.id)}">
          <div class="row-between">
            <span class="tag tag-accent">Stage ${state.selectedStage} 블라인드 시험 · 문항 ${state.qIndex + 1} / ${state.examQuestions.length}</span>
            <div class="row">
              ${isTimedOut ? '<span class="tag tag-bad" id="gk-timeout-badge">시간 만료 (오답 잠금)</span>' : ''}
              <span class="tag ${isTimedOut ? 'tag-bad' : 'tag-warn'} mono" id="gk-timer">남은 시간: ${state.timeLeft}초</span>
            </div>
          </div>
          <span class="muted">유형: ${escapeHtml(q.type)} · 출제 범위: 비공개 신규 케이스</span>
          <h2 style="margin:0; font-size:18px; line-height:1.55;">${escapeHtml(q.prompt)}</h2>

          <div class="stack" id="gk-options">
            ${q.options
              .map(
                (opt, idx) => `
                <button type="button" class="list-item ${curAns.choice === idx ? 'active' : ''}" data-gk-opt="${idx}" ${isTimedOut ? 'disabled' : ''}>
                  <strong>${idx + 1}. ${escapeHtml(opt)}</strong>
                </button>`
              )
              .join('')}
          </div>

          <div class="card-sub stack">
            <div class="row-between">
              <label for="gk-conf-slider"><strong>메타인지 확신도 (이 답이 맞을 확률):</strong></label>
              <strong class="tabular" id="gk-conf-val">${curAns.conf}%</strong>
            </div>
            <input type="range" id="gk-conf-slider" min="25" max="100" step="5" value="${curAns.conf}" ${isTimedOut ? 'disabled' : ''}>
          </div>

          <div class="row-between">
            <button type="button" class="btn-secondary" id="gk-prev-btn" ${state.qIndex === 0 ? 'disabled' : ''}>← 이전</button>
            <div class="row">
              ${
                state.qIndex < state.examQuestions.length - 1
                  ? '<button type="button" class="btn-primary" id="gk-next-btn">다음 문항 →</button>'
                  : '<button type="button" class="btn-primary" id="gk-finish-btn">최종 채점 및 승급 판정</button>'
              }
            </div>
          </div>
        </div>
      `;
    }

    const res = state.examResult;
    return `
      ${renderSubnav()}
      <div class="stack">
        <div class="card stack">
          <div class="row-between">
            <div>
              <h2 style="margin:0;">① 인지 실력 자가 검증 벤치마크 (승급 게이트키퍼)</h2>
              <p class="muted" style="margin:4px 0 0;">합격 기준: Stage 1–2 [정답률 ≥70%, 과신 갭 ≤10pp, Brier ≤0.20] · Stage 3–4 [정답률 ≥75%, 과신 ≤8pp, Brier ≤0.18]. 정규 20문항(재응시 시 동형·동적 수치 문항 치환) + 다회 표본 실전 요건 충족 시 승급.</p>
            </div>
          </div>

          <div class="grid-4">
            ${stages
              .map((s) => {
                const unlocked = st.unlockedStages.includes(s);
                const passedLog = st.gatekeeperLogs.find((g) => g.stage === s && g.passed && g.mode === 'full');
                return `
                  <div class="card-sub stack">
                    <div class="row-between">
                      <strong>Stage ${s}</strong>
                      <span class="tag ${passedLog ? 'tag-ok' : unlocked ? 'tag-accent' : 'tag-bad'}">
                        ${passedLog ? '승급 통과' : unlocked ? '응시 가능' : '잠김 (이전 관문 필수)'}
                      </span>
                    </div>
                    <p class="muted" style="margin:0;">문항 수: ${(store.data.benchmark || []).filter((q) => q.stage === s).length}문항</p>
                    <div class="row">
                      <button type="button" class="btn-primary btn-sm" data-start-gk="${s}" data-mode="full" ${unlocked ? '' : 'disabled'}>정규 승급 관문(20문항)</button>
                      <button type="button" class="btn-secondary btn-sm" data-start-gk="${s}" data-mode="quick" ${unlocked ? '' : 'disabled'}>모의 진단(6문항·승급 미적용)</button>
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
          ${(() => {
            const deltas = [];
            for (const s of stages) {
              for (const mode of ['full', 'quick']) {
                const logs = (st.gatekeeperLogs || []).filter((g) => g.stage === s && g.mode === mode);
                if (logs.length < 2) continue;
                const first = logs[0];
                const last = logs[logs.length - 1];
                deltas.push({
                  stage: s,
                  modeLabel: mode === 'full' ? '정규 20' : '모의 6',
                  attempts: logs.length,
                  dAcc: last.scorePct - first.scorePct,
                  dOver: last.overconfidencePp - first.overconfidencePp,
                  dBrier: last.brier - first.brier,
                });
              }
            }
            if (!deltas.length) return '';
            return `
              <div class="card-sub stack" id="gk-delta-panel">
                <strong>Pre / Post 종단 성장 추이 (동일 모드 최초 응시 vs 최근 응시)</strong>
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr><th scope="col">Stage · 모드</th><th scope="col">응시 횟수</th><th scope="col">Δ정답률</th><th scope="col">Δ과신 갭</th><th scope="col">ΔBrier</th></tr>
                    </thead>
                    <tbody>
                      ${deltas
                        .map(
                          (d) => `
                          <tr>
                            <td>Stage ${d.stage} (${d.modeLabel})</td>
                            <td class="tabular">${d.attempts}회</td>
                            <td class="tabular" style="color:${d.dAcc >= 0 ? 'var(--ok)' : 'var(--bad)'};">${d.dAcc >= 0 ? '+' : ''}${d.dAcc.toFixed(1)}%p</td>
                            <td class="tabular" style="color:${d.dOver <= 0 ? 'var(--ok)' : 'var(--warn)'};">${d.dOver >= 0 ? '+' : ''}${d.dOver.toFixed(1)}pp</td>
                            <td class="tabular" style="color:${d.dBrier <= 0 ? 'var(--ok)' : 'var(--warn)'};">${d.dBrier >= 0 ? '+' : ''}${d.dBrier.toFixed(3)}</td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>`;
          })()}
          ${(() => {
            const pg = evaluatePracticalGates();
            const m = pg.metrics;
            const pChecks = [
              { stage: 1, label: `Stage 1 실전 과제: 서로 다른 날짜 Bio-Floor 3일+ (${m.bioDays}일) & 수면≥6.5h 2일+ (${m.bioPassDays}일)`, pass: pg[1] },
              { stage: 2, label: `Stage 2 실전 과제: 고유 케이스 3건+ (${m.caseCount}건) & 최근5 첫 시도 평균 적중 ≥60% (${Math.round(m.avgCase)}%)`, pass: pg[2] },
              { stage: 3, label: `Stage 3 실전 과제: 고유 베이즈 ${m.bayesCount}/3건(최근5 Brier ${m.avgBrier !== null ? m.avgBrier.toFixed(3) : '—'}≤0.18) & 무힌트 페르미 ${m.fermiCount}/3건(최근5 오차 ${m.avgFermi !== null ? m.avgFermi.toFixed(2) : '—'}≤0.50)`, pass: pg[3] },
              { stage: 4, label: `Stage 4 실전 과제: 고유 파인만 ${m.fyCount}/3건(최근5 첫 시도 평균 ${Math.round(m.avgFy)}점≥75 & 전문용어 0위반)`, pass: pg[4] },
            ];
            return `
              <div class="card-sub stack" id="gk-practical-gates">
                <div class="row-between">
                  <strong>실전 생성형 통과 요건 (고유 ID 첫 블라인드 시도 · 일자 중복 차단)</strong>
                  <label class="row" style="cursor:pointer;">
                    <input type="checkbox" id="gk-strict-mode" ${state.strictGateMode ? 'checked' : ''}>
                    <span>정규 승급 판정 활성화 (해제 시 연습 모의 채점 전용 — Stage 미해금)</span>
                  </label>
                </div>
                <div class="grid-2">
                  ${pChecks
                    .map(
                      (pc) => `
                      <div class="row-between card">
                        <span>${escapeHtml(pc.label)}</span>
                        <span class="tag ${pc.pass ? 'tag-ok' : 'tag-warn'}">${pc.pass ? '충족 ✓' : '미충족'}</span>
                      </div>`
                    )
                    .join('')}
                </div>
              </div>`;
          })()}
        </div>

        ${
          res
            ? (() => {
                const isQuick = res.mode === 'quick';
                const isStrict = res.strictGateMode !== false;
                const borderColor = res.passed
                  ? 'var(--ok)'
                  : isQuick
                    ? (res.examPassed ? 'var(--accent)' : 'var(--warn)')
                    : isStrict
                      ? (res.examPassed ? 'var(--warn)' : 'var(--bad)')
                      : 'var(--warn)';
                const tagClass = res.passed
                  ? 'tag-ok'
                  : isQuick
                    ? (res.examPassed ? 'tag-accent' : 'tag-warn')
                    : isStrict
                      ? (res.examPassed ? 'tag-warn' : 'tag-bad')
                      : 'tag-warn';
                const tagLabel = res.passed
                  ? 'PASS'
                  : isQuick
                    ? (res.examPassed ? 'DIAGNOSTIC PASS' : 'DIAGNOSTIC FAIL')
                    : isStrict
                      ? (res.examPassed ? 'HOLD — PRACTICAL REQ' : 'FAIL — GATE LOCKED')
                      : (res.examPassed ? 'PRACTICE PASS' : 'PRACTICE FAIL');
                const verdictText = res.passed
                  ? '✓ 승급 승인 (다음 Stage 해금)'
                  : isQuick
                    ? (res.examPassed
                        ? '모의 진단 통과 (승급·장 해금 미반영 — 정규 20문항 응시 필요)'
                        : '✗ 모의 진단 미달 (모의 6문항은 승급 차단·장 회귀 미실행)')
                    : !isStrict
                      ? (res.examPassed
                          ? '필기 기준 통과 · 연습 모의 채점 (정규 판정 비활성 — Stage 미해금)'
                          : '✗ 연습 모의 채점 미달 (정규 판정 비활성 — 장 회귀 미실행)')
                      : (res.examPassed
                          ? '필기 기준 통과 · 승급 보류 (실전 누적 요건 미충족)'
                          : '✗ 승급 차단 (취약 장 강제 회귀)');
                return `<div class="card stack" id="gk-result-card" style="border-color:${borderColor};">
                 <div class="row-between">
                   <h3 style="margin:0;">Stage ${res.stage} 검증 판정: ${verdictText}</h3>
                   <span class="tag ${tagClass}">${tagLabel}</span>
                 </div>

                 <div class="grid-4">
                   <div class="kpi-card">
                     <div class="kpi-label">정답률 (기준 ≥${res.minAcc}%)</div>
                     <div class="kpi-val tabular">${res.scorePct.toFixed(1)}% (${res.correct}/${res.total})</div>
                   </div>
                   <div class="kpi-card">
                     <div class="kpi-label">평균 확신도</div>
                     <div class="kpi-val tabular">${res.avgConfPct.toFixed(1)}%</div>
                   </div>
                   <div class="kpi-card">
                     <div class="kpi-label">과신 갭 (기준 ≤${res.maxOver}pp)</div>
                     <div class="kpi-val tabular" style="color:${res.overconfidencePp <= res.maxOver ? 'var(--ok)' : 'var(--bad)'};">${res.overconfidencePp >= 0 ? '+' : ''}${res.overconfidencePp.toFixed(1)}pp</div>
                   </div>
                   <div class="kpi-card">
                     <div class="kpi-label">Brier Score (기준 ≤${res.maxBrier})</div>
                     <div class="kpi-val tabular" style="color:${res.brier <= res.maxBrier ? 'var(--ok)' : 'var(--bad)'};">${res.brier.toFixed(3)}</div>
                   </div>
                 </div>

                 ${
                   isQuick && !res.examPassed
                     ? `<div class="card-sub" id="gk-quick-diagnostic-note" style="border-left:3px solid var(--warn);">
                          <strong style="color:var(--warn);">모의 진단 안내:</strong> 6문항 모의 진단 미달 시에는 바이블 장 체화 완료 표시를 강제 회귀시키지 않는다. 취약 영역을 복습한 뒤 정규 20문항 관문 시험을 통과해야 다음 Stage가 해금된다.
                        </div>`
                     : ''
                 }

                 ${
                   !isQuick && !isStrict && !res.examPassed
                     ? `<div class="card-sub" id="gk-practice-diagnostic-note" style="border-left:3px solid var(--warn);">
                          <strong style="color:var(--warn);">연습 모의 채점 안내:</strong> 정규 승급 판정(Strict Mode)이 비활성화된 상태로 응시하여 바이블 장 체화 완료 회귀와 실전 미달 백로그를 실행하지 않았다.
                        </div>`
                     : ''
                 }

                 ${
                   !isQuick && res.examPassed && !res.promoted
                     ? `<div class="card-sub stack" id="gk-practical-hold" style="border-left:3px solid var(--warn);">
                          <strong style="color:var(--warn);">${
                            !isStrict
                              ? '연습 모의 채점 안내 — '
                              : '승급 보류 — '
                          }${
                            !isStrict
                              ? '연습 모의 채점 모드(정규 승급 판정 비활성)로 응시하여 Stage가 해금되지 않았다. 연습 모드는 장 체화 회귀나 실전 미달 백로그를 기록하지 않는다.'
                              : '필기 시험 기준은 통과했으나, Stage 실전 게이트(서로 다른 고유 ID 3건 이상 · 최근 5건 평균 정량 기준)를 충족하지 못해 승급이 보류되었다.'
                          }</strong>
                          ${
                            isStrict
                              ? '<span class="muted">필기 기준은 충족했으므로 바이블 장 체화 완료 상태는 회귀되지 않는다. 미달 실전 훈련을 마친 뒤 재검증하라.</span>'
                              : ''
                          }
                        </div>`
                     : ''
                 }

                 ${
                   res.mode === 'full' && isStrict && !res.examPassed && res.weakChapters.length > 0
                     ? `<div class="card-sub stack" id="gk-forced-regression">
                          <strong style="color:var(--bad);">강제 회귀 명령 — 아래 취약 장의 체화 완료 표시가 해제되었다. 재학습 후 다시 응시하라:</strong>
                          <div class="row">
                            ${res.weakChapters
                              .map(
                                (ch) =>
                                  `<button type="button" class="btn-danger btn-sm" data-goto-chapter="${ch}">제${ch}장 즉시 복습 ↗</button>`
                              )
                              .join('')}
                          </div>
                        </div>`
                     : ''
                 }

                 <div class="stack" style="gap:8px;">
                   <strong>문항별 해설 및 오답 분석:</strong>
                   ${res.itemBreakdown
                     .map(
                       (ib, idx) => `
                       <div class="card-sub">
                         <div class="row-between">
                           <strong>Q${idx + 1} [${escapeHtml(ib.q.id)}]</strong>
                           <span class="tag ${ib.isRight ? 'tag-ok' : 'tag-bad'}">${ib.isRight ? '정답' : ib.ans.timedOut ? '시간 초과 오답' : '오답'} (확신 ${ib.ans.conf}%)</span>
                         </div>
                         <p style="margin:4px 0;">${escapeHtml(ib.q.prompt)}</p>
                         <p class="muted" style="margin:2px 0;">정답: <strong>${escapeHtml(ib.q.options[ib.q.answer])}</strong></p>
                         <p style="margin:4px 0 0;">${escapeHtml(ib.q.explanation)}</p>
                       </div>`
                     )
                     .join('')}
                 </div>
               </div>`;
              })()
            : ''
        }
      </div>
    `;
  }

  function renderBacklog() {
    const list = store.state.backlog.filter((b) => {
      if (state.prioFilter !== 'ALL' && b.priority !== state.prioFilter) return false;
      if (state.statusFilter !== 'ALL' && b.status !== state.statusFilter) return false;
      return true;
    });

    return `
      ${renderSubnav()}
      <div class="stack">
        <div class="card stack">
          <div class="row-between">
            <div>
              <h2 style="margin:0;">② 결함·맹점 자동 진단 및 보완 백로그 (EVOLUTION_BACKLOG)</h2>
              <p class="muted" style="margin:4px 0 0;">각 엔진에서 발생한 설명 막힘, 모델 누락, 편향 재발, 관문 불합격이 자동 집계된다.</p>
            </div>
            <div class="row">
              <select id="bl-prio-filter" aria-label="우선순위 필터">
                <option value="ALL" ${state.prioFilter === 'ALL' ? 'selected' : ''}>전체 우선순위</option>
                <option value="high" ${state.prioFilter === 'high' ? 'selected' : ''}>긴급 (High)</option>
                <option value="medium" ${state.prioFilter === 'medium' ? 'selected' : ''}>보통 (Medium)</option>
              </select>
              <select id="bl-status-filter" aria-label="상태 필터">
                <option value="open" ${state.statusFilter === 'open' ? 'selected' : ''}>미해결 (Open)</option>
                <option value="in_progress" ${state.statusFilter === 'in_progress' ? 'selected' : ''}>보완 중</option>
                <option value="done" ${state.statusFilter === 'done' ? 'selected' : ''}>해결됨</option>
                <option value="ALL" ${state.statusFilter === 'ALL' ? 'selected' : ''}>전체 상태</option>
              </select>
              <button type="button" class="btn-secondary btn-sm" id="btn-export-bl-json">JSON 내보내기</button>
              <button type="button" class="btn-secondary btn-sm" id="btn-export-bl-md">MD 내보내기</button>
            </div>
          </div>

          <div class="card-sub grid-4">
            <input type="text" id="bl-add-title" placeholder="결함/부족 영역 제목 (예: 켈리 기준 변동성 감쇠)">
            <input type="text" id="bl-add-detail" placeholder="구체적 막힘 증상 또는 추가 필요 자료">
            <input type="text" id="bl-add-chs" placeholder="관련 장 번호 (예: 17, 20)">
            <button type="button" class="btn-primary btn-sm" id="bl-add-btn">+ 백로그 수동 추가</button>
          </div>

          <div class="stack" id="bl-list">
            ${
              list.length
                ? list
                    .map(
                      (item) => `
                      <div class="card-sub row-between">
                        <div style="flex:1; min-width:220px;">
                          <div class="row">
                            <span class="tag ${item.priority === 'high' ? 'tag-bad' : 'tag-warn'}">${escapeHtml(item.priority.toUpperCase())}</span>
                            <span class="tag">${escapeHtml(item.source)}</span>
                            <strong>${escapeHtml(item.title)}</strong>
                          </div>
                          <p class="muted" style="margin:4px 0;">${escapeHtml(item.detail)}</p>
                          ${
                            item.chapters?.length
                              ? `<div class="row">${item.chapters.map((ch) => `<button type="button" class="btn-ghost btn-sm" data-goto-chapter="${ch}">제${ch}장 ↗</button>`).join('')}</div>`
                              : ''
                          }
                        </div>
                        <div class="row">
                          <button type="button" class="btn-secondary btn-sm" data-bl-status="${item.id}:in_progress">보완 중</button>
                          <button type="button" class="btn-primary btn-sm" data-bl-status="${item.id}:done">해결 완료</button>
                        </div>
                      </div>`
                    )
                    .join('')
                : '<p class="muted">해당 조건에 맞는 결함 백로그 항목이 없다.</p>'
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderPatcher() {
    const st = store.state;
    const val = state.validationResult;

    return `
      ${renderSubnav()}
      <div class="stack">
        <div class="card stack">
          <div class="row-between">
            <div>
              <h2 style="margin:0;">③ 라이브 콘텐츠 패치 & 모듈 확장기 (JSON / Markdown Knowledge Patcher)</h2>
              <p class="muted" style="margin:4px 0 0;">신규 모델, 케이스, 베이즈·페르미·파인만·관문 문항 JSON 또는 바이블 장 Markdown을 검증 후 병합한다. 현재 버전: <strong>${escapeHtml(st.knowledgeVersion)}</strong></p>
            </div>
            <div class="row">
              <button type="button" class="btn-secondary btn-sm" id="btn-load-sample-patch">샘플 패치 불러오기 (v3.5)</button>
              <button type="button" class="btn-danger btn-sm" id="btn-rollback-patch" ${st.patchSnapshots.length ? '' : 'disabled'}>직전 패치 롤백 (${st.patchSnapshots.length})</button>
            </div>
          </div>

          <div class="dropzone" id="patch-dropzone">
            <p style="margin:0 0 8px;"><strong>여기에 패치 파일(.json 또는 .md)을 드래그 앤 드롭</strong>하거나 아래에서 직접 선택/붙여넣기 하라.</p>
            <input type="file" id="patch-file-input" accept=".json,.md,application/json,text/markdown">
          </div>

          <label for="patch-raw-input"><strong>패치 페이로드 (JSON 또는 Markdown)</strong></label>
          <textarea id="patch-raw-input" style="min-height:190px; font-family:ui-monospace, monospace; font-size:12.5px;" placeholder='{"patchMeta":{"id":"...","targetVersion":"v1.1","summary":"..."}, ...}'>${escapeHtml(state.rawPatchText)}</textarea>

          <div class="row">
            <button type="button" class="btn-secondary" id="btn-validate-patch">스키마 무결성 검증 (Dry-Run)</button>
            <button type="button" class="btn-primary" id="btn-apply-patch" ${val && val.ok ? '' : 'disabled'}>패치 병합 적용 (버전업)</button>
          </div>

          ${
            state.parseError
              ? `<div class="card-sub" id="patch-error-box" style="border-color:var(--bad); color:var(--bad);"><strong>파싱 오류:</strong> ${escapeHtml(state.parseError)}</div>`
              : ''
          }

          ${
            val
              ? `<div class="card-sub stack" id="patch-validation-box" style="border-color:${val.ok ? 'var(--ok)' : 'var(--bad)'};">
                   <div class="row-between">
                     <strong>${val.ok ? '✓ 스키마 무결성 검증 통과 — 병합 준비 완료' : `✗ 스키마 검증 실패 (${val.errors.length}건 오류)`}</strong>
                     ${state.parsedPatch?.patchMeta ? `<span class="tag">${escapeHtml(state.parsedPatch.patchMeta.targetVersion)} · ${escapeHtml(state.parsedPatch.patchMeta.id)}</span>` : ''}
                   </div>
                   ${
                     val.errors.length
                       ? `<ul style="margin:4px 0; color:var(--bad);">${val.errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`
                       : ''
                   }
                   ${
                     val.warnings.length
                       ? `<ul style="margin:4px 0; color:var(--warn);">${val.warnings.map((w) => `<li>경고: ${escapeHtml(w)}</li>`).join('')}</ul>`
                       : ''
                   }
                   ${
                     val.diff
                       ? `<div class="row">
                            ${Object.entries(val.diff)
                              .map(([k, d]) => `<span class="tag tag-accent">${k}: +${d.added} 신규 / ${d.updated} 업데이트</span>`)
                              .join('')}
                          </div>`
                       : ''
                   }
                 </div>`
              : ''
          }
        </div>

        <div class="card stack">
          <h3 style="margin:0;">패치 적용 변경 이력 (Changelog)</h3>
          <div class="scroll-list" style="max-height:220px;" id="patch-changelog">
            ${
              st.patchesApplied.length
                ? st.patchesApplied
                    .slice()
                    .reverse()
                    .map(
                      (pa) => `
                      <div class="card-sub">
                        <div class="row-between">
                          <strong>${escapeHtml(pa.version)} — ${escapeHtml(pa.patchId)}</strong>
                          <span class="muted">${new Date(pa.appliedAt).toLocaleString('ko-KR')}</span>
                        </div>
                        <p style="margin:4px 0;">${escapeHtml(pa.summary)}</p>
                        <div class="row">${Object.entries(pa.counts || {}).map(([k, v]) => `<span class="tag">${k}: ${v}건</span>`).join('')}</div>
                      </div>`
                    )
                    .join('')
                : '<p class="muted">적용된 라이브 패치가 아직 없다. 기본 버전으로 동작 중이다.</p>'
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderPromptGenerator() {
    if (!state.generatedPrompt) state.generatedPrompt = buildUpgradePrompt();
    return `
      ${renderSubnav()}
      <div class="card stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0;">④ 다음 보완 회차용 AI 업그레이드 프롬프트 자동 생성기</h2>
            <p class="muted" style="margin:4px 0 0;">현재 오답률, 취약 영역, 미해결 백로그, 사용자 메모를 조합해 즉시 붙여넣을 개정 프롬프트를 생성한다.</p>
          </div>
          <div class="row">
            <button type="button" class="btn-secondary btn-sm" id="btn-regen-prompt">최신 지표로 다시 생성</button>
            <button type="button" class="btn-primary btn-sm" id="btn-copy-prompt">프롬프트 복사</button>
            <button type="button" class="btn-secondary btn-sm" id="btn-dl-prompt">.md 저장</button>
          </div>
        </div>

        <div>
          <label for="ai-prompt-notes"><strong>사용자 추가 보완 메모 (프롬프트에 자동 반영)</strong></label>
          <textarea id="ai-prompt-notes" style="min-height:70px;" placeholder="예: 반도체 공급망 계약 분쟁 사례와 확률적 게임이론 혼합 문제를 5개 추가하고 싶다...">${escapeHtml(store.state.userNotes)}</textarea>
        </div>

        <div>
          <label for="ai-prompt-output"><strong>생성된 업그레이드 프롬프트 전문</strong></label>
          <textarea id="ai-prompt-output" readonly style="min-height:360px; font-family:ui-monospace, monospace; font-size:12.5px;">${escapeHtml(state.generatedPrompt)}</textarea>
        </div>
      </div>
    `;
  }

  function validateRawInput(text) {
    state.rawPatchText = text;
    state.parseError = '';
    state.parsedPatch = null;
    state.validationResult = null;
    const trimmed = text.trim();
    if (!trimmed) {
      state.parseError = '검증할 JSON 또는 Markdown 내용을 입력하라.';
      render();
      return;
    }

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        state.parsedPatch = parsed;
        state.validationResult = validatePatchPayload(parsed, store.data);
      } catch (e) {
        state.parseError = `JSON 구문 파싱 실패: ${e.message}`;
      }
    } else {
      const mdRes = parseMarkdownPatch(trimmed);
      if (!mdRes.ok) {
        state.parseError = mdRes.errors.join(' ');
      } else {
        state.parsedPatch = mdRes.patch;
        state.validationResult = validatePatchPayload(mdRes.patch, store.data);
      }
    }
    render();
  }

  function render() {
    let html = '';
    if (state.subtab === 'gatekeeper') html = renderGatekeeper();
    else if (state.subtab === 'backlog') html = renderBacklog();
    else if (state.subtab === 'patcher') html = renderPatcher();
    else html = renderPromptGenerator();

    clearAndSetHtml(container, html);

    container.querySelectorAll('[data-subtab]').forEach((b) =>
      b.addEventListener('click', () => {
        if (state.subtab === 'gatekeeper' && state.examActive) {
          const curQ = state.examQuestions[state.qIndex];
          if (curQ && state.answers[curQ.id] && !state.answers[curQ.id].timedOut) {
            state.answers[curQ.id].remainingSec = state.timeLeft;
          }
        }
        stopTimer();
        state.subtab = b.dataset.subtab;
        if (state.subtab === 'gatekeeper' && state.examActive) {
          startQuestionTimer();
        }
        render();
      })
    );

    // Gatekeeper bindings
    container.querySelectorAll('[data-start-gk]').forEach((b) =>
      b.addEventListener('click', () => {
        startExam(Number(b.dataset.startGk), b.dataset.mode);
      })
    );
    container.querySelectorAll('[data-gk-opt]').forEach((b) =>
      b.addEventListener('click', () => {
        const q = state.examQuestions[state.qIndex];
        if (!q || state.answers[q.id]?.timedOut) return;
        state.answers[q.id].choice = Number(b.dataset.gkOpt);
        render();
      })
    );
    container.querySelector('#gk-conf-slider')?.addEventListener('input', (e) => {
      const q = state.examQuestions[state.qIndex];
      if (!q || state.answers[q.id]?.timedOut) return;
      const v = Number(e.target.value);
      state.answers[q.id].conf = v;
      const lbl = container.querySelector('#gk-conf-val');
      if (lbl) lbl.textContent = `${v}%`;
    });
    container.querySelector('#gk-prev-btn')?.addEventListener('click', () => {
      if (state.qIndex > 0) {
        const curQ = state.examQuestions[state.qIndex];
        if (curQ && state.answers[curQ.id]) state.answers[curQ.id].remainingSec = state.timeLeft;
        state.qIndex -= 1;
        startQuestionTimer();
        render();
      }
    });
    container.querySelector('#gk-next-btn')?.addEventListener('click', () => {
      if (state.qIndex + 1 < state.examQuestions.length) {
        const curQ = state.examQuestions[state.qIndex];
        if (curQ && state.answers[curQ.id]) state.answers[curQ.id].remainingSec = state.timeLeft;
        state.qIndex += 1;
        startQuestionTimer();
        render();
      }
    });
    container.querySelector('#gk-finish-btn')?.addEventListener('click', gradeExam);
    container.querySelector('#gk-strict-mode')?.addEventListener('change', (e) => {
      state.strictGateMode = e.target.checked;
    });

    container.querySelectorAll('[data-goto-chapter]').forEach((b) =>
      b.addEventListener('click', () => {
        appApi.navigateTo('bible', { chapter: Number(b.dataset.gotoChapter) });
      })
    );

    // Backlog bindings
    container.querySelector('#bl-prio-filter')?.addEventListener('change', (e) => {
      state.prioFilter = e.target.value;
      render();
    });
    container.querySelector('#bl-status-filter')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      render();
    });
    container.querySelector('#bl-add-btn')?.addEventListener('click', () => {
      const title = container.querySelector('#bl-add-title').value.trim();
      const detail = container.querySelector('#bl-add-detail').value.trim();
      const chRaw = container.querySelector('#bl-add-chs').value;
      const chapters = chRaw
        .split(',')
        .map((x) => parseInt(x.trim(), 10))
        .filter((n) => n >= 1 && n <= 28);
      if (!title) return;
      store.addBacklogItem({ title, detail, source: '사용자 직접 등록', chapters, priority: 'high' });
      render();
    });
    container.querySelectorAll('[data-bl-status]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id, status] = b.dataset.blStatus.split(':');
        store.setBacklogStatus(id, status);
        render();
      })
    );
    const triggerDownload = (filename, content, mime) => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    };
    container.querySelector('#btn-export-bl-json')?.addEventListener('click', () => {
      triggerDownload(
        `EVOLUTION_BACKLOG_${store.state.knowledgeVersion}.json`,
        JSON.stringify(store.state.backlog || [], null, 2),
        'application/json'
      );
    });
    container.querySelector('#btn-export-bl-md')?.addEventListener('click', () => {
      const rows = (store.state.backlog || []).map(
        (item, i) =>
          `## ${i + 1}. [${String(item.priority || 'medium').toUpperCase()}] ${item.title}\n- 상태: ${item.status}\n- 출처: ${item.source}\n- 관련 장: ${(item.chapters || []).join(', ') || '미지정'}\n- 상세: ${item.detail}\n`
      );
      const md = `# EVOLUTION_BACKLOG (${store.state.knowledgeVersion})\n\n${rows.join('\n') || '현재 기록된 백로그 항목이 없다.'}`;
      triggerDownload(`EVOLUTION_BACKLOG_${store.state.knowledgeVersion}.md`, md, 'text/markdown');
    });

    // Patcher bindings
    container.querySelector('#btn-load-sample-patch')?.addEventListener('click', () => {
      validateRawInput(JSON.stringify(SAMPLE_PATCH, null, 2));
    });
    container.querySelector('#patch-raw-input')?.addEventListener('input', (e) => {
      state.rawPatchText = e.target.value;
      state.validationResult = null;
    });
    container.querySelector('#btn-validate-patch')?.addEventListener('click', () => {
      const raw = container.querySelector('#patch-raw-input')?.value ?? state.rawPatchText;
      validateRawInput(raw);
    });
    container.querySelector('#btn-apply-patch')?.addEventListener('click', () => {
      if (!state.validationResult?.ok || !state.parsedPatch) return;
      const res = store.applyValidatedPatch(state.parsedPatch);
      state.validationResult = null;
      state.parsedPatch = null;
      state.rawPatchText = '';
      appApi.showBanner(`패치 병합 완료: 지식베이스가 ${res.version}(으)로 업그레이드되었다.`);
      render();
    });
    container.querySelector('#btn-rollback-patch')?.addEventListener('click', () => {
      const res = store.rollbackLastPatch();
      if (res.ok) {
        appApi.showBanner(`롤백 완료: ${res.rolledBackPatch} 패치를 되돌리고 ${res.restoredVersion} 상태를 복원했다.`);
      } else {
        appApi.showBanner(res.error, true);
      }
      render();
    });

    const dz = container.querySelector('#patch-dropzone');
    const pfile = container.querySelector('#patch-file-input');
    if (dz && pfile) {
      dz.addEventListener('dragover', (e) => {
        e.preventDefault();
        dz.classList.add('dragover');
      });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', async (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) validateRawInput(await f.text());
      });
      pfile.addEventListener('change', async () => {
        const f = pfile.files?.[0];
        if (f) validateRawInput(await f.text());
        pfile.value = '';
      });
    }

    // Prompt generator bindings
    container.querySelector('#ai-prompt-notes')?.addEventListener('input', (e) => {
      store.setUserNotes(e.target.value);
    });
    container.querySelector('#btn-regen-prompt')?.addEventListener('click', () => {
      state.generatedPrompt = buildUpgradePrompt();
      render();
    });
    container.querySelector('#btn-copy-prompt')?.addEventListener('click', async () => {
      const txt = state.generatedPrompt || buildUpgradePrompt();
      try {
        await navigator.clipboard.writeText(txt);
        appApi.showBanner('다음 회차 AI 업그레이드 프롬프트를 클립보드에 복사했다.');
      } catch {
        const ta = container.querySelector('#ai-prompt-output');
        ta?.select();
        document.execCommand?.('copy');
        appApi.showBanner('프롬프트를 선택/복사했다.');
      }
    });
    container.querySelector('#btn-dl-prompt')?.addEventListener('click', () => {
      const txt = state.generatedPrompt || buildUpgradePrompt();
      const blob = new Blob([txt], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `POLYMATH_UPGRADE_PROMPT_${store.state.knowledgeVersion}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  render();
  return () => stopTimer();
}
