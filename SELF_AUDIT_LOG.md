# PROJECT POLYMATH — 자가 검증 및 정량 진화 감사 기록 (`SELF_AUDIT_LOG.md`)

> **감사 체계:** 독립 3인 감사관([인지과학자], [실전 폴리매스 전략가], [시니어 소프트웨어 아키텍트]) 블라인드 심사  
> **감사 엔진:** Vertex AI `gemini-4-neon` (`thinkingLevel=XHIGH`, 전체 바이블·데이터셋·소스 코드 무손실 스냅샷 투입)  
> **채점 기준:** 5대 항목 각 20점, 총점 100점 만점 (목표 기준: 전 항목 18점 이상 · 총점 90점 이상)

---

## 1. 회차별 정량 점수 추이 (`v1.0 → v3.4`)

| 버전 | 총점 | 1. 이론 엄밀성 | 2. 실전 전이도 | 3. 자가진화 실효성 | 4. 바이블 밀도 | 5. 소프트웨어 완성도 | 핵심 전환 요약 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **v1.0** | **61** | 15 | 13 | 11 | 12 | 10 | 초판 완성 · 감사 스냅샷 절단·부 서문/등급 충돌 적발 |
| **v2.0** | **74** | 17 | 15 | 13 | 16 | 13 | 7부 서문 정렬·수식 유니코드·매니페스트 도입 · 코드 1KB 절단 잔존 |
| **v3.1** | **80** | 16 | 17 | 14 | 18 | 15 | 무손실 코드 감사 전환 · 블라인드 케이스 40선·OAT 토네이도·Quick-6 버그 노출 |
| **v3.2** | **89** | 17 | 18 | 17 | 19 | 18 | SSOT `ALL CHECKS PASSED` · Quick-6 격리·리스너 누수/IME 복구 · PPV 수식 오류 적발 |
| **v3.3** | **91** | 19 | 18 | 17 | 19 | 18 | `DYN-1-k-4` PPV·로그오즈 베이즈·SM-2 EF 동결 · 연습모드/페르미 힌트 우회 적발 |
| **v3.4** | **94** | **19** | **19** | **18** | **19** | **19** | **전 항목 18점 이상 달성 · 연습모드 격리·최근5 롤링 게이트·백업 오버레이 검증·2저자 SSOT 0중복** |

---

## 2. 회전별 냉혹한 감사 상세 내역 및 실제 교정 내역

### [Round 1] v1.0 감사 — 61 / 100 (`15 / 13 / 11 / 12 / 10`)
- **[인지과학자 — 15/20]:** 주요 유사과학(두뇌 게임 원거리 전이, 포토리딩, 포도당 자아고갈, 우뇌 신화, VAK 학습스타일) 배제 원칙은 충실하나, 동일 논문(`Cowan, 2001`, `Mellers et al., 2015`)의 근거등급 `[A]`/`[B]`/`[C]`가 장마다 충돌하고 고전 이론서·단일실험(`Baddeley & Hitch 1974`, `Paivio 1971`)에 `[A]` 등급을 남발함. 제10장에서 음운 루프 시간 감쇠(`Baddeley et al., 1975`)를 간섭 가설 논쟁 없이 단정하고, 바이블의 엔진 4 설명이 3D 가상 궁전·파인만·SM-2로 충돌함.
- **[실전 폴리매스 전략가 — 13/20]:** 100대 모델·케이스 40선·베이즈 30선·페르미 40선의 골격은 갖췄으나, **7개 부 중 6개 부 서문(Part 1·2·3·4·5·7)이 실제 28장 제목과 어긋남**. `C01`(보잉 737 MAX)이 사건명·연도를 그대로 노출해 사후확신 편향을 막지 못하며, 관문 80문항(`ansDist [20, 21, 23, 16]`) 고정 4지선다 반복 시 문항 암기 오염이 발생함.
- **[시니어 소프트웨어 아키텍트 — 10/20]:** HTTP 및 `file://standalone.html` 기본 E2E는 통과했으나 감사 스냅샷 생성기가 문자열 중간에서 임의 절단되어 유효한 JSON을 만들지 못했고 `code_excerpts`와 4개 데이터셋이 통째로 누락됨. `standalone.html` 오프라인 수식 렌더링 위험과 바이블-OS UI 계약 불일치가 존재함.
- **v1.0 → v2.0 실제 수정 내역:**
  1. `bible/part_intros.json` 7개 부 서문을 실제 28장 커리큘럼·제목과 100% 정렬하고, 전 28장 수식을 유니코드/HTML(`H₀`, `4±1`)로 정규화해 오프라인 raw TeX 노출 0건 달성.
  2. `data/citations.json` 초기 중앙 인용 레지스트리(32건) 신설 및 `Cowan(2001)`·`Mellers et al.(2014/2015)`·`Baddeley(1974/1975)` 근거등급 재조정, 제10장 작업기억 시간 감쇠 대 간섭 모델 논쟁(`Lewandowsky et al., 2009`) 보강.
  3. `app/engine_manifest.json` 신설, `dashboard.js` Bio-Floor 로거 및 캘리브레이션 차트, 2D 기억 궁전 거점 드래그 배치 구현.

