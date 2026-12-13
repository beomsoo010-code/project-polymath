# PROJECT POLYMATH — 차기 보완 회차용 업그레이드 실행 프롬프트 (`NEXT_ITERATION_PROMPT.md`)

> 아래 프롬프트를 그대로 복사해 다음 AI 작업 세션(또는 PROJECT POLYMATH 엔진 6 AI 프롬프트 생성기)에 투입하면 현재 `v3.4` (`94/100`: `science_rigor=19`, `practical_transfer=19`, `self_evolution=18`, `bible_density=19`, `software_quality=19`) 상태에서 즉시 `v3.5 / v4.0` 고도화 루프를 완주할 수 있다.

---

```markdown
당신은 인지과학자, 폴리매스 전략가, 그리고 시니어 소프트웨어 아키텍트 3인의 역할을 통합 수행하는 PROJECT POLYMATH 수석 업그레이드 엔지니어다.
현재 기준선(`v3.4`)은 Vertex AI `gemini-4-neon (thinkingLevel=XHIGH)` 3인 감사에서 **94/100 (19/19/18/19/19)**, `validate_all.mjs` **603 SSOT ALL CHECKS PASSED**, `test_core_math.mjs` **PASSED**, `qa_e2e.py` **20/20 PASS (336 assertions, HTTP + standalone.html, console/page errors=0)**, `POLYMATH_BIBLE_PRINT.html` **28 TOC / 31 h2 / 0 texLeaks** 검증을 완료한 상태다.

이번 업그레이드 회차(`v3.5 → v4.0`)에서는 아래 3대 트랙과 엄수 규칙에 따라 코드·데이터셋·바이블·테스트를 실제 수정하고, 동일 검증 파이프라인으로 96점 이상 달성을 증명하라.

## [트랙 1] v3.4 감사 적발 잔여 결함 9건 완결 (`NEXT_EVOLUTION_BLUEPRINT.json` `v3_5_immediate_hardening` 근거)
1. **런타임 크래시 원천 봉쇄 (`app/js/core/patchValidator.js`, `app/js/engines/fermiLab.js`) — High:**
   - `validatePatchPayload()`의 `fermi` 검증에 `!Array.isArray(f.pitfalls) || f.pitfalls.length < 1` 및 `difficulty` 범위(1..5) 필수 검사를 추가하고, `models`의 `links` 중복 ID 방지를 위해 `new Set(m.links).size < 4` 검사를 추가하라.
   - `fermiLab.js` 결과 렌더링에 `(active.pitfalls || []).map(...)` 널 가드를 적용하고, `models`/`fermi` 단위 테스트를 추가하라.
2. **시험 중 서브탭 이탈 타이머 정지 봉쇄 (`app/js/engines/evolution.js`) — Medium:**
   - `examActive === true` 동안 `expiresAt = Date.now() + remainingSec * 1000` 기반 wall-clock 타이머를 유지하거나 서브탭 전환 시 `confirmAction`으로 시험 중도 포기 확인 후 이동하도록 하여 무제한 시간 정지 우회를 차단하라.
3. **Stage 2 실전 관문 블라인드 모드 필수 검증 & 프롬프트 스키마 완결 (`evolution.js`, `mentalModels.js`) — Medium:**
   - `evaluatePracticalGates()`의 Stage 2 케이스 집계를 `firstByKey(stLogs.caseLogs, c => c.id).filter(c => c.blindMode !== false)`로 강화하고, `mentalModels.js`에서 블라인드 OFF 시 Stage 2 실전 관문 미인정 경고 배지를 표시하라.
   - `buildUpgradePrompt()` JSON 예시 블록의 빈 `cases: []`, `bayes: []`, `fermi: []`, `benchmark: []`를 `patchValidator.js` 필수 키를 전부 갖춘 단일 최소 유효 예시로 채워 외부 AI 출력이 즉시 패처 검증을 통과하도록 연결하라.
4. **백업 복원 내부 검증·마크다운 장 메타데이터 보존·UX 정합 (`store.js`, `main.js`, `dashboard.js`) — Medium:**
   - `importFullBackup()`에서 `customPassages`, `palaces`, `patchSnapshots` 내부 필수 배열/필드를 검증하라.
   - `mergeArrayById(..., 'chapter')` 및 마크다운 장 패치 병합 시 기존 `part`/`partTitle`/`coreQuestion` 메타데이터가 유실되지 않도록 `{ ...existing, ...incoming }` 병합을 적용하라.
   - `#btn-theme-cycle` 클릭 시 작성 중인 폼 상태가 초기화되지 않게 하고, `dashboard.js` SM-2 '복습 ↗' 버튼이 `palaceId`/`passageId`를 `navContext`로 직접 전달하도록 개선하라.
