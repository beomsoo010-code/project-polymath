# PROJECT POLYMATH — 전방위 인지 개조 바이블 & 자가 진화형 사고 훈련 OS

유료 API 과금 없이 100% 브라우저 로컬(`ES Modules` + `localStorage` + `Service Worker` 오프라인 캐시)에서 작동하는 **Mobile-First PWA 사고 훈련 OS**와 **출판급 한국어 A4 PDF 전집**입니다.

---

## 1. 바로 실행하기 (스마트폰 / PC)

- **웹 앱(Mobile PWA) 바로 열기**: https://beomsoo010-code.github.io/project-polymath/
- **오프라인 단일 HTML 백업**: https://beomsoo010-code.github.io/project-polymath/standalone.html

### 스마트폰 앱처럼 설치하기 (홈 화면에 추가)

#### iPhone (Safari)
1. **Safari**로 `https://beomsoo010-code.github.io/project-polymath/` 열기
2. 하단 **공유(□↑)** 아이콘 탭 → **홈 화면에 추가** 선택 → 완료

#### Android / Galaxy (Chrome / 삼성 인터넷)
1. **Chrome** 또는 **삼성 인터넷**으로 `https://beomsoo010-code.github.io/project-polymath/` 열기
2. 우측 상단 **메뉴(⋮)** 또는 설치 배너에서 **앱 설치** / **홈 화면에 추가** 선택 → 완료

> 설치 후에는 주소창 없는 풀스크린 앱으로 실행되며, Service Worker(`sw.js`) 오프라인 캐시를 통해 비행기/지하철에서도 훈련 기록(`localStorage`)과 전체 문제 은행을 계속 사용할 수 있습니다.

---

## 2. PDF / 인쇄판 바로 보기 및 다운로드

| 파일 | 구성 | 링크 |
|---|---|---|
| **통합 완전판 PDF (228쪽)** | 대백과 7부 28장 + 멘탈모델 100 · 사례 40 · 베이즈 30 · 페르미 40 · 파인만 30 · 레드팀 감사록 부록 | [PROJECT_POLYMATH_COMPLETE_EDITION.pdf](https://beomsoo010-code.github.io/project-polymath/PROJECT_POLYMATH_COMPLETE_EDITION.pdf) |
| **바이블 단행본 PDF (191쪽)** | 7부 28장 1년 4단계 커리큘럼 전집 | [POLYMATH_BIBLE_ONLY.pdf](https://beomsoo010-code.github.io/project-polymath/POLYMATH_BIBLE_ONLY.pdf) |
| **브라우저 인쇄용 HTML** | 인쇄 및 웹 뷰어용 본문 | [POLYMATH_BIBLE_PRINT.html](https://beomsoo010-code.github.io/project-polymath/POLYMATH_BIBLE_PRINT.html) |

---

## 3. 내장 커리큘럼 & 훈련 엔진 구성

- **출판급 바이블**: 7부 28장(총 365일 4단계 커리큘럼) + 1차·2차 검증 게이트
- **엔진 1 — 100대 멘탈 모델 & 실전 복합 사례 40선**: Canvas 노드 그래프, 2핑거 핀치 줌·터치 탐색, 다중 모델 조합·파급효과 설계·맹점 대조
- **엔진 2 — 베이즈 확률 업데이트 & 초예측 도장 (30세트)**: 단계별 신호·노이즈 반영 및 자동 `Brier Score` 진단
- **엔진 3 — 페르미 추정 & 제1원리 분해 랩 (40세트)**: `A × B ÷ C` 변수 트리 설계 및 자릿수 오차 진단
- **엔진 4 — 기억의 궁전 설계기 & 파인만 4단계 역검증 (30선)**: 터치 거점(Loci) 배치, 역순·무작위 인출, `SM-2` 간격 반복 스케줄링
- **엔진 5 — 365일 의식적 연습 관제 대시보드**: 일간 루틴, `Brier Score` 추이, 편중도 추적, 백업/복원(`localStorage`)
- **엔진 6 — 자가 검증 & 진화 루프**: 블라인드 벤치마크 80문항 승급 게이트, Gap Tracker, JSON Knowledge Patcher(검증·병합·롤백), AI 업그레이드 프롬프트 자동 생성기

### 매일 30분 입문 루틴 (Day 1 시작법)
1. **10분 — 바이블 1절 정독**: 대백과 리더에서 해당 장의 `① 사고 결함` → `② 천재의 회로` 읽기 (모바일 `A− / A+` 글자 조절 및 목차 서랍 지원)
2. **10분 — 핵심 훈련 1문제**: 베이즈 예측 1세트 또는 페르미/복합 사례 1문제 풀이 (초기에는 가이드 힌트와 모범 답안 비교 중심)
3. **10분 — 파인만 변환 & 간격 복습**: 오늘 배운 개념 1개를 10살에게 설명하듯 3문장으로 압축 후 `SM-2` 복습 큐 등록

---

## 4. 함께 포함된 설계·감사 문서

- [ARCHITECTURE_AUDIT.md](./ARCHITECTURE_AUDIT.md) — 7대 도메인 리서치 및 유사과학 레드팀 폐기 사유서
- [POLYMATH_BIBLE.md](./POLYMATH_BIBLE.md) — 바이블 마크다운 원문
- [SELF_AUDIT_LOG.md](./SELF_AUDIT_LOG.md) — 3회전 정량 자가 검증 감사 기록 (`v3.4` 기준 `94/100`)
- [NEXT_EVOLUTION_BLUEPRINT.json](./NEXT_EVOLUTION_BLUEPRINT.json) / [NEXT_ITERATION_PROMPT.md](./NEXT_ITERATION_PROMPT.md) — 차기 버전 진화 청사진