### [Round 2] v2.0 감사 — 74 / 100 (`17 / 15 / 13 / 16 / 13`)
- **[인지과학자 — 17/20]:** 부 서문 정렬과 수식 정규화는 확인되었으나, 제11장에서 체계적 종설 모노그래프(`Dunlosky et al., 2013`)를 '메타분석 수준'으로 서술해 `[A]`로 과대 분류함. 인용 표기 형식(`(Author, Year) [G]`, `[G](Author, Year)`)이 통일되지 않았고, `citations.json`이 32건만 커버함. 제1장 말미가 '주의 이탈 횟수(focusBreaks)' 로거를 언급하나 `engine_manifest.json`의 엔진 5에 해당 입력 UI가 부재함.
- **[실전 폴리매스 전략가 — 15/20]:** `B01`(D-이합체 PE 감별), `F01`(한국 커피 소비), `P01`(란다우어 원리), `Q101`, `Q420`(켈리 37.5%)의 실전 밀도는 높으나, **`Q420` `chapters`에 제20장이 누락되고 무관한 제1장이 태깅**되는 등 관문 문항 메타데이터 오류가 발견됨. `C01` 블라인드 모드에서도 사건명이 노출되고 정량 EV 참조값이 없으며, **`bayesDojo.js` `resetRun()`이 슬라이더 초기값에 정답 사전확률(`scenario.prior * 100`)을 미리 세팅**하는 스포일러 버그 존재.
- **[시니어 소프트웨어 아키텍트 — 13/20]:** **`audit_runner.py`가 JS 모듈 9개를 각 약 1,000자에서 절단**해 핵심 알고리즘(`math.js`, `patchValidator.js`, `store.js`, `evolution.js`)이 미검증 상태임. 페르미 랩에 **변수별 불확실성 기여도 민감도 분석(OAT 토네이도 차트)**이 누락되어 있고 `bayesDojo.js` 초기 사전확률 누출 버그가 확인됨.
- **v2.0 → v3.1 실제 수정 내역:**
  1. `scripts/audit_runner.py`를 전 JS 모듈 무손실 전달(`code_full`) 체계로 개조.
  2. `data/cases.json` 40선 전부에 기업·연도 익명화 필드(`blindTitle`, `blindSituation`, `blindQuestion`) 및 정량 기대값(`evReference`)을 탑재하고 `mentalModels.js` 기본 블라인드 ON + 사용자·모범 병렬 비교를 구현.
  3. `bayesDojo.js` `resetRun()` 블라인드 중립 50% 초기 슬라이더 복원, `math.js` `computeFermiSensitivity()` + `charts.js` 토네이도 차트 + `fermiLab.js` 스포일러 없는 구조 뼈대 힌트 구현, `memoryFeynman.js` 7항목 체크리스트 전부 미체크 기본값 적용.
  4. `bible/ch11.md` `Dunlosky et al.(2013)` `[B]` 하향·서술 정정, 제1장·`dashboard.js` 주의 이탈(`focusBreaks`) 입력 추가, `data/benchmark.json` 80문항 `chapters` 전수 재매핑 및 정답 균등 분포(`[20,20,20,20]`) 정렬.