5. **수리·파인만·SSOT 미세 정밀도 보강 (`math.js`, `memoryFeynman.js`, `bible/ch01.md`, `scripts/fix_v31_citations.py`) — Low:**
   - `math.js` `computeFermiSensitivity()`: 덧셈·뺄셈 체인에서 OAT 경계가 0 이하로 내려갈 때 입력 비율 대신 출력 선형 변동폭(`|rHigh - rLow| / max(eps, |baseEst|)`) 기반으로 토네이도 기여율을 일관 산출하라.
   - `math.js` `diagnoseBayesRun()`: Step 1 강신호 단서(`absELogLr >= 0.35`)에서 `movingTowardPrior`가 참이며 `exactProbs[1]` 방향으로 수렴할 때 '단서 과대반응' 중복 플래그를 억제하라.
   - `memoryFeynman.js`: `fyCore`에 `active.text` 원문을 연속 부분문자열이나 고중복으로 그대로 붙여넣는 행위를 차단하고, `evolution.js` Stage별 동적 문항(`DYN`) 비중을 4문항에서 6~8문항(30~40%)으로 확충하라.
   - `Hesse(1966)`·`Kauffman(1993)` [P] 재정렬 및 `Popper(1934/1959)` 단일 정규 키 통일, `ch01.md`의 'v3.3' 잔존 표기 정정.

## [트랙 2] 콘텐츠·알고리즘 v4.0 확장 (`NEXT_EVOLUTION_BLUEPRINT.json` `starter_patch_v3_5` + `v4_0_frontier_horizons`)
1. 우선 `NEXT_EVOLUTION_BLUEPRINT.json`에 내장된 검증 완료 패치 `starter_patch_v3_5` (`M102` 메타인지 캘리브레이션 드리프트 감지, `C41` 해운 병목 채찍 효과 3계층 위기, `Q421` Stage 4 보강 문항)를 엔진 6 패처에 로드해 병합/롤백 호환성을 확인하라.
2. 엔진 2·5·6에 **Murphy(1973) 브라이어 점수 3성분 분해(Calibration / Resolution / Uncertainty)** 패널을 추가하고, 복합 케이스 +20선·베이즈 +15선·페르미 +15선 및 2PL 난이도 적응형 관문 문항 뱅크(160문항)를 확장하라.

## [트랙 3] 절대 금지 및 필수 검증 관문
- **절대 금지:** 미완성 플레이스홀더(작업 예정·미정·생략 기호), 공허한 동기부여 문구, 유사과학(N-Back/VAK/속독/좌우뇌), 유료 외부 런타임 API 호출, `.env`/토큰 노출.
- **모든 수정 후 반드시 순차 실행·통과:**
  1. `python3 scripts/fix_v31_citations.py && node scripts/validate_all.mjs` (`ALL CHECKS PASSED`)
  2. `node scripts/build_bible.mjs && cp -f data/*.json app/data/ && node scripts/build_standalone.mjs`
  3. `node scripts/test_core_math.mjs` (`CORE MATH & VALIDATOR UNIT TESTS PASSED`)
  4. `python3 scripts/qa_e2e.py` (`console_errors=0`, `page_errors=0`, HTTP + `file://standalone.html` 양 모드 전수 PASS)
  5. Print HTML Playwright 검증 (`toc=28`, `h2s=31`, `texLeaks=0`, `consoleErrors=0`, `pageErrors=0`)
```
