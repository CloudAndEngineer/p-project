# FitMe

내 사진(선택)으로 만든 아바타에 **내 옷장의 실제 옷**을 입혀, 그날 날씨와 자리에 맞는 코디 3개를 추천하고 친구 의견까지 받는 반응형 웹 서비스. Team-Zero 캡스톤 프로젝트.

- **주 사용자:** 20대 초중반 대학생(취업준비생 포함)
- **지금 단계 (2026-12-12):** 화면 구현(가짜 API, PR #23) · 설문(66명) 완료, 백엔드 전
- **원칙:** 사진은 브라우저 안에서만 분석하고 저장하지 않는다. MVP는 LLM · 외부 이미지 AI 없이 규칙과 점수로 추천한다

## 문서

| 무엇 | 어디 | 내용 |
|---|---|---|
| 요구사항 (기준) | [docs/PRD_v5.html](docs/PRD_v5.html) | 12장 형식 PRD: 문제 · 사용자 · 화면 정의 · 기능 / 비기능 요구사항 · 데이터 · 일정 · KPI · 역할 |
| 판 기록 | [docs/PRD_history.md](docs/PRD_history.md) | PRD · 린캔버스 판마다 날짜 · 커밋 · 바뀐 점. 지난 판 보는 법 |
| 설계 근거 | [docs/design/](docs/design/README.md) | 주제별로 무엇을 왜 그렇게 정했는지. v4 → v5 변경은 [changes-v4-to-v5.md](docs/archive/changes-v4-to-v5.md) |
| 구조 설계 | [docs/02-design/features/fit-me-mvp.design.md](docs/02-design/features/fit-me-mvp.design.md) | 모듈 · ERD · API (아직 PRD v4 기준, ERD 브랜치에서 v5로 다시 씀) |
| 구현 계획 | [docs/01-plan/features/fit-me-mvp.plan.md](docs/01-plan/features/fit-me-mvp.plan.md) | 단계별 계획 (아직 PRD v4 기준, ERD 브랜치에서 v5로 다시 씀) |
| 다이어그램 | [docs/diagrams/](docs/diagrams/) | 사용자 흐름 `user-flow.mermaid`, 시스템 구성 `system-component_v2.mermaid` |
| 용어집 | [docs/glossary.md](docs/glossary.md) | 문서 · 화면 · 코드에서 같은 말 쓰기 |
| 설문 | [docs/survey.md](docs/survey.md) | 사용자 설문 문항과 결과 |
| 린캔버스 | [FitMe 린캔버스_v2.html](FitMe%20%EB%A6%B0%EC%BA%94%EB%B2%84%EC%8A%A4_v2.html) | 문제 · 고객 · 가치 · 수익 · 지표 |
| 화면 설계 | 팀 UI 설계 문서(Claude 아티팩트 "FitMe UI") | 와이어프레임과 화면 규칙. `docs/design/`와 같은 결정을 담는다 |
| 팀 규칙 | [docs/conventions/team-conventions.md](docs/conventions/team-conventions.md) | 브랜치 · 커밋 · PR 규칙 |

우선순위: 팀 UI 설계 문서 = `docs/design/` > PRD > 구현. 구현이 문서와 다르면 이슈로 고친다.

## 실행

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173, 가짜 API로 동작
```

가짜 API · 테스트 계정 · 백엔드 연결은 [frontend/README.md](frontend/README.md).

## 구성

```
frontend/   React 19 · Vite · React Router · TanStack Query · MediaPipe(브라우저) · SVG 아바타 렌더러
docs/       PRD · 설계 근거 · 구조 설계 · 다이어그램 · 설문
backend/    Spring Boot 모듈형 모놀리스 + PostgreSQL (예정)
```
