# FitMe

내 사진(선택)으로 만든 실사 아바타에 **내 옷장의 실제 옷**을 입혀, 그날 날씨와 자리에 맞는 코디 3개를 추천하고 친구 의견까지 받는 반응형 웹 서비스. Team-Zero 캡스톤 프로젝트.

- **주 사용자:** 20대 초중반 대학생(취업준비생 포함)
- **지금 단계:** 프론트엔드 · 백엔드 구현과 배포(Vercel + AWS EC2 · RDS) 완료, 다듬는 중
- **원칙:** 사진 품질 확인은 브라우저 안에서만 하고 원본은 저장하지 않는다. 코디 추천은 LLM 없이 규칙과 점수로 한다. 실사 아바타와 입혀 보기만 외부 이미지 AI(FASHN)를 쓰고, 사진은 동의한 경우에만 보낸다

## 문서

| 무엇 | 어디 | 내용 |
|---|---|---|
| 요구사항 (기준) | [docs/PRD_v5.html](docs/PRD_v5.html) | 문제 · 사용자 · 화면 정의 · 기능 / 비기능 요구사항 · 데이터 · 일정 · KPI · 역할 |
| 판 기록 | [docs/PRD_history.md](docs/PRD_history.md) | PRD · 린캔버스 판마다 날짜 · 커밋 · 바뀐 점 |
| 설계 근거 | [docs/design/](docs/design/README.md) | 주제별로 무엇을 왜 그렇게 정했는지 |
| 구조 설계 | [docs/02-design/features/fit-me-mvp.design.md](docs/02-design/features/fit-me-mvp.design.md) | 모듈 · ERD · API · 화면 경로 · 환경 변수 |
| 구현 계획 | [docs/01-plan/features/fit-me-mvp.plan.md](docs/01-plan/features/fit-me-mvp.plan.md) | 단계별 계획 |
| 다이어그램 | [docs/diagrams/](docs/diagrams/) | 사용자 흐름 `user-flow.mermaid`, 시스템 구성 `system-component_v2.mermaid` |
| 용어집 | [docs/glossary.md](docs/glossary.md) | 문서 · 화면 · 코드에서 같은 말 쓰기 |
| 설문 | [docs/survey.md](docs/survey.md) | 사용자 설문 문항과 결과 |
| 린캔버스 | [FitMe 린캔버스_v2.html](FitMe%20%EB%A6%B0%EC%BA%94%EB%B2%84%EC%8A%A4_v2.html) | 문제 · 고객 · 가치 · 수익 · 지표 |
| 화면 설계 | 팀 UI 설계 문서(Claude 아티팩트 "FitMe UI") | 와이어프레임과 화면 규칙 |
| 팀 규칙 | [docs/conventions/team-conventions.md](docs/conventions/team-conventions.md) | 브랜치 · 커밋 · PR 규칙 |

우선순위: 팀 UI 설계 문서 = `docs/design/` > PRD > 구현. 구현이 문서와 다르면 이슈로 고친다.

## 실행

백엔드(PostgreSQL은 Docker로 자동 기동). 실사 아바타 · 입혀 보기를 쓰려면 `backend/.env`에 `FASHN_API_KEY`를 둔다. 없으면 가짜 피팅 모드로 켜지고, 개발 화면 맨 위에 "가짜 피팅 모드"가 뜬다.

```bash
cd backend
./mvnw spring-boot:run
```

프론트엔드(`/api`를 `localhost:8080`으로 넘긴다):

```bash
cd frontend
npm install
npm run dev
```

백엔드 없이 화면만 보려면 가짜 API로 켠다. 테스트 계정은 [frontend/README.md](frontend/README.md).

```bash
cd frontend
VITE_API_MOCK=true npm run dev
```

## 구성

```
frontend/   React 19 · Vite · React Router · TanStack Query · MediaPipe(브라우저 사진 확인)
backend/    Spring Boot 모듈형 모놀리스 + PostgreSQL · FASHN 연동
docs/       PRD · 설계 근거 · 구조 설계 · 다이어그램 · 설문
```