### [Round 3] v3.1 감사 — 80 / 100 (`16 / 17 / 14 / 18 / 15`)
- **[인지과학자 — 16/20]:** 무손실 코드 감사 전환 결과 **`validate_all.mjs` 종료 코드 1(`cases.json` 내 `Akerlof, 1970` / `Katz & Shapiro, 1985` 등급 불일치) 상태로 출하**된 사실과 `citations.json` 파서 오염/꼬리 조각(`Difficulties, Bjork, 1994`, `Doren, 1972`) 및 동물모델 연구(`[B]` 오분류) 다수가 적발됨. 또한 `math.js` `diagnoseBayesRun()`이 확률 경계(`0.01`, `0.99`)에서 원시 확률 차분으로 보수주의·과대반응을 판정해 왜곡이 발생하고, `charts.js` `drawCalibrationChart()`가 베이즈(0~100%)와 게이트키퍼(25~100%) 척도를 혼합함.
- **[실전 폴리매스 전략가 — 17/20]:** `generateDynamicVariantQuestions()`가 Stage 1·2 재응시에도 Stage 3 베이즈/하프켈리 문항을 주입해 미학습 장으로 회귀시키는 커리큘럼 불일치, `mentalModels.js`에서 1·2·3차 효과 공란 제출 허용 및 100개 모델 칩 검색 부재, `evaluatePracticalGates()`가 동일 문제 3회 반복 제출(`.length >= 3`)을 통과로 인정하고 `#gk-strict-mode` 해제로 승급을 우회할 수 있는 결함 적발.
- **[시니어 소프트웨어 아키텍트 — 15/20]:** `evolution.js` + `store.js`에서 **Quick-6 모의 진단 합격 시 `passed = false`로 인해 강제 회귀 백로그(Ch17·18)와 장 체화 해제가 오발동하는 치명적 버그** 발견. `mentalModels.js`/`memoryFeynman.js` `window pointerup` 리스너 누수, `#model-search` 한글 조합(IME) 중 DOM 전체 재구축 포커스 소실, `alert()` 동기 블로킹, 다중 맹점 백로그 제목 충돌 덮어쓰기, 페르미 `low <= 0` 차트 붕괴 적발.
- **v3.1 → v3.2 실제 수정 내역:**
  1. `scripts/fix_v31_citations.py` 신규 구축 및 전 코퍼스 인용 파서 정제 → `validate_all.mjs` `ALL CHECKS PASSED`(오류 0건), 동물모델 `[C]`·고전이론 `[P]` 정렬.
  2. `evolution.js` 4상태 판정 카드 분리로 Quick-6 모의 진단 강제 회귀 오작동 완전 제거, `generateDynamicVariantQuestions()` Stage 1–4 단계별 동적 변형(`DYN-1..4`) 완전 격리, `#gk-strict-mode` 기본 ON 및 미충족 시 승급 차단.
  3. `evaluatePracticalGates()` 고유 ID 중복 제거(`firstByKey`) 적용, `mentalModels.js` 1·2·3차 효과 15자 하한 + `#case-model-search`/`#case-model-domain` 필터 + 맹점 고유 번호(`#${idx+1}`) 부여.
  4. `math.js` `logit(p)` 기반 베이즈 진단 전환, `charts.js` 베이즈/게이트키퍼 캘리브레이션 시리즈 분리 및 페르미 `low <= 0` 안전 가드, `AbortController` 리스너 클린업·IME 부분 DOM 패치·`<dialog>` 모달 전환.

### [Round 4] v3.2 감사 — 89 / 100 (`17 / 18 / 17 / 19 / 18`)
- **[인지과학자 — 17/20]:** **`evolution.js` Stage 1 동적 문항 `DYN-1-k-4` 양성예측도(PPV) 수식이 분모에서 `fpRate`를 소수(`0.05..0.12`)가 아닌 정수 백분율(`5..12`)로 곱해 정답을 70~100배 과소 산출(참값 13.3~32.1% 대신 0.2~0.5%)하는 치명적 수리 오류** 적발. `diagnoseBayesRun()`의 `trap` 단서 분기가 이중 집계 및 과소반응→노이즈 모순 판정을 유발하며, `citations.json`에 `et al.` 5쌍 중복 키와 복수연도 결합 키 2건 및 이론 문헌 등급 불균형 잔존.
- **[실전 폴리매스 전략가 — 18/20]:** `DYN-1-k-3`, `DYN-2-k-4`, `DYN-4-k-2`가 파라미터 없는 고정 지문이며, 파인만 3단계 레드팀 입력 가드(2글자 이상)가 지나치게 느슨하고 동일 날짜 Bio-Floor 3회 연타로 Stage 1 실전 요건을 통과할 수 있음. Stage 1–4 실전 과제 현재 누적 수치가 UI에 미노출됨.
- **[시니어 소프트웨어 아키텍트 — 18/20]:** `calculateSM2()`가 조기 복습(`isEarlyReview`)에서도 EF를 상한 없이 증가시키고, `#gk-strict-mode` 라벨과 실제 불리언 의미가 역전(체크=우회)되어 있으며, 타이머 0초 만료 시 옵션이 잠기지 않고, `DYN-2/4`에 `validatePatchPayload` 비호환 `type`(`palace`, `synth`, `writing`)이 포함됨. 케이스 결과 배지 탈동기화, `blindSpotsMissed` 필드 분리, `focusBreaks > 3` 경고 숨김 현상 적발.
- **v3.2 → v3.3 실제 수정 내역:**
  1. `evolution.js` `DYN-1-k-4` PPV 분모(`fp = fpRate / 100`) 교정, 전 Stage `DYN` 문항 `VALID_BENCH_TYPES` 정렬 및 4세트 파라미터 확장, `#gk-strict-mode` 의미·라벨 일치, 타임아웃 옵션 잠금(`timedOut`) 및 Stage 1–4 실시간 수치 카드 노출.
  2. `math.js` `diagnoseBayesRun()` `trap` 단서 단일 판정(`countedTrapOver`) 교정 및 `calculateSM2()` 조기 복습 EF 동결 + 3.0 상한.
  3. `fix_v31_citations.py` 5쌍 `et al.` 중복·2건 복수연도 키 제거 및 6종 이론 모형 `[P]` 정렬 (`604` SSOT 항목, `ALL CHECKS PASSED`).
  4. `store.js` `blindSpotsMissed` 통일, `dateStr` 정규화, `palaces`/`unlockedStages` 백업 방어; `memoryFeynman.js` 30/15자 가드; `dashboard.js` `#bio-date-input` 및 병렬 경고; `bible/ch01·10·20·24·25·27.md` 퇴고.

### [Round 5] v3.3 감사 — 91 / 100 (`19 / 18 / 17 / 19 / 18`)
- **[인지과학자 — 19/20]:** `DYN-1-k-4` PPV와 `diagnoseBayesRun()` `trap` 결함이 완전 해소되었으나, `fermiLab.js` `updateLivePreviewOnly()` 편집 핸들러에 구표기 `(90% 구간: ...)`가 누락 잔존하고, `citations.json`에 저자 도치 중복 1쌍(`Kahneman & Tversky, 1971` vs `Tversky & Kahneman, 1971`) 및 `Lowenstein(2000)`/`Luhmann(1997)`/`Arthur(1989)`/`Lindley(1956)` 등급 경계 잔존, 제17장 말미 Brier 4구간(`0.181–0.200` 누락) 및 Step 1 기저율 수렴 노이즈 오분류, Pre/Post 델타 `quick`/`full` 혼합 문제 지적.
- **[실전 폴리매스 전략가 — 18/20]:** `evaluatePracticalGates()`가 `fermiLogs`에서 `!f.hintUsed`를 먼저 필터링한 뒤 `firstByKey()`를 호출해 **힌트 열람→정답 확인→무힌트 재제출 스포일러 우회**가 가능하고, 생애 첫 시도 전체 평균이 초반 실수로 인해 영구 봉쇄되는 문제 발견. 또한 `generateDynamicVariantQuestions()`의 `(k*2)%4` 등 5개 배열이 절반만 순환하고 파인만 3쌍 간 동일 문장 복붙을 차단하지 못함.
- **[시니어 소프트웨어 아키텍트 — 18/20]:** 시험 도중 서브탭 전환 후 복귀 시 `startQuestionTimer()`가 재시작되지 않아 타이머가 영구 동결되고 타임아웃 시에도 `#gk-conf-slider` 조작이 가능한 결함, `#gk-strict-mode` 해제(연습 모드) 시에도 정규 20문항 불합격 장 회귀 및 `[실전 요건 미달]` 백로그가 발동하는 결함, `addBacklogItem()` 기존 항목 저장 누락·`importFullBackup()` `patchOverlays` 내부 스키마 미검증·미래 일자 `bio-date-input` 허용 적발.

---

### [Round 6 · 최종 합격] v3.4 감사 — **94 / 100 (`19 / 19 / 18 / 19 / 19`)**
- **v3.3 → v3.4 핵심 교정 완료 내역:**
  1. **자가진화·게이트키퍼 무결성 (`evolution.js`, `store.js`):** `evaluatePracticalGates()`의 `firstByKey()` 선행 필터로 페르미 힌트 우회 원천 차단 및 고유 ID 기준 최근 5건(`slice(-5)`) 롤링 윈도우 도입; `logGatekeeperAttempt()`와 판정 카드에서 `strictGateMode === false` 연습 모드(`PRACTICE PASS`/`PRACTICE FAIL`)의 승급·강제 회귀·백로그 오염 완전 격리; `#gk-delta-panel` `(stage, mode)` 분리; 서브탭 복귀 시 `remainingSec` 보존 및 타이머 재개; `#gk-conf-slider` 타임아웃 비활성 잠금; `generateDynamicVariantQuestions()` 5개 짝수 보폭 교정 + Stage 4 `memoCtx` 도입으로 전 4단계 `16/16` 고유 변형 완결; `SAMPLE_PATCH` `v3.5` 상향.
  2. **백업·날짜·데이터 안전성 (`store.js`, `dashboard.js`):** `importFullBackup()`에 알 수 없는 오버레이 키 거부 및 비어 있지 않은 `patchOverlays` 전체에 대한 `validatePatchPayload()` 사전 검증 추가(상태 변경 전 차단); `addBacklogItem()` 중복 갱신 분기에 `this._save()` 추가; `logBioSession()` 실달력 검증 + 미래 날짜 오늘 상한(clamping) 및 `#bio-date-input` `max` 속성 적용.
  3. **인지과학·수리·UI 정밀도 (`math.js`, `fermiLab.js`, `memoryFeynman.js`, `ch12·14·17·20.md`, `validate_all.mjs`):** `diagnoseBayesRun()` Step 1 `movingTowardPrior` 예외 추가; `fermiLab.js` `updateLivePreviewOnly()` `(최악·최선 구간 Interval Bounds:` 통일; `memoryFeynman.js` 공백·구두점 정규화(`normText`) 기반 핵심≠10살 및 레드팀 3쌍 간 중복 차단; `ch17.md` 4구간(`≤0.160 우수 · ≤0.180 합격 · 0.181–0.200 주의 · >0.200 재훈련`) 정합; `Kahneman & Tversky, 1971` 제거 및 `validate_all.mjs` 2저자 어순 역전 자동 감지기 탑재 (`603` SSOT, `ALL CHECKS PASSED`).
- **실측 정량 검증 기록 (`v3.4`):**
  - `node scripts/validate_all.mjs`: `ALL CHECKS PASSED` (28장 총 364,850자, 모델 100, 케이스 40, 베이즈 30, 페르미 40, 파인만 30, 관문 80, SSOT 603).
  - `node scripts/test_core_math.mjs`: `CORE MATH & VALIDATOR UNIT TESTS PASSED`.
  - `python3 scripts/qa_e2e.py`: **`E2E QA PASSED | console_errors=0 | page_errors=0 | tests=20/20_PASS | assertions=336`** (HTTP + `standalone.html` `file://` 양 모드).
  - 인쇄용 HTML Playwright QA: **`PRINT_HTML_QA | toc=28 | h2s=31 | texLeaks=0 | consoleErrors=0 | pageErrors=0`**.
- **`v3.4` 감사관 판정 및 향후 과제 (`scratch/audit_v3_4.json`):**
  - **[인지과학자 — 19/20]:** v3.3의 3대 결함(페르미 실시간 표기, 2저자 도치·등급 경계, 제17장 Brier 4구간·Step 1 수렴·Pre/Post 모드 분리) 전량 해소 확인. 잔여 미세 과제: `computeFermiSensitivity()` 뺄셈 체인 비양수 출력 폴백 보정, `Hesse(1966)`·`Kauffman(1993)`/`Popper(1934/1959)` SSOT 정리 및 `ch01.md` 'v3.3' 잔존 표기 정정, 베이즈 Step 1 강신호 단서 `movingTowardPrior` 귀인 분리.
  - **[실전 폴리매스 전략가 — 19/20]:** 페르미 힌트 우회 차단, 최근 5건 롤링 게이트, 전 단계 16/16 동적 문항, 파인만 정규화 중복 차단을 높이 평가. 잔여 과제: Stage 2 실전 관문에 `c.blindMode !== false` 필터 추가, `buildUpgradePrompt()` JSON 템플릿에 `cases·bayes·fermi·benchmark` 필수 키 스키마 예시 수록, 파인만 1단계 원문 복붙 차단 및 Stage별 동적 문항 비중 확대(6~8문항).
  - **[시니어 소프트웨어 아키텍트 — 19/20]:** v3.3의 3대 아키텍처 결함 전수 해결 및 20/20 E2E(336 어설션) 통과 확인. 잔여 과제: `patchValidator.js` `fermi.pitfalls` 배열 검증 및 `fermiLab.js` `(active.pitfalls || [])` 널 가드(`high`), 시험 중 서브탭 전환 시 `expiresAt` 기반 wall-clock 타이머 유지, `importFullBackup()` 내 `customPassages`·`palaces`·`patchSnapshots` 내부 검증 및 `bibleChapters` 병합 시 `part` 메타데이터 보존, `dashboard.js` SM-2 직접 이동 연동.
  - → 위 9대 개선 항목과 즉시 적용 가능한 `starter_patch_v3_5`는 [`NEXT_EVOLUTION_BLUEPRINT.json`](./NEXT_EVOLUTION_BLUEPRINT.json) 및 [`NEXT_ITERATION_PROMPT.md`](./NEXT_ITERATION_PROMPT.md)에 구체적으로 계승하였다.
