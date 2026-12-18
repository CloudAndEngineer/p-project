# fit-me-mvp Design Document

> **PRD v5(2026-12-15)를 따르는 구조 설계 문서다.** 요구사항의 단일 기준은 [PRD v5](../../PRD_v5.html)이고, 이 문서는 그 요구사항을 모듈 · 데이터 · API · 화면 연결로 옮긴다. PRD와 이 문서가 다르면 PRD가 맞고 이 문서를 고친다. 구현(`backend/` · `frontend/`)이 이 문서와 다른 곳은 "구현과 다름(이슈로 고침)"으로 적고 GitHub 이슈로 고친다. v4에서 바뀐 점은 [v4 → v5 변경 기록](../../design/changes-v4-to-v5.md)에 있다.

> **2026-12-16 확정:** MVP 아바타를 실사 내 모델(FASHN)로 바꾸고 2D 부품 조립 · 옷 템플릿 · 메시 렌더러를 뺀다. 옷은 FASHN 입혀 보기로만 입히고, 빠르게 넣은 옷은 견본 옷 사진(색 바꾸기)을 입힌다. C3는 BEST만 자동으로 입힌다(PRD 5-1 · 5-2). 이 문서에서 2D를 전제로 한 줄 중 결정에 걸리는 줄은 함께 고쳤고, 나머지(테이블 · API 세부 등)는 PRD 5-2가 정해지면 고친다.

> **Summary**: PRD v5 기준 소프트웨어 구조 설계. 기술 스택, 시스템 · 모듈 · 배포 그림, 모듈 사이 통신, 데이터 흐름(가상 피팅 포함), ERD와 테이블 명세, API, 화면 목록, 오류 · 보안 · 테스트 계획을 정한다.
>
> **Project**: Fit Me (Team-Zero)
> **Version**: 0.4.0 (백엔드 초안 구현 중)
> **Author**: CloudAndEngineer
> **Date**: 2026-12-15
> **Status**: Draft
> **Planning Doc**: [fit-me-mvp.plan.md](../../01-plan/features/fit-me-mvp.plan.md)
> **Requirements baseline**: `docs/PRD_v5.html` (2026-12-15, 단일 기준). 부딪히면 PRD v5 → 이 문서 → Plan 순서로 따른다. 결정을 바꿀 때는 PRD를 먼저 고친다.

### 표기

PRD 표기를 그대로 쓴다.

- **확정**: PRD 또는 팀이 정한 것
- **제안**: 팀 승인 대기. 이 문서에서 처음 고른 안도 제안이다
- **구현 검토 · Post-MVP**: MVP에서 만들지 않는다(PRD 부록 B)
- **검증 후 확정**: M0 기술 검증 결과로 바뀔 수 있는 것
- **구현**: 이 브랜치의 코드에 이미 있는 것. **계획**: 문서에만 있고 코드가 없는 것
- **구현과 다름(이슈로 고침)**: PRD · 이 문서와 코드가 다른 곳. PRD가 맞다
- `F-xx`, `N-xx`: PRD 8-3 기능 요구사항 · 8-4 비기능 요구사항 번호. 화면 ID(1-1, R0, C3, A-1 …)는 PRD 7장

### Pipeline References

| Phase | Document | Status |
|-------|----------|--------|
| Phase 1 | 스키마 · 용어: [glossary.md](../../glossary.md), 이 문서 3장, [ERD.drawio](../../ERD.drawio) | ✅ v5 |
| Phase 2 | 협업 컨벤션: [team-conventions.md](../../conventions/team-conventions.md). 코드 컨벤션은 이 문서 10장 | 일부 |
| Phase 3 | 화면: 팀 UI 설계 문서(아티팩트 "FitMe UI") · PRD 7장 · `frontend/`(가짜 API, PR #23) | ✅ 화면 구현 |
| Phase 4 | API 명세: 이 문서 4장 · `backend/` | 🔶 백엔드 초안 |

---

## Context Anchor

> PRD v5 1~4장 · 10장에서 옮겼다.

| Key | Value |
|-----|-------|
| **WHY** | 대학생은 옷 고를 때 색 조합(45.5%)과 체형(43.9%)에서 가장 막힌다. 기존 추천은 실제 옷과 동떨어진 추상 코디이고(교수님 피드백), 체형을 반영하는 가상 피팅은 얼굴 · 전신 사진을 요구하는데 사진을 낼 수 있는 사람은 15.2% · 13.6%뿐이다 |
| **WHO** | 20대 초중반 대학생(취업준비생 포함). 소유자(로그인, 아바타 · 옷장 · 코디), 방문자(공유 링크, 로그인 없이 투표 · 한마디), 운영자(관리자 화면 A-1) |
| **RISK** | 휴대폰 MediaPipe 속도(M0), 옷장 최소 조건을 못 채워 코디 3개를 못 만듦, FASHN 비용 · 대기(15~45초) · Preview 모델 변경, 사진 해외 전송 동의와 개인정보 처리방침, KPI 목표값이 근거 없는 임의값 |
| **SUCCESS** | 같은 입력에 같은 코디 3개와 BEST(F-07), 규칙 FIXTURE 100% 통과, 코디 탭 전환 0.5초 이내(N-02), 동의 없는 참조 사진 요청 0건(N-01), 방문자 권한 위반 0건(N-03), 관리자 화면 숫자 = 이벤트 로그 집계(F-14) |
| **SCOPE** | M0 기술 검증 → M1 계정 · 아바타 · 이벤트 로그 → M2 옷장(빠르게 넣기 · 사진) → M3 코디 준비 · 추천 · 결과 · 저장 → M4 공유 · 투표 → M4-b 실사 내 모델 · 입혀 보기 → M5 구매 고민 · 관리자 · 마무리 |

---

## 1. Overview

### 1.1 Design Goals

1. **결정성**: 같은 옷장 · 같은 입력 · 같은 날씨면 같은 코디 3개와 BEST가 나온다(F-07). 추천은 규칙과 87점 점수로 하고 LLM을 쓰지 않는다(PRD 5장). 2D 아바타도 부품 조립이라 같은 값이면 같은 그림이다. 실사 내 모델 · 입혀 보기(PRD 5-1)는 생성형이라 매번 조금 다르다. 그래서 추천 계산과 떼어 놓고, 결과를 "보여 주기"에만 쓴다. (확정 (2026-12-16): 2D 아바타를 빼도 추천 계산은 칩 값 · 규칙 그대로라 결정성은 유지된다. 보이는 아바타만 생성형이 된다.)
2. **브라우저에서 그리기** (확정 (2026-12-16): 이 원칙은 빠진다. 아바타 · 착장은 FASHN이 만든 사진이고, 서버가 결과 사진을 저장한다. 탭 전환 0.5초는 이미 입혀 본 탭 기준, PRD 5-2 #1): 2D 아바타와 착장은 브라우저가 SVG 부품으로 조립한다. 서버는 그림이 아니라 "무엇을 입혔는지"만 저장한다. 코디 탭 전환 0.5초(N-02)를 네트워크와 무관하게 지킨다.
3. **사진은 최소로 보낸다**: 얼굴 · 전신 · 옷 사진 분석은 브라우저(MediaPipe) 안에서 끝난다. 서버로 가는 이미지는 (가) 브라우저가 잘라 낸 옷 PNG, (나) 갖고 싶은 옷 상품 사진, (다) 입혀 보기용으로 외부 전송에 동의한 사람 사진(PRD 5-1 표대로)뿐이다.
4. **외부 서비스는 포트 뒤에**: 날씨(Open-Meteo), 외부 이미지 AI(FASHN), 이미지 저장소는 백엔드의 포트 뒤에 둔다. 제공자를 바꿔도 어댑터만 바꾼다. FASHN 키가 없으면 가짜 제공자로 돈다.
5. **팀 규모에 맞는 운영**: 실행할 서버는 API 서버 하나와 DB 하나다. 큐 서버 · AI 서버를 두지 않는다. 오래 걸리는 일은 DB 작업 표(`ai_job`)와 화면의 폴링으로 처리한다.
6. **기계가 세는 숫자**: 화면 열기와 핵심 동작을 같은 DB의 이벤트 로그에 남기고(F-13), 관리자 화면이 집계한다(F-14). 외부 분석 도구로 보내지 않는다.

### 1.2 Design Principles

- **모듈형 모놀리스**: 백엔드는 하나의 Spring Boot 앱이고 기능 모듈별 패키지로 나눈다(2.3-2). 모듈 경계는 Spring Modulith로 검사한다.
- **포트와 어댑터는 경계에만**: 외부 연동(날씨, 가상 피팅, 저장소)에만 포트를 둔다. 내부 기능은 Controller → Service/Store(JdbcClient) 2~3계층으로 단순하게 간다.
- **서버가 권한의 유일한 판정자**: PRD 4-4 권한 표는 백엔드 한 곳(Spring Security 규칙 + 소유자 조건 SQL)에서 검사한다. 프론트엔드의 버튼 숨기기는 편의일 뿐이다.
- **실패해도 추천은 멈추지 않는다**: 예보가 실패하면 평년값, 지역이 없으면 계절 기준으로 내려간다. 입혀 보기가 실패해도 사진 카드 · 코디 결과는 그대로다(2026-12-16 확정으로 2D 아바타는 없다, PRD 5-2 #5).
- **결정은 한 곳에만**: 요구사항은 PRD, 점수 규칙은 [recommendation.md](../../design/recommendation.md), 아바타 값은 [avatar.md](../../design/avatar.md), 옷장은 [wardrobe.md](../../design/wardrobe.md), 결과 · 공유는 [result-sharing.md](../../design/result-sharing.md), 날씨는 [weather.md](../../design/weather.md), 가상 피팅 실측은 [virtual-fitting.md](../../research/virtual-fitting.md). 이 문서는 구조만 다루고 규칙은 링크한다.

---

## 2. Architecture

### 2.0 Architecture Comparison

| Criteria | A: 최소 구성 | B: 서비스 분리 | **C: 실용 균형** |
|----------|:-:|:-:|:-:|
| **구성** | React + Spring Boot 단일 계층 + PostgreSQL. 외부 AI 동기 호출, 이미지는 서버 디스크 | React + Spring Boot + Python AI 서버(가상 피팅 모델 직접 운영) + 메시지 큐 + 헥사고날 계층 | React + Spring Boot 모듈형 모놀리스 + PostgreSQL + 이미지 저장소. 외부 연동만 포트/어댑터, 비동기 작업은 DB 작업 표 + 폴링 |
| **실행할 서버** | 2 (API, DB) | 4 이상 (API, AI, 큐, DB) + GPU | 2 (API, DB) + 저장소 |
| **복잡도** | 낮음 | 높음 | 중간 |
| **유지보수** | 중간 | 높음 | 높음 |
| **작업량** | 적음 | 많음 | 중간 |
| **위험** | 외부 AI 대기(15~45초)가 요청을 묶음 | GPU 비용, 비상업 라이선스 모델, 학생 팀 운영 부담 | 작업 표 폴링 구현이 필요 |

**Selected**: **C. 실용 균형** (2026-12-10 선택, 2026-12-15 가상 피팅으로 다시 확인) — FASHN 호출이 10초~45초라 요청 안에서 기다리면 안 되고(A의 문제), 큐 서버 · AI 서버를 따로 운영할 규모는 아니다(B의 문제). `ai_job` 표와 폴링이면 서버를 늘리지 않고 비동기 처리를 한다.

### 2.1 기술 스택

#### 2.1-1. 선정 표

PRD 8-1을 따르고, 구현에서 정해진 버전을 적었다.

| 영역 | 선정 | 상태 | 이유 |
|---|---|---|---|
| 앱 형태 | **반응형 웹 하나**(모바일 390px 우선). 데스크톱은 같은 화면을 가운데 정렬, 768px 이상에서 하단 탭을 위쪽 메뉴로(제안) | 확정 | 설치 없이 공유 링크로 바로 열린다. 앱 하나만 만든다 |
| 프론트엔드 | **React 19 · Vite 8 · React Router 7 · TanStack Query 5 · CSS Modules · oxlint**, JavaScript(JSX) | 확정 (구현) | 입력 단계가 많은 폼과 상태에 따라 다시 그리는 아바타. 서버 데이터 · 폴링은 TanStack Query(`refetchInterval`) |
| 가짜 API | `VITE_API_MOCK`로 켜는 프론트 안의 가짜 API | 확정 (구현) | 백엔드 없이 시연. 백엔드와 같은 계약(4장)을 쓴다 |
| 사진 분석 | **MediaPipe `@mediapipe/tasks-vision`**(Face Landmarker · Pose Landmarker · Image Segmenter · Interactive Segmenter), 브라우저 실행 | 확정 | 분석하는 동안 사진이 기기를 떠나지 않는다. 모델 파일만 처음 한 번 받는다 |
| 2D 렌더러 | 브라우저 **SVG 부품 조립**(`buildAvatarSvg.js`, 2026-12-16에 삭제). 메시 변형 · 명암은 Canvas 2D / WebGL(PixiJS v8 후보) | SVG 확정 · 메시 검증 후 확정. 확정 (2026-12-16): MVP에서 쓰지 않음 | 코디 전환 0.5초를 네트워크와 무관하게 지킨다 |
| 백엔드 | **Spring Boot 4.1 · Java 21 · Maven**, 모듈형 모놀리스(Spring Modulith) | 확정 (구현) | 권한 규칙 · 트랜잭션 삭제 · 입력 검증을 한 앱에서. 서버는 API와 DB 두 개 |
| 백엔드 구성 | Spring Web MVC, Spring Security, Bean Validation, **`JdbcClient`(SQL 직접, JPA 엔티티 없음)**, `RestClient`(Open-Meteo · FASHN), Spring Mail(메일 인증) | 확정 (구현) | 표가 단순하고 집계 SQL이 많아 SQL을 직접 쓴다. `pom.xml`에 data-jpa 스타터가 남아 있지만 엔티티는 없다(`ddl-auto: none`) |
| DB | **PostgreSQL 17** | 확정 | 관계 · CASCADE 삭제 · CHECK · `jsonb` · `text[]` · UUID. 이벤트 로그도 같은 DB에 둔다 |
| DB 마이그레이션 | **Flyway** (`V1__init.sql` ~ `V7__fitting_credits_photo_consent.sql`) | 확정 (구현) | 스키마를 SQL 파일로 판 관리 |
| 개발 DB | `spring-boot-docker-compose` + `backend/compose.yaml`(postgres:17) | 확정 (구현) | `./mvnw spring-boot:run`이면 DB가 같이 뜬다(Docker Desktop 필요). 이 라이브러리는 배포 jar에 들어가지 않으므로, jar만 실행할 때는 `SPRING_DATASOURCE_*`가 있어야 한다(PR #60) |
| 이미지 저장 | 지금(배포 포함): 서버 로컬 디스크(`FITME_STORAGE_DIR`, 배포 EC2는 `/opt/fitme/data/images`), 권한 확인 뒤 `/api/images/{owner}/{file}`로 내려 준다. EC2 t3는 인스턴스 스토어(임시 디스크)를 쓸 수 없어 루트 볼륨이 자동으로 EBS이므로 서버를 껐다 켜도 이미지가 남는다. **S3 호환 버킷은 쓰지 않는다**(EC2 루트 볼륨(EBS) 용량으로 충분하고, S3 권한 관리 부담을 덜기 위해) | 확정 (2026-12-18 팀 결정). 이전 제안: S3 호환 비공개 버킷 + 만료 주소 | 저장하는 이미지는 잘라 낸 옷 PNG, 상품 사진, 내 모델 1장, 입혀 본 사진(PRD 8-1). 만료 주소가 아닌 것은 구현과 다름(N-04, 이슈로 고침) |
| 비동기 작업 | **DB 작업 표(`ai_job`) + 화면 폴링(1.5초)** | 확정 (구현) | 큐 서버 없이 재시도 · 상태 조회. 가상 피팅은 스케줄러 없이 화면이 물어볼 때 제공자에게 확인한다(2.3-4) |
| 날씨 | **Open-Meteo** 예보(D+0~14, 강수 확률 · 강수량 · 적설) + 평년값(D+15~1년) | 확정 | ADR-001(예보 · 평년 경계 하나). 평년값은 Open-Meteo 과거 자료 직전 10년 일 최고 · 최저의 같은 날짜 평균(PRD 9장, 2026-12-15). 지역을 처음 쓸 때 한 번 받아 `climate_normal`에 둔다 |
| 인증 | **이메일 · 비밀번호 + 메일 인증**, 세션 쿠키(HttpOnly · SameSite=Lax, 14일) + CSRF 쿠키 | 확정 (구현) · 방식은 PRD 제안 | SPA와 API를 같은 도메인으로 두면 쿠키 세션이 JWT보다 단순하다. 소셜 로그인은 없다(V2, 카카오 로그인은 PRD 부록 B) |
| 메일 발송 | **Gmail SMTP**(`smtp.gmail.com:587`, STARTTLS). 발송 전용 Gmail 계정 + 앱 비밀번호, 보내는 주소(`FITME_MAIL_FROM`)는 그 계정 주소. 지금(2026-12-17)은 팀원 학교 Google Workspace 계정을 임시로 쓰고, 출시 전에 발송 전용 계정으로 바꾼다. 메일은 HTML(버튼)과 글자 버전을 함께 보내고(`MailTemplates`), 링크는 `FITME_FRONTEND_URL` 끝의 `/`를 잘라 만든다. 가입 · 재설정 요청 안에서 바로 보내고, 연결 · 읽기 · 쓰기 대기는 5초로 끊는다. 실패해도 요청은 성공으로 두고 [다시 보내기]로 복구한다 | [제안] 2026-12-17 (PRD F-21 · N-15) | 소규모 프로젝트라 무료 Gmail 발송 한도(하루 약 500명)로 충분하고 설정이 가장 쉽다. 팀원 개인 계정은 쓰지 않는다(키 노출 · 인수인계). 도메인을 갖게 되거나 한도를 넘으면 AWS SES 등으로 바꾼다. EC2는 25번 포트를 막으므로 587을 쓴다 |
| LLM | **없음** | 확정 (MVP) | PRD 5장 원칙. 상황은 칩 6개, 보완은 칩만 |
| 외부 이미지 AI | **FASHN API**(`model-create` · `tryon-v1.6` · `tryon-max`), 크레딧 선불. `fitting` 모듈의 `FittingProvider` 포트 뒤, 키가 없으면 가짜 제공자 | 쓰는 곳 확정 · 엔진 제안 | 실사 내 모델 · 입혀 보기(PRD 5-1)에만 쓴다 |
| 테스트 | 백엔드: JUnit 5, Spring Boot Test, **Testcontainers**(PostgreSQL), Spring Modulith 테스트. 프론트: Vitest + React Testing Library(계획). E2E · 성능: **Playwright**(계획) | 제안 | 외부 API 없이 FIXTURE · 가짜 제공자로 전체 흐름을 돌린다 |
| 배포 | 프론트 **Vercel**(`frontend/vercel.json`: `/api/*` → EC2, 그 밖은 `index.html`) · 백엔드 **AWS EC2 1대**(Nginx → Spring Boot jar, systemd `fitme`) · DB **AWS RDS PostgreSQL**(`sslmode=require`). 백엔드는 jar를 만들어 `scp`로 올리고 `systemctl restart fitme` | 구현 (2026-12-17, PR #60 · #63). 이전 제안: 서버 1대 + Docker Compose, GitHub Actions | 브라우저는 Vercel 주소 하나만 보므로 CORS 없이 세션 쿠키 · CSRF가 동작한다. 자동 배포(N-12)와 Vercel → EC2 구간 HTTPS는 아직 없다(12.2) |

#### 2.1-2. 외부 이미지 AI: FASHN (PRD 5-1)

확인된 아바타 값으로 `PersonPrompt`를 만들고, 사진 동의(분석 · 해외 전송 둘 다 필수)가 있을 때만 얼굴·전신 참조를 `model-create` 요청에 넣는다. 동의하지 않으면 참조를 보내지 않는다. FASHN 문서는 두 입력의 조합 품질·추가 요금을 설명하지 않으므로 별도 호출 검증이 필요하다.

| 생성 상황 | FASHN 입력 |
|---|---|
| 사진 없음·분석 미동의·분석 5회 실패 | 확인된 기본·수정값 설명문 |
| 얼굴 사진 외부 전송 동의 | 설명문 + `face_reference` |
| 전신 사진 외부 전송 동의 | 설명문 + `image_reference` |
| 두 사진 모두 동의 | 설명문 + 두 참조 이미지 |
| 하나만 동의 | 설명문 + 동의한 사진 한 장 |

- 얼굴·전신 분석은 브라우저에서 동의를 받고 수행한다. 값을 칩에 제안한 뒤 사용자가 확인·수정한다. 성별·키는 사진에서 추정하지 않고 직접 입력한다. 미입력 성별은 중립이다.
- 사진 품질·분석 실패는 최대 5회 재시도한다. 다섯 번째 실패는 사진 없는 기본값 경로로 이동하며 기본 칩을 수정할 수 있다.
- 키는 추천 점수에서 의류 기장 정보가 있는 경우 약한 적합도 신호로 사용하며, 모델 설명문에서는 대략적인 비율 참고값이다. 정확한 체형·키 재현은 보장하지 않는다.
- 얼굴 참조는 정체성 참고, 전신 참조는 자세·구도와 프롬프트의 실루엣 참고다. 외부 참조는 브라우저 캔버스로 EXIF 제거 후 data URI로 보낸다. 서버는 원본 참조 사진을 저장하지 않는다.
- 결과 CDN 주소는 만료 전에 저장소로 복사한다. API 키는 서버에만 둔다.

#### 2.1-3. 사진은 어디까지 가나

| 입력 | 브라우저 분석 | 서버·FASHN 전송 |
|---|---|---|
| 얼굴 사진 | 분석 동의가 있으면 MediaPipe | 모델 생성 시 외부 전송 동의가 있으면 `face_reference`; 미동의면 전송 안 함 |
| 전신 사진 | 분석 동의가 있으면 MediaPipe | 모델 생성 시 외부 전송 동의가 있으면 `image_reference`; 미동의면 전송 안 함 |
| 설명문 | 분석값·사용자 입력값 확정 후 생성 | 모든 모델 생성 요청에 포함 |
| 옷 사진 | 브라우저에서 자르고 색 추출 | 저장된 옷 이미지를 입혀 보기 때 FASHN에 전송 |

사진 원본과 랜드마크는 서버에 저장하지 않는다. FASHN이 반환한 생성 모델 이미지는 `person_model`에 저장한다.

### 2.2 Software Diagram

#### 2.2-1. 시스템 구성도

```mermaid
flowchart LR
    OWNER[소유자 · 로그인]
    VISITOR[방문자 · 공유 링크]
    ADMIN[운영자 · /admin]

    subgraph Browser[브라우저 · 반응형 웹]
        SPA[React SPA<br/>아바타 · 옷장 · 코디 · 투표 · 관리자]
        ANALYZE[사진 분석<br/>MediaPipe · 기기 안에서만]
        RENDER[아바타 자리<br/>실사 내 모델 · 예시 모델 사진]
        LOCAL[(이 기기 저장<br/>이어 하기 · 방문 키 · 투표자 토큰)]
    end

    subgraph Server[애플리케이션 서버]
        API[Spring Boot API<br/>모듈형 모놀리스]
    end

    subgraph Data[데이터]
        DB[(PostgreSQL<br/>업무 데이터 · ai_job · event_log)]
        OBJ[(이미지 저장소<br/>옷 PNG · 내 모델 · 입혀 본 사진)]
    end

    subgraph External[외부 서비스]
        OM[Open-Meteo<br/>예보 · 과거 자료 · 지오코딩]
        FASHN[FASHN API<br/>내 모델 · 입혀 보기]
    end

    OWNER --> SPA
    VISITOR -->|/s/shareToken| SPA
    ADMIN --> SPA
    SPA --> ANALYZE
    SPA --> RENDER
    SPA --> LOCAL
    SPA -->|/api · HTTPS · JSON| API
    API --> DB
    API --> OBJ
    API -->|날씨| OM
    API -->|동의한 사진 · 설명문 · 옷 이미지| FASHN
```

- 사진 분석은 브라우저 안에서 끝난다. 입혀 보기는 FASHN이 한다(2026-12-16).
- 서버로 가는 사람 사진은 모델 생성 시 외부 전송에 동의한 참조뿐이다. 서버는 참조 원본을 저장하지 않고 FASHN에 전달하며 생성 결과 이미지만 저장한다.
- 이벤트 로그는 같은 PostgreSQL에 두고 외부 분석 도구로 보내지 않는다.

#### 2.2-2. 컴포넌트 구성도 (모듈)

```mermaid
flowchart TB
    subgraph FE[프론트엔드 features]
        f_auth[auth]
        f_home[home]
        f_avatar[avatar<br/>사진 분석 · 편집 · 이어 하기]
        f_wardrobe[wardrobe<br/>빠르게 넣기 · 사진으로 넣기 · 옷장]
        f_session[session<br/>상황 · 날짜 · 지역 · 보완 칩]
        f_result[result · coordi<br/>코디 3개 · 빼기 · 저장]
        f_share[share<br/>투표 · 한마디]
        f_purchase[purchase]
        f_admin[admin]
        r_render[(shared renderer)]
        r_api[(shared api client<br/>진짜 · 가짜 API)]
    end

    subgraph BE[백엔드 모듈 org.fitme.backend]
        b_auth[auth]
        b_account[account]
        b_avatar[avatar]
        b_wardrobe[wardrobe<br/>옷 · 이미지 · 태깅 작업]
        b_weather[weather]
        b_session[session<br/>세션 · 저장한 코디]
        b_rec[recommend<br/>순수 계산]
        b_share[share<br/>투표 · 한마디]
        b_event[event<br/>이벤트 로그 · 관리자 집계]
        b_fit[fitting<br/>내 모델 · 입혀 보기]
        b_common[common · config]
    end

    f_avatar --> r_render
    f_result --> r_render
    f_share --> r_render
    FE --> r_api --> BE

    b_session --> b_weather
    b_session --> b_rec
    b_session --> b_wardrobe
    b_session --> b_avatar
    b_share --> b_session
    b_fit --> b_wardrobe
    b_fit --> b_avatar
    b_account --> b_auth
    b_account --> b_wardrobe
```

화살표는 공개 클래스 호출이다. 거꾸로 거는 의존(예: `recommend → session`)은 금지한다(2.3-2).

| 백엔드 모듈 | 책임 | 관련 요구사항 |
|---|---|---|
| `auth` | 가입 · 메일 인증 · 로그인 · 로그아웃 · 비밀번호 재설정, 로그인 잠금 | F-01 |
| `account` | 현재 사용자, 사진 이용 · 외부 전송 동의(시각 · 문구 판), 계정 삭제(이미지 포함) | F-01, F-12, F-20, N-01 |
| `avatar` | 아바타 선택값 저장 · 조회, 값 범위 검증 | F-02, F-03 |
| `wardrobe` | 내 옷 · 갖고 싶은 옷 등록(빠르게 · 사진), 수정, 구매 판단, 이미지 저장(`ImageStore`), 태깅 작업 | F-04, F-05, F-11, N-04, N-07 |
| `weather` | 예보 · 평년값 · 계절 기준, 지역 좌표 | F-06, F-08, N-06 |
| `session` | 코디 세션(코디 · 구매 고민), 입력값, 추천 실행 · 이번엔 빼기, 저장한 코디 | F-06, F-07, F-09, F-15 |
| `recommend` | 조합 → 빼기 → 87점 점수 → 서로 다른 3개 → 근거 · 챙기세요. 순수 계산(`Engine`) | F-07, F-08, F-11 |
| `share` | 투표 열기 · 마감, 공유 토큰, 방문자 투표 · 한마디, 권한 | F-10, N-03, N-07 |
| `event` | 이벤트 로그 받기 · 90일 삭제, 관리자 집계(`/api/admin/summary`) | F-13, F-14, N-14 |
| `fitting` | 설명문·동의 참조 기반 내 모델 생성 · 지우기, 입혀 보기, 작업 조회, 하루 횟수, `FittingProvider` 포트(가짜 · FASHN) | F-18, F-19, N-13 |
| `common` · `config` | 오류 응답, KST 시간, 보안 설정, 시드 | 전체 |

#### 2.2-3. 배포 구성도 (구현, 2026-12-17 · PR #60 · #63)

```mermaid
flowchart LR
    U[사용자 브라우저] -->|HTTPS| VC

    subgraph Vercel[Vercel]
        VC[React 빌드 정적 파일<br/>Root Directory: frontend<br/>/api/* → EC2 rewrite<br/>그 밖의 주소 → index.html]
    end

    subgraph EC2[AWS EC2 1대 · 탄력적 IP]
        NGINX[Nginx :80<br/>location /api/ → 127.0.0.1:8080<br/>client_max_body_size 40m]
        APP[Spring Boot jar<br/>systemd 서비스 fitme<br/>/etc/fitme/fitme.env 또는 실행 폴더 .env]
        DISK[(이미지 로컬 디스크<br/>/opt/fitme/data/images)]
    end

    RDS[(AWS RDS PostgreSQL)]

    subgraph EXT[외부 서비스]
        OM[Open-Meteo]
        FASHN[FASHN API]
        MAIL[Gmail SMTP<br/>587 STARTTLS · 대기 5초]
    end

    VC -->|/api · HTTP, HTTPS는 후속| NGINX
    NGINX --> APP
    APP --> DISK
    APP -->|SSL| RDS
    APP --> OM
    APP --> FASHN
    APP --> MAIL

    DEV[개발 PC<br/>./mvnw package] -.->|scp jar · systemctl restart fitme| APP
```

- 브라우저는 Vercel 주소 하나만 본다. `/api`도 Vercel이 EC2로 넘기므로 CORS가 없고, 세션 쿠키(`SameSite=Lax`) · CSRF 쿠키 · `/api/images` 사진이 코드 수정 없이 동작한다. 앱은 `forward-headers-strategy: framework`로 프록시 뒤의 원래 주소를 쓴다.
- 브라우저가 EC2를 직접 부르는 방식(`VITE_API_BASE_URL`)은 CORS, `SameSite=None; Secure` 쿠키, 백엔드 HTTPS가 모두 필요해서 택하지 않았다(PR #60).
- `vercel.json`의 rewrite는 `/api/`, `/__fitme/`(개발 서버 전용), `/assets/`를 빼고 모두 `index.html`로 보내 새로고침 · 주소 직접 접속 때 404가 나지 않게 한다. 목적지는 EC2 탄력적 IP다.
- Nginx 기본 업로드 크기(1MB)로는 사진 업로드가 413으로 막혀 `client_max_body_size 40m`으로 둔다.
- 배포 jar에는 `spring-boot-docker-compose`가 없으므로 DB 접속은 `SPRING_DATASOURCE_*`로 준다. 앱은 `backend/.env`와 jar를 실행한 폴더(systemd `WorkingDirectory`)의 `.env`를 읽고, OS 환경 변수가 우선한다.
- 운영 값: `FITME_SEED_DEMO=false`, `FITME_STORAGE_DIR=/opt/fitme/data/images`(절대 경로), `FITME_FRONTEND_URL=https://<Vercel 주소>`(메일 링크).
- 정적 에셋(예시 모델 사진 · 견본 옷 아틀라스)은 프런트 빌드에 포함한다.
- 로컬 개발은 그대로: 백엔드는 `./mvnw spring-boot:run`(PostgreSQL 자동 기동), 프론트는 Vite 개발 서버가 `/api`를 백엔드로 넘긴다. 백엔드 없이 볼 때는 `VITE_API_MOCK`.
- 비밀 값(DB 비밀번호, `FASHN_API_KEY`, 메일, 운영자 계정)은 서버 환경 변수나 Git에 넣지 않는 `.env`에만 둔다(7장).
- 아직 없는 것(12.2): main 머지 뒤 10분 안에 자동 배포(N-12, 제안), 도메인 · HTTPS(certbot)로 Vercel → EC2 구간 암호화. 이미지는 EC2 로컬 디스크(루트 볼륨 EBS)에 두고 S3는 쓰지 않는다(2026-12-18).

### 2.3 모듈 간 통신 방법

#### 2.3-1. 통신 경로 요약

| 경로 | 방식 | 형식 | 인증 | 동기/비동기 |
|---|---|---|---|---|
| 브라우저 → API (소유자) | REST over HTTPS | JSON. 이미지도 JSON 안의 data URI로 보낸다 | 세션 쿠키(HttpOnly, SameSite=Lax) + CSRF 쿠키(`XSRF-TOKEN`) 값을 `X-XSRF-TOKEN` 헤더로 | 동기. 오래 걸리는 일은 `202 Accepted` + 작업 ID |
| 브라우저 → API (방문자) | REST over HTTPS | JSON | 경로의 `shareToken` + 투표자 토큰 헤더 `X-Voter-Token` | 동기 |
| 브라우저 → API (이벤트) | `POST /api/events` | JSON | 로그인 없이도 받는다(로그인했으면 `user_id`를 붙인다) | 동기, 실패해도 화면은 계속 |
| 브라우저 → 이미지 | `GET /api/images/{owner}/{file}`(지금) → 만료 주소(N-04, 12.2의 4) | 이미지 | 소유자 쿠키 | — |
| 브라우저 → 작업 상태 | `GET /api/jobs/{id}`(태깅), `GET /api/fitting/jobs/{id}`(가상 피팅) | JSON | 소유자 쿠키 | 1.5초 간격, 끝나면 멈춤 |
| 백엔드 모듈 → 모듈 | 자바 메서드 호출(공개 클래스) | 값 · Map | — | 동기, 같은 트랜잭션 가능 |
| 백엔드 → Open-Meteo | `RestClient`, 시간 제한 3초 | JSON | 키 없음 | 동기. 실패하면 평년값 · 계절 |
| 백엔드 → FASHN | `RestClient`, `FittingProvider` 포트 | JSON(base64 이미지) | 서버에만 있는 키(`FASHN_API_KEY`) | 제출은 동기, 결과는 화면이 물을 때 확인(작업당 1.5초에 한 번) |

#### 2.3-2. 백엔드 모듈 규칙

```
org.fitme.backend
├── common/        오류 응답(ApiException · ApiExceptionHandler), KST 시간, 토큰 해시
├── config/        보안 설정(SecurityConfig), 속성, 시드(DataSeeder)
├── auth/ account/ avatar/ wardrobe/ weather/ session/ recommend/ share/ event/
└── fitting/
    ├── FittingController · FittingService · PersonPrompt
    ├── port/      FittingProvider (제출 · 결과 확인 · 내려받기 · 크레딧)
    └── adapter/   FakeFittingProvider · FashnFittingProvider
```

1. 다른 모듈의 내부 클래스(package-private)를 쓰지 않는다. 다른 모듈은 공개 서비스 · 저장 클래스만 쓴다(예: `fitting → wardrobe.ImageStore`).
2. 다른 모듈의 표를 읽을 때는 소유자 조건을 늘 같이 건다(`owner_user_id = 나`). DB 외래 키는 그대로 둔다.
3. `recommend`는 DB · HTTP에 의존하지 않는 순수 계산이다. `session`이 내 옷 · 날씨 · 칩 · 골격을 모아 `Engine`에 넘긴다. 그래서 FIXTURE 단위 테스트가 쉽다.
4. 외부 연동은 포트 뒤에 둔다. `fitting.provider=auto`면 키가 있을 때 FASHN, 없으면 가짜 제공자다.
5. 규칙 검사는 Spring Modulith `ApplicationModules.verify()` 테스트 하나로 CI에서 막는다.
6. 모듈 사이 애플리케이션 이벤트는 지금 쓰지 않는다. 계정 삭제는 `account`가 이미지 키를 모은 뒤 CASCADE로 지우고, 커밋 뒤 저장소에서 지운다(3.5).

#### 2.3-3. 프론트엔드 ↔ 백엔드 규칙

- API 주소는 `/api` 하나로 시작한다(같은 도메인). 프론트엔드는 `shared/api` 한 곳에서만 `fetch`를 부른다. 가짜 API도 같은 자리에서 바꿔 끼운다.
- 모든 오류 응답은 6.2 형식이다. API 클라이언트가 `error.code`로 분기한다.
- 서버 시간(KST)이 기준이다. 날짜 허용 범위(오늘 ~ 1년 뒤) 검사는 화면과 서버 둘 다 하지만, 서버 결과가 우선한다.
- C3는 코디 3개와 각 옷의 템플릿 값 · 이미지 주소를 **한 번에** 받는다. 탭 바꾸기는 서버를 다시 부르지 않는다(N-02).
- 방문자 투표자 토큰: 처음 투표할 때 브라우저가 무작위 값을 만들어 `localStorage`에 두고 헤더로 보낸다. 서버는 해시만 저장한다.
- 방문 키(`visit_key`)는 브라우저 무작위 값이다. 로그인 전후 같은 값을 쓴다(PRD 11-2).

#### 2.3-4. 비동기 작업 (`ai_job`)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: 태깅 · 상품 사진 저장 + 작업 행
    QUEUED --> RUNNING: 커밋 뒤 실행
    [*] --> RUNNING: 가상 피팅 · 제공자 제출 성공 + 작업 행
    RUNNING --> SUCCEEDED: 결과 저장 (태깅 값 · 결과 이미지 복사)
    RUNNING --> FAILED: 제공자 실패 · 시간 초과(180초)
    FAILED --> QUEUED: 태깅만 · 사용자가 다시 시도
    SUCCEEDED --> [*]
```

- **태깅**(`TAGGING`): 갖고 싶은 옷 상품 사진의 색 · 종류를 서버가 근사한다(옷 분류 모델이 없어 픽셀 규칙, 늘 "확인 필요"). 커밋 뒤 같은 프로세스에서 돈다. `POST /api/jobs/{id}/retry`로 다시 한다.
- **가상 피팅**(`PERSON_MODEL` · `TRY_ON`): 제출이 성공해야 행을 만든다(제출 거절은 작업이 아니라 요청 오류, 6장). 화면이 `GET /api/fitting/jobs/{id}`로 물으면 서버가 `last_polled_at`을 조건부로 고쳐 한 요청만 통과시키고, 그 요청이 제공자에게 결과를 묻는다. 끝나면 결과 이미지를 저장소로 복사해 `result_key`에 적고, `PERSON_MODEL`이면 `person_model`을 바꾼다. 화면을 떠나도 끝나도록 서버가 5초(`fitting.background-poll-ms`)마다 `RUNNING` 작업을 같은 방법으로 확인한다. 먼저 끝낸 쪽만 결과를 남긴다. 내 모델은 동시에 하나만 만든다(`409 MODEL_IN_PROGRESS`).
- 180초(`fitting.timeout-ms`)가 지나도 `RUNNING`이면 `FAILED`(`AI_TIMEOUT`).
- 서버를 다른 제공자로 다시 켜면(fake ↔ fashn) 남은 작업은 `FAILED`(`AI_FAILED`).

### 2.4 Data Flow

#### 2.4-1. 아바타 만들기 (1-1 · 1-4 · 1-8 · 1-10)

```mermaid
sequenceDiagram
    participant U as 사용자
    participant FE as React
    participant MP as MediaPipe (브라우저)
    participant LS as 이 기기 저장
    participant API as Spring Boot
    participant DB as PostgreSQL

    U->>FE: 1-1 얼굴 사진 (선택)
    FE->>LS: 만들던 값이 있나 (F-16)
    opt 얼굴 사진을 고름
        FE->>U: 사진 이용 동의 (안 했으면, 계정당 한 번)
        FE->>API: PUT /api/me/photo-consent
        FE->>MP: 같은 화면에서 분석 (기기 안)
        MP-->>FE: 피부톤 · 머리 · 안경 · 퍼스널컬러
    end
    U->>FE: 1-4 얼굴 값 확인 · 수정
    U->>FE: 1-8 성별 · 키 입력, 체격 · 체형 선택
    opt 사진으로 채우기
        FE->>MP: 전신 사진 분석 (기기 안)
        MP-->>FE: 체격 · 체형 (늘 확인 필요)
    end
    FE->>LS: 화면마다 값 저장 ([저장하고 나가기] 포함)
    U->>FE: 1-10 요약 확인 · [아바타 만들기] (사진 동의는 첫 사진을 올릴 때 받았다)
    FE->>API: PUT /api/me/avatar (선택값 + 값 출처)
    API->>API: 범위 검증 (키 140~200)
    API->>DB: avatar upsert
    API-->>FE: 200 아바타
    FE->>LS: 이어 하기 값 지움
    Note over FE,API: 이어서 내 모델 만들기 (2.4-5)
```

#### 2.4-2. 옷 넣기 (R0 · Q1 · Q2 · R1~R6)

```mermaid
sequenceDiagram
    participant FE as React
    participant MP as MediaPipe (브라우저)
    participant API as wardrobe
    participant OBJ as 이미지 저장소
    participant DB as PostgreSQL

    alt 빠르게 넣기 (Q1 · Q2)
        FE->>API: POST /api/me/garments {kind: REGISTER, items[entry=QUICK, 이미지 없음]}
    else 사진으로 넣기 (R1~R4)
        FE->>MP: 옷 영역 · 종류 · 대표색(60칸)
        FE->>API: POST /api/me/garments {kind: REGISTER, items[entry=PHOTO, image=잘라 낸 PNG]}
        API->>API: PNG · 2MB 이하 검사, 다시 저장(메타데이터 제거)
        API->>OBJ: 저장
    end
    API->>DB: garment (owner MINE · WISH), 같은 clientRef면 다시 만들지 않음
    API-->>FE: 201 items
    opt 갖고 싶은 옷 상품 사진 (구매 고민)
        FE->>API: POST /api/me/garments {kind: CANDIDATE, image}
        API->>DB: garment(WISH, tag_status=PENDING) + ai_job(TAGGING)
        API-->>FE: 202 {garmentId, jobId}
        loop 1.5초마다
            FE->>API: GET /api/jobs/{jobId}
        end
    end
```

- 이어 넣기(F-17): R1~R5에서 찾은 옷 · 고른 색은 IndexedDB에 7일 둔다. 서버는 저장 버튼을 누를 때만 받는다.

#### 2.4-3. 추천 (2-1 → ② → C3)

```mermaid
sequenceDiagram
    participant FE as React
    participant S as session
    participant WX as weather
    participant OM as Open-Meteo
    participant R as recommend (순수 계산)
    participant DB as PostgreSQL

    FE->>S: POST /api/sessions {purpose: RECOMMEND}
    FE->>S: PATCH /api/sessions/{id} (상황 · 날짜 · 지역 · 보완 칩, 모두 생략 가능)
    FE->>S: POST /api/sessions/{id}/recommendations
    S->>DB: 세션 · 아바타 골격 · 내 옷(MINE, 지우지 않은 것)
    alt 지역 있음 · D+0~14
        S->>WX: 날씨(날짜, 지역)
        WX->>OM: 예보
    else 지역 있음 · D+15~1년
        WX->>DB: 평년값
    else 지역 없음
        Note over S: 계절 기준(SEASON)
    end
    S->>R: 내 옷 · 날씨 · 상황(없으면 일상) · 칩 · 뺀 옷
    R-->>S: 코디 최대 3개(1등 BEST) · 근거 · 챙기세요 · 피하는 게 좋아요
    S->>DB: weather_result · outfit · outfit_item · advice
    S-->>FE: 코디 3개 + 각 옷의 템플릿 값 · 이미지 주소 + 날씨 · 출처
    FE->>FE: 렌더러로 BEST 착장 (서버 왕복 없음)
```

- 후보는 내 옷뿐이다. 갖고 싶은 옷 · 이번에 뺀 옷은 빠진다. 기본 제공 옷으로 채우지 않는다. 0개면 [옷 넣기] 안내.
- 이번엔 빼기(F-09): 같은 요청에 `excludedIds`(최대 2벌)를 보내면 그 조건으로 다시 고른다. 빼고 나서 3개를 못 만들면 `409 DROP_TOO_FEW`.
- 저장(F-15): `PUT /api/sessions/{id}/fits/{rank}/save`, 저장 해제는 같은 경로 `DELETE`. 저장한 코디는 다시 계산하지 않는다.
- 목표: 추천 API 2초 이내(요청의 95%, N-10, 제안). 대부분이 날씨 API 시간이다.

#### 2.4-4. 공유와 투표 (7-5)

```mermaid
sequenceDiagram
    participant O as 소유자
    participant V as 방문자
    participant API as share
    participant DB as PostgreSQL

    O->>API: POST /api/sessions/{id}/polls (후보 2~3개 · 질문 40자 · 마감 시각)
    API->>DB: poll · poll_candidate, share_token 발급
    API-->>O: 투표 + /s/{shareToken}
    V->>API: GET /api/share/{shareToken} (X-Voter-Token)
    API-->>V: 후보 코디 · 옷 · 아바타 그리기 값 (득표는 투표 뒤 · 마감 뒤에만)
    V->>API: PUT /api/share/{token}/polls/{pollId}/vote
    API->>API: 선택 · 이유 칩 목록 검증 (N-07)
    API->>DB: vote upsert (poll_id, voter_token_hash)
    V->>API: POST …/notes (한마디 80자, 3번까지)
    O->>API: PATCH /api/sessions/{id}/polls/{pollId} (지금 마감)
```

- 방문자는 투표 후보 코디에 쓰인 옷만 본다(N-03). 체형 원래 값 · 근거 문구는 보내지 않는다.

#### 2.4-5. 실사 내 모델 만들기 (PRD 5-1, F-18)

브라우저는 아바타 생성 시 확인한 설명문 값과 사진 동의 상태를 바탕으로 요청을 만든다. 전신 사진도 완성된 사람 이미지 대신 `image_reference`로 전달해 모델을 생성한다. 얼굴 참조는 `face_reference`로 전달한다. 서버는 동의 확인을 받지 않은 이미지 참조가 요청 본문에 들어오지 않았는지 경계 검증을 추가할 필요가 있다.

```mermaid
sequenceDiagram
    participant FE as React (1-10 · H2)
    participant API as fitting
    participant DB as PostgreSQL
    participant OBJ as 이미지 저장소
    participant FA as FASHN

    FE->>FE: 확인한 칩 값으로 설명문 입력 구성
    FE->>FE: 사진 동의 확인, 동의했을 때만 참조 변환
    FE->>API: POST /api/fitting/person-models {values, imageReference?, faceReference?}
    API->>DB: 아바타 확인 · 요청값 검증 · ai_job 생성
    API->>API: 확인값 → 설명문
    API->>FA: model-create (설명문 + 동의한 참조)
    API-->>FE: 202 작업 ID
    loop 1.5초마다
        FE->>API: GET /api/fitting/jobs/{id}
        API->>FA: 결과 확인
    end
    Note over API,FA: 화면을 떠나면 서버가 5초마다 대신 확인
    API->>OBJ: 결과 이미지 복사
    API->>DB: 작업 완료 · person_model 이미지 갱신
    API-->>FE: 200 완료
```

설명문은 성별·키·체격·피부톤·머리·골격 등 확인된 값으로 만든다. 사용자가 입력한 키는 대략적인 비율 힌트로 쓰이며 결과의 실제 키·체형을 보장하지 않는다. 사진 분석 동의 거부·5회 실패 시 기본값을 편집하고 설명문만 보내 생성한다.

#### 2.4-6. 입혀 보기 (PRD 5-1, F-19)

코디 한 벌을 내 모델에 한 번에 입힌다(#54). 서버는 내 모델 + 옷 조합마다 결과를 기억하고, 코디가 보이는 화면(코디 결과 · 투표 결과 · 저장한 코디 · 구매 고민)은 그 사진을 다시 쓴다(2026-12-16, V6).

```mermaid
sequenceDiagram
    participant FE as React (코디 화면)
    participant API as fitting
    participant DB as PostgreSQL
    participant OBJ as 이미지 저장소
    participant FA as FASHN

    FE->>API: GET /api/fitting/outfit-try-ons?garmentIds=1,2,3
    API->>DB: 지금 내 모델(model_key) + 옷 조합(outfit_key)의 RUNNING · SUCCEEDED 작업
    API-->>FE: {job} 또는 {job: null} (크레딧 안 씀)
    Note over FE: job이 있으면 그 사진. 없으면 입히지 않은 내 모델 + 견본 옷 사진, 큰 판은 [입혀 보기]
    FE->>API: POST /api/fitting/outfit-try-ons {garmentIds, sampleImages?: {옷 ID: data URI}}
    API->>DB: 내 옷 · 슬롯마다 한 벌 · 사진 없는 옷은 sampleImages 필수(없으면 409 GARMENT_PHOTO_REQUIRED) · 내 모델(없으면 409 MODEL_REQUIRED)
    alt 같은 조합을 이미 입혔거나 입히는 중
        API-->>FE: 202 그 작업 (새로 보내지 않음, 하루 횟수 그대로)
    else 처음
        API->>API: 옷 사진을 한 장(OutfitBoard)으로 모으기, 오늘 횟수 확인
        API->>FA: tryon-max (내 모델 + 코디 한 장)
        API->>DB: ai_job (TRY_ON, RUNNING, outfit_key, model_key)
        API-->>FE: 202 작업
        loop 1.5초마다
            FE->>API: GET /api/fitting/jobs/{id}
        end
        API->>OBJ: 결과 복사 → result_key
    end
```

- `outfit_key`: 옷 ID 오름차순 + 사진 출처(`p` 내 사진 · `s` 견본 옷 사진). 옷에 사진을 붙이면 다른 조합이다. `model_key`: 입힐 때 쓴 내 모델 이미지 키. 내 모델을 새로 만들면 예전 결과는 쓰지 않는다.
- 사진 없는 옷(빠르게 넣은 옷)은 화면이 팀 견본 옷 사진의 색을 바꿔 `sampleImages`로 보낸다(2026-12-16 확정).
- 자동으로 입히지 않는다. 사용자가 [입혀 보기]를 누를 때만 크레딧을 쓴다(2026-12-16. 이전: BEST 자동, PRD 5-2 #1. 팀 확인은 이슈 #56 C4).
- 내 모델이 없으면(예시 모델) 입히지 않는다. 친구 투표 방문자에게는 입힌 사진을 보이지 않는다(result-sharing.md 8장).
- [더 정확하게](`precise`)는 같은 조합이어도 새로 입힌다. 옷 하나씩 입히는 `POST /api/fitting/try-ons`는 남아 있지만 화면은 쓰지 않는다.

#### 2.4-7. 이벤트 로그와 관리자 화면 (F-13, F-14)

```mermaid
sequenceDiagram
    participant FE as React (모든 화면)
    participant EV as event
    participant DB as PostgreSQL
    participant AD as A-1 관리자 (운영자)

    FE->>EV: POST /api/events {name, occurred_at, visit_key, screen_id, props}
    EV->>DB: event_log (로그인했으면 user_id)
    AD->>EV: GET /api/admin/summary?period=today|7d|30d
    EV->>DB: 기간 안 이벤트
    EV-->>AD: 제품 KPI · 퍼널 · 마지막으로 본 화면 Top 5
```

- 30분 동안 이벤트가 없으면 방문 하나가 끝난 것으로 보고 그 방문의 마지막 `screen_viewed`를 이탈 화면으로 센다(PRD 11-2).
- 파일럿 규모에서는 기간 안 이벤트를 불러와 서버에서 센다. 사용자가 늘면 SQL 집계로 바꾼다(PRD 11-5).

### 2.5 Dependencies

| Component | Depends On | Purpose |
|-----------|-----------|---------|
| `session` | `weather`, `recommend`, `wardrobe`, `avatar`, `share`(투표 요약) | 입력을 모아 추천 실행, 저장한 코디 |
| `recommend` | 없음 (입력 값만) | 결정적 계산 |
| `weather` | Open-Meteo(예보 · 과거 · 지오코딩), `region` · `climate_normal` 표 | 예보 + 평년값 + 계절 |
| `wardrobe` | `ImageStore`, `ai_job` | 옷 저장, 이미지, 태깅 작업 |
| `share` | `session` | 투표 후보 코디 조립, 방문자 권한 |
| `fitting` | `FittingProvider`(가짜 · FASHN), `wardrobe.ImageStore`, `avatar` 표, `ai_job` · `person_model` 표 | 내 모델 · 입혀 보기 |
| `account` | `auth`, `ImageStore` | 계정 삭제와 이미지 삭제 |
| `event` | `event_log` 표, `garment` 표(옷장 최소 조건) | 이벤트 저장 · 관리자 집계 |
| 프론트 `renderer` | 아바타 자리(`FitAvatar.jsx`), 사진 분석 | 실사 사진 표시(2D 그림 없음, 2026-12-16) |

---

## 3. Data Model

> **이 장은 PRD v5 기준이다 (2026-12-14, 2026-12-15 가상 피팅 반영).** 그림 원본은 [`docs/ERD.drawio`](../../ERD.drawio)이고, 아래 Mermaid는 같은 내용을 글로 옮긴 것이다. 둘이 다르면 drawio를 고친 뒤 이 장을 맞춘다. 모양을 이렇게 정한 이유는 [architecture.md](../../design/architecture.md) 3장에 있다. 2026-12-15에 실사 내 모델 · 입혀 보기(PRD 5-1)용으로 `person_model` 표와 `ai_job` 확장(마이그레이션 `V3__fitting.sql`)을 더했고, 로그인은 이메일만 남겼다(`V2__email_login_only.sql`).

### 3.1 ERD

```mermaid
erDiagram
    APP_USER ||--o| AVATAR : has
    APP_USER ||--o{ GARMENT : owns
    APP_USER ||--o{ STYLE_SESSION : owns
    GARMENT_TEMPLATE |o--o{ GARMENT : "shaped by"
    GARMENT ||--o| PURCHASE_CANDIDATE : "candidate details"
    GARMENT |o--o{ STYLE_SESSION : "purchase target"
    GARMENT ||--o{ EXCLUDED_GARMENT : "excluded in"
    GARMENT ||--o{ OUTFIT_ITEM : "used in"
    SITUATION |o--o{ STYLE_SESSION : "selected in"
    REGION |o--o{ STYLE_SESSION : "selected in"
    REGION |o--o{ REGION : "parent of"
    CLIMATE_STATION |o--o{ REGION : "normals for"
    CLIMATE_STATION ||--o{ CLIMATE_NORMAL : has
    STYLE_SESSION ||--o| WEATHER_RESULT : has
    STYLE_SESSION ||--o{ EXCLUDED_GARMENT : has
    STYLE_SESSION ||--o{ OUTFIT : has
    OUTFIT ||--|{ OUTFIT_ITEM : contains
    STYLE_SESSION ||--o| POLL : "opens once"
    POLL ||--|{ POLL_CANDIDATE : "A B C"
    OUTFIT ||--o{ POLL_CANDIDATE : "candidate"
    POLL ||--o{ VOTE : receives
    POLL ||--o{ POLL_NOTE : receives
    APP_USER ||--o| PERSON_MODEL : "my model"
    APP_USER ||--o{ AI_JOB : requests
    GARMENT |o--o{ AI_JOB : "tagged or tried on"

    APP_USER {
        uuid user_id PK
        text email UK "로그인 아이디"
        text auth_provider "EMAIL만 (V2)"
        text provider_subject "nullable, 지금은 비움"
        text display_name
        text role "USER ADMIN"
        timestamptz photo_consent_at "nullable, 확인 필요"
        timestamptz created_at
    }
    AVATAR {
        uuid user_id PK, FK "계정당 1개"
        text gender "FEMALE MALE"
        text skin_tone "SHADE_13 ~ SHADE_25, UNKNOWN"
        text personal_color "4계절, UNKNOWN"
        text glasses "NONE 포함"
        text hair_length "5단계"
        text bangs
        text hair_color "15색"
        smallint height_cm "140-200"
        text build "SLIM REGULAR CHUBBY MUSCULAR"
        text body_type "STRAIGHT WAVE NATURAL UNKNOWN"
        jsonb value_sources "DEFAULT AI EDITED CHECK"
        text asset_version
        timestamptz updated_at
    }
    GARMENT {
        bigint garment_id PK
        uuid owner_user_id FK "NOT NULL"
        text owner "MINE WISH"
        text source "PHOTO QUICK"
        text slot "TOP BOTTOM OUTER ONEPIECE SHOES"
        text type "세부 종류"
        text template_code FK "nullable"
        text color_base "기본색 12"
        smallint color_step "-2 ~ +2"
        text color_hex
        text color_source "PHOTO USER"
        text color2_hex "nullable"
        text pattern
        text print
        text fit "nullable"
        text length "nullable"
        text sleeve "nullable"
        text neckline "nullable"
        text collar "nullable"
        text closure "nullable"
        text waist_rise "nullable"
        text material_group
        text shoe_type "SHOES만"
        smallint formality "1-5"
        smallint warmth "0-3"
        jsonb attr_sources "AI USER"
        boolean needs_check
        text image_key "QUICK면 NULL"
        timestamptz deleted_at
        timestamptz created_at
    }
    GARMENT_TEMPLATE {
        text template_code PK
        text slot
        text type
        text asset_key "몸판, 메시 정의"
        jsonb allowed_parts
        int version
    }
    PURCHASE_CANDIDATE {
        bigint garment_id PK, FK
        text product_url "nullable"
        int price_krw "nullable"
        text memo "nullable"
        text decision "BUY HOLD SKIP BOUGHT"
        timestamptz decided_at
    }
    STYLE_SESSION {
        uuid session_id PK
        uuid owner_user_id FK
        text purpose "OUTFIT PURCHASE"
        text status "DRAFT RECOMMENDED"
        text situation_code FK "nullable"
        date target_date "nullable, 오늘 ~ +1년"
        text region_code FK "nullable"
        text region_source "PICKED RECENT NONE"
        jsonb concern_chips "part direction 목록"
        bigint candidate_garment_id FK "PURCHASE만"
        jsonb advice "챙기세요, 피하는 게 좋아요"
        uuid share_token UK "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    WEATHER_RESULT {
        uuid session_id PK, FK
        text source "FORECAST NORMAL SEASON"
        text reason "nullable"
        numeric temp_max "nullable"
        numeric temp_min "nullable"
        smallint precip_prob_max "nullable"
        numeric precip_mm "nullable"
        numeric snowfall_cm "nullable"
        boolean precip_applied
        text season
        timestamptz fetched_at
    }
    EXCLUDED_GARMENT {
        uuid session_id PK, FK
        bigint garment_id PK, FK
        timestamptz created_at
    }
    OUTFIT {
        bigint outfit_id PK
        uuid session_id FK
        smallint rank_order "1 = BEST"
        numeric score
        jsonb reasons
        timestamptz saved_at "nullable"
        timestamptz created_at
    }
    OUTFIT_ITEM {
        bigint outfit_id PK, FK
        text slot PK
        bigint garment_id FK
    }
    POLL {
        bigint poll_id PK
        uuid session_id FK, UK
        text question "40자"
        text close_mode "H1 H3 MIDNIGHT CUSTOM"
        timestamptz closes_at
        text status "OPEN CLOSED"
        timestamptz created_at
        timestamptz closed_at "nullable"
    }
    POLL_CANDIDATE {
        bigint poll_id PK, FK
        char letter PK "A B C"
        bigint outfit_id FK
    }
    VOTE {
        bigint poll_id PK, FK
        text voter_token_hash PK
        text choice "A B C NONE"
        text_array reason_codes "0-2개"
        timestamptz created_at
        timestamptz updated_at
    }
    POLL_NOTE {
        bigint note_id PK
        bigint poll_id FK
        text voter_token_hash
        text body "80자"
        timestamptz created_at
        timestamptz deleted_at "nullable"
    }
    SITUATION {
        text situation_code PK
        text label
        smallint formality_min
        smallint formality_max
        numeric formality_target
        smallint sort_order
    }
    REGION {
        text region_code PK
        text parent_code FK "광역이면 NULL"
        text level "SIDO SIGUNGU"
        text name
        numeric latitude
        numeric longitude
        text station_id FK "nullable"
    }
    CLIMATE_STATION {
        text station_id PK
        text name
    }
    CLIMATE_NORMAL {
        text station_id PK, FK
        smallint month_day PK "MMDD"
        numeric temp_max
        numeric temp_min
    }
    EVENT_LOG {
        bigint event_id PK
        text name
        timestamptz occurred_at
        text visit_key
        uuid user_id "nullable, FK 아님"
        text screen_id
        jsonb props
        timestamptz received_at
    }
    PERSON_MODEL {
        uuid user_id PK, FK "계정당 1장"
        text image_key "저장소 키"
        text source "GENERATED PHOTO"
        timestamptz updated_at
    }
    AI_JOB {
        uuid job_id PK
        uuid user_id FK
        bigint garment_id FK "nullable, TAGGING이면 필수"
        text kind "TAGGING PERSON_MODEL TRY_ON"
        text status "QUEUED RUNNING SUCCEEDED FAILED"
        text error_code "nullable"
        text provider "nullable, fake fashn"
        text provider_job_id "nullable"
        text result_key "nullable, 결과 이미지"
        timestamptz last_polled_at "nullable"
        text outfit_key "nullable, 코디 입혀 보기의 옷 조합(V6)"
        text model_key "nullable, 입힐 때 쓴 내 모델 이미지 키(V6)"
        int credits "nullable, 쓴 FASHN 크레딧 예상값(V7)"
        text sent_photos "nullable, 보낸 사진 FACE BODY(V7, 동의 기록)"
        text consent_version "nullable, 보낼 때 동의 문구 판(V7)"
        timestamptz created_at
        timestamptz updated_at
    }
```

- `event_log`는 다른 표와 선이 없다. 외래 키 없이 `user_id` 값만 둔다(3.2).
- `ai_job`은 작업 표다(V1에서 구매 후보 태깅용으로 만들고, V3에서 가상 피팅까지 넓혔다). `app_user` 1 : N, `garment` 0..1 : N. 내 모델 만들기(`PERSON_MODEL`)는 옷이 없고, 입혀 보기(`TRY_ON`)는 사진 있는 내 옷을 가리킨다.
- `person_model`은 실사 "내 모델" 한 장이다(PRD 5-1). `GENERATED`는 확인값 설명문과 외부 전송 동의가 있는 참조 사진으로 FASHN이 만든 사람 모델이다. 이미지는 저장소에 두고 키만 적는다.
- 테이블 이름은 PostgreSQL 예약어와 겹치지 않게 `app_user`, `style_session`으로 한다(`user`는 예약어, `session`은 SQL 표준 키워드).

**서버에 표가 없는 값.** 아래 값은 이 기기에만 저장하고 로그아웃하면 지운다. 사진 원본과 분석 중간값(Pose 기준점 등)은 어디에도 저장하지 않는다.

| 값 | 저장 위치 | 근거 |
|---|---|---|
| 아바타 만들기 이어 하기 (F-16) | `localStorage`. 1-10에서 계정에 저장하면 지움 | avatar.md 1-3 |
| 옷 사진 등록 이어 하기 (F-17): 잘라 낸 이미지 · 색 · 속성 · 멈춘 화면 | IndexedDB, 7일 | wardrobe.md 1-17 |
| ② 보완 칩 [적용하기] 값 | `localStorage`. 세션에는 그 회차에 쓴 값만 `concern_chips`로 | avatar.md 1-9 |
| 최근 지역 3개, 투표자 토큰 원본, 방문 키 | `localStorage` | weather.md, result-sharing.md 4-1, PRD 11-2 |
| 내 모델을 만들 때 보내는 얼굴 · 전신 참조 사진 | 서버 메모리에서 FASHN으로 넘기고 버린다. 표 · 저장소에 남기지 않는다 | PRD 5-1, 9장 |

사진 원본은 서버 저장소에 남기지 않는다. FASHN이 만든 모델 결과만 `person_model.image_key`에 저장한다.

### 3.2 테이블 명세

| 테이블 | 설명 | 주요 제약 | 관련 |
|---|---|---|---|
| `app_user` | 소유자 계정. 방문자는 저장하지 않는다 | `email` UNIQUE. 로그인은 이메일 · 비밀번호만이라 `auth_provider` CHECK는 `EMAIL` 하나다(V2). `provider_subject`는 비워 둔다. 사진 외부 전송 동의(PRD 5-1, 제안)를 서버에 둘지는 12장. `role`은 관리자 화면(`/admin`) 접근에만 쓴다. `photo_consent_at`은 사진 동의를 계정에 둘 때만(확인 필요, avatar.md 3장) | F-01, F-12, F-14 |
| `avatar` | 계정당 하나. **이미지가 아니라 선택값**이다. 실사 내 모델 설명문(PRD 5-1)과 추천 계산에 쓴다. 모델 이미지는 `person_model`에 따로 둔다 | PK = `user_id`(1:1). `height_cm` CHECK 140~200. 몸무게는 받지 않는다. 얼굴형 · 눈 · 쌍꺼풀 · 눈썹 · 입 · 테 색 · 컷 · 펌 · 묶음 · 부위 보정 칸은 2D 부품 그림에만 쓰여 V5(2026-12-16)에서 지웠다 | F-02, F-03, avatar.md 1-3~1-8 |
| `garment` | **내 옷과 갖고 싶은 옷을 한 표에** 둔다. 기본 제공 의상은 없다(추천은 내 옷만) | `owner_user_id` NOT NULL. `formality` CHECK 1~5, `warmth` CHECK 0~3, `color_step` CHECK −2~+2. `source = 'QUICK'`이면 `image_key` NULL. `slot = 'SHOES'`일 때만 `shoe_type`. 삭제는 `deleted_at` 표시 | F-04, F-05, wardrobe.md 1-5 · 1-9 · 1-16 |
| `garment_template` | 의상 템플릿 정의. 몸판 에셋 · 메시 정의 위치, 고를 수 있는 핏 · 기장 · 부품 | 시드. 에셋 파일과 같은 판(`version`)으로 관리 | asset-spec.md |
| `purchase_candidate` | 구매 후보만의 값 | 구매 후보로 넣은 `garment`에만(앱 검증). 구매 후보의 `owner` 값은 확인 필요(result-sharing.md 4-4). "샀어요"면 `decision = BOUGHT`이고 `owner`를 `MINE`으로 바꾼다 | F-11 |
| `style_session` | 코디 추천 · 구매 고민 한 번 | `situation_code` · `target_date` · `region_code` 모두 NULL 허용(상황을 안 고르면 일상). `share_token` UNIQUE, 투표를 열 때 발급. `purpose = 'PURCHASE'`이면 `candidate_garment_id` 필수. `advice`는 결과를 다시 열 때 다시 계산하지 않으려고 저장한다 | F-06, F-07 |
| `weather_result` | 추천에 쓴 날씨와 출처 | 세션당 0..1. 출처 값은 구현 초안(`FORECAST` · `NORMAL` · `SEASON`)을 따랐다(weather.md "맞추기 확인 필요"). `precip_applied`는 예보이고 강수 확률 60% **그리고** 1mm 이상일 때만 true | F-06, F-08, weather.md |
| `excluded_garment` | 이번엔 빼기. 이번 추천에만 적용 | PK(`session_id`, `garment_id`). 세션당 최대 2행(앱 검증). 빼고 나서 코디 3개를 못 만들면 넣지 않는다 | F-09, result-sharing.md 3장 |
| `outfit`, `outfit_item` | 추천 코디와 슬롯별 옷 | `rank_order` 1~3, 1이 BEST. `outfit_item` PK(`outfit_id`, `slot`). 슬롯과 `garment.slot` 일치. `ONEPIECE`가 있으면 `TOP` · `BOTTOM` 없음(앱 검증). 저장한 코디는 `saved_at`(NULL이면 저장 안 함) | F-07, F-15 |
| `poll`, `poll_candidate` | 친구 투표와 후보 | 세션당 한 번(`session_id` UNIQUE), 마감하면 다시 열 수 없다. 후보 2~3개, 고른 순서대로 A · B · C. `question` 40자. `closes_at`이 지나면 `CLOSED` | F-10, result-sharing.md 4-1 |
| `vote` | 방문자 한 표 | PK(`poll_id`, `voter_token_hash`), 선택 바꾸기는 같은 행을 고친다. `choice = 'NONE'`(다 아쉬워요)일 때만 `reason_codes` 0~2개, 앱 상수 목록 안 | F-10, N-06, N-07 |
| `poll_note` | 한마디. 소유자만 읽는다 | 80자. 투표자마다 3번(지운 행도 센다). 진행 중에만 자기 것을 지울 수 있다(`deleted_at`) | result-sharing.md 4-2 |
| `situation` | 상황 칩과 격식 범위 · 목표 | 시드 6행 | recommendation.md 3장 |
| `region` | 광역 → 기초 2단계. 좌표는 시 · 군 · 구청 | 시드. 자기 참조(`parent_code`) | weather.md |
| `climate_station`, `climate_normal` | Open-Meteo 과거 자료 직전 10년 일평균(지역별) | 시드 없음. 지역을 처음 쓸 때 채우고, 예보 범위 밖이거나 예보를 못 받을 때만 읽는다. `climate_station`은 지금 지역 하나에 한 행(지역 코드 = station_id) | weather.md |
| `event_log` | 화면 열기와 핵심 동작 | 외래 키 없음. `name`은 서버 허용 목록(PRD 11-2). `props`에 이름 · 이메일 · 사진 · 글을 넣지 않는다. 90일 뒤 원본을 지우고 집계만 남긴다 | F-13, F-14, N-14 |
| `ai_job` | 오래 걸리는 작업 한 건: 구매 후보 태깅, 내 모델 만들기, 입혀 보기 | `kind` CHECK `TAGGING` · `PERSON_MODEL` · `TRY_ON`. `kind = 'TAGGING'`이면 `garment_id` NOT NULL(CHECK). `provider`(`fake` · `fashn`)와 `provider_job_id`로 제공자에게 결과를 묻는다. `result_key`는 결과 이미지를 우리 저장소로 복사한 키(FASHN 결과 주소는 3일 뒤 지워짐). `last_polled_at`으로 제공자에게 묻는 간격(1.5초)을 지킨다. 코디 입혀 보기는 `outfit_key`(옷 조합) · `model_key`(내 모델)를 적어 같은 조합을 다시 쓴다(V6, 2.4-6). `credits`는 쓴 FASHN 크레딧 예상값(V7, 요금표로 제출할 때 계산, 가짜 제공자 0, 모르면 null). 하루 횟수는 오늘(KST) 시작한 행을 `kind`별로 센다: `TRY_ON` 20 · `PERSON_MODEL` 3, `FAILED`는 세지 않는다 | F-11, F-18, F-19, N-13 |
| `person_model` | 실사 내 모델 한 장 | PK = `user_id`(1:1), `app_user` CASCADE. `source` CHECK `GENERATED` · `PHOTO`(예전에 저장한 전신 사진 원본. 내 모델로 쓰지 않고, 새로 만들면 지운다). 다시 만들면 행을 덮어쓰고 이전 이미지를 지운다. 아바타가 없으면 만들지 않는다 | F-18, PRD 5-1 |

**구현에만 있는 컬럼.** `V1__init.sql`에는 ERD에 없는 `[구현 추가]` 컬럼이 있다: `app_user.password_hash` · `email_verified_at`, `auth_token` 표(메일 인증 · 비밀번호 재설정), `garment.seasons` · `value_sources` · `tag_status` · `client_ref`, `purchase_candidate.created_at`, `style_session.recommended_at`, `weather_result.layers`, `outfit.active`. ERD에 올릴지는 12장에서 정한다. 값이 ERD와 다른 곳도 있다(구현과 다름, 이슈로 고침): `style_session.purpose`는 `RECOMMEND`(ERD `OUTFIT`), `poll.close_mode`는 `AT` · `MANUAL`(ERD `H1` · `H3` · `MIDNIGHT` · `CUSTOM`), `vote.choice`는 `NEITHER`(ERD `NONE`).

### 3.3 인덱스

| 테이블 | 인덱스 | 쓰임 |
|---|---|---|
| `garment` | (`owner_user_id`, `owner`, `slot`) WHERE `deleted_at IS NULL` | 옷장 탭(내 옷 · 갖고 싶은 옷), 추천 후보 |
| `style_session` | (`owner_user_id`, `updated_at DESC`) | 최근 결과(코디 탭) |
| `style_session` | UNIQUE(`share_token`) | 공유 링크 |
| `outfit` | (`session_id`, `rank_order`) | 결과 화면 |
| `outfit` | (`saved_at DESC`) WHERE `saved_at IS NOT NULL` | 저장한 코디 목록(세션을 거쳐 소유자로 거른다) |
| `poll` | UNIQUE(`session_id`) | 세션당 투표 한 번 |
| `poll` | (`status`, `closes_at`) | 자동 마감 |
| `poll_note` | (`poll_id`, `voter_token_hash`) | 투표자별 3번 세기 |
| `region` | (`parent_code`) | 2단계 필터 |
| `event_log` | (`occurred_at`), (`name`, `occurred_at`), (`visit_key`, `occurred_at`) | 관리자 화면 집계 · 퍼널 · 90일 삭제 |
| `ai_job` | (`user_id`, `created_at`) — `ai_job_user_created_idx` | 하루 횟수 세기, 내 작업 찾기 |
| `ai_job` | (`user_id`, `outfit_key`, `model_key`, `created_at` DESC) WHERE `outfit_key` IS NOT NULL — `ai_job_outfit_idx` | 이미 입힌 코디 찾기(V6) |
| `person_model` | PK(`user_id`) | 계정당 한 장 |

### 3.4 v4 ERD에서 바꾼 점

v3 → v4 차이표는 이전 판(`git show e96d4b4:docs/02-design/features/fit-me-mvp.design.md` 3.4)에 있다.

| 항목 | v4 (이 장의 이전 판) | v5 | 근거 |
|---|---|---|---|
| 기본 제공 의상 | `garment.source = CATALOG`, `active`, `author` · `license` | **삭제.** `owner_user_id` NOT NULL | 추천은 내 옷만(recommendation.md) |
| 옷 구분 | `source`: CATALOG · OWNED · CANDIDATE | `owner`: MINE · WISH + `source`: PHOTO · QUICK | wardrobe.md 1-5 |
| 옷 속성 | `category`, `color_name`, `seasons`, `tag_status`, `auto_tags`, `original_image_key` | `slot`(ONEPIECE), 색 60칸(`color_base` · `color_step` · `color_hex`), 보조색 · 프린트 · 허리 높이 · 신발 종류, `warmth` 0~3, `attr_sources` · `needs_check`. 원본 사진 키 없음 | wardrobe.md 1-5 · 1-9, recommendation.md 3-1 |
| 아바타 | 키 140~210, 체격 3단계, 보정 −2~+2, 값 출처 7종 | 성별 · 헤어 6항목 · 쌍꺼풀 · 안경 테 색 추가, 키 140~200, 체격 4종(근육형), 보정 −1~+1, 값 출처 4종 | avatar.md 1-3~1-8 |
| 세션 입력 | `item_scope`, `concern_text`, `concern_interpreted`(LLM) | 셋 다 삭제. `region_source`, `concern_chips`(칩만), `advice` 추가 | avatar.md 1-9, PRD v5 |
| 다시 추천 | `origin = AI · USER`, AI 핏만 다시 만듦 | `origin` 삭제. **`excluded_garment`**(이번엔 빼기) | result-sharing.md 3장 |
| 저장한 코디 | 없음 | `outfit.saved_at` | F-15 |
| 투표 | 후보 2개 고정(`outfit_a_id` · `outfit_b_id`), 세션당 OPEN 1개 | `poll_candidate`(2~3개, A · B · C), 세션당 한 번, `closes_at` · `close_mode` | result-sharing.md 4-1 |
| 투표 선택 | A · B · NEITHER | A · B · C · NONE | 같은 곳 |
| 한마디 | 없음(댓글 Post-MVP) | **`poll_note`** | result-sharing.md 4-2 |
| 날씨 출처 | OPEN_METEO_FORECAST · CLIMATE_NORMAL · FIXTURE · NONE | FORECAST · NORMAL · SEASON + `reason`, 강수량 · 적설 | weather.md |
| 상황 | 7개, `allowed_shoe_types` | 칩 6개 | PRD v5 |
| 지역 | `display_group` | 삭제 | — |
| 비동기 작업 | `ai_job`(옷 처리 · 저장소 삭제) | **`ai_job`** 유지(2026-12-15). `kind`: TAGGING · PERSON_MODEL · TRY_ON, `garment_id` NULL 허용, `provider` · `provider_job_id` · `result_key` · `last_polled_at` 추가, 인덱스(`user_id`, `created_at`) | PRD 5-1, V3 |
| 실사 내 모델 | 없음(v3 `TRYON_RESULT`는 v4에서 삭제) | **`person_model`**(계정당 1장, GENERATED · PHOTO). 입혀 본 사진은 따로 표를 두지 않고 `ai_job.result_key` | PRD 5-1, V3 |
| 이용 기록 | 없음 | **`event_log`** | F-13, F-14 |
| 사용자 | `auth_provider` · `provider_subject` | `email` · `role` 추가, `photo_consent_at`(확인 필요). `auth_provider`는 `EMAIL`만(소셜 로그인 없음, V2) | F-14, avatar.md 3장 |

### 3.5 삭제 규칙

| 삭제 | 함께 지워지는 것 | 방법 |
|---|---|---|
| 계정 (F-12) | 아바타, 옷 · 구매 후보, 세션 전부(날씨 · 빼기 · 코디 · 투표 · 표 · 한마디), 내 모델(`person_model`), 작업 기록(`ai_job`) | `app_user` 기준 `ON DELETE CASCADE`. 지우기 전에 이미지 키(`garment.image_key` · `ai_job.result_key` · `person_model.image_key`)를 모아 두고, 지운 뒤 저장소에서 잘라 낸 옷 사진 · 내 모델 · 입혀 본 사진을 지운다. `event_log`는 외래 키가 없어 남는다(집계용) |
| 내 모델 지우기 | `person_model` 행과 그 이미지, 그 모델로 입혀 본 사진 | 행을 지우고 저장소 이미지를 지운다. 입혀 본 사진(`TRY_ON`의 `result_key`)도 지우고 키를 NULL로(제안). 구현은 내 모델 이미지만 지운다(구현과 다름, 이슈로 고침). 작업 행은 하루 횟수를 세려고 남긴다 |
| 내 모델 다시 만들기 | 이전 내 모델 이미지 | 새 결과로 행을 덮어쓰고 이전 이미지를 지운다. 사진 · 아바타 값이 바뀌면 다시 만든다(PRD 5-1) |
| 옷 | 없음. `deleted_at` 표시 | 이미 코디에 쓰였으면 코디는 남기고 "삭제된 옷 포함" 표시. 쓰이지 않는 이미지는 저장소에서 지운다 |
| 저장 해제 | 없음 | `outfit.saved_at`만 NULL로 |
| 세션 하나 | — | MVP에 없음(PRD 부록 B) |
| 이번엔 빼기 · 되돌리기 | `excluded_garment` 행, 그 세션의 `outfit` · `outfit_item` | 새 추천으로 바꾼다. 투표에 든 코디를 바꿀 때 투표 후보를 연 때의 코디로 유지할지 확인 필요(result-sharing.md 6장) |
| 한마디 | 없음 | `poll_note.deleted_at` 표시, 횟수는 돌아오지 않는다 |
| 아바타 다시 만들기 | 없음 | 선택값 행을 덮어쓴다. 아바타 자체는 이미지가 없다. 내 모델은 값이 바뀌었으니 다시 만들라고 안내한다 |
| 이벤트 로그 | — | 90일 지난 원본을 지운다(N-14) |

### 3.6 시드 데이터

| 데이터 | 양 | 출처 | 비고 |
|---|---|---|---|
| `situation` | 6 | recommendation.md 3장 | 격식 범위 · 목표 |
| `region` | 광역 17 + 기초 약 250 | 행정안전부 행정구역 코드 + 청사 좌표 | 변환 스크립트를 `infra/seed/`에 둔다 |
| `climate_station`, `climate_normal` | 쓴 지역 수 × 366 (최대 161 × 366) | Open-Meteo 과거 자료로 처음 쓸 때 계산 | weather.md |
| `garment_template` | MVP 종류 수 | wardrobe.md 1-2 | 종류 25개(`garments.js`) |
| 운영자 계정 | 1 | 배포 설정(`FITME_ADMIN_EMAIL` · `FITME_ADMIN_PASSWORD` 환경 변수) | `role = 'ADMIN'`. 비밀번호를 시드 파일에 넣지 않는다 |
| 예시 계정 | 1 (옷 12벌) | `FITME_SEED_DEMO=true`(개발 기본값) | 운영에서는 끈다 |

기본 제공 의상(`garment` CATALOG) 시드는 없앴다.

---

## 4. API Specification

응답은 JSON, 시간은 ISO-8601, 날짜는 `YYYY-MM-DD`(KST). 상태 칸: **구현**은 이 브랜치의 컨트롤러에 있는 것, **계획**은 PRD에 필요하지만 코드가 없는 것, **제안**은 PRD에서 팀 승인 대기인 기능의 API다. 화면 계약은 프론트 가짜 API(`frontend/src/shared/api/mock`)와 같다.

### 4.1 Endpoint List

#### 인증 (로그인 없음, `auth`)

| Method | Path | Description | 상태 | 관련 |
|---|---|---|---|---|
| POST | `/api/auth/signup` | 이메일 · 비밀번호 가입, 인증 메일 발송. 동의 항목 `{terms, privacy, photoAnalysis, transferFace, transferBody}`(필수 둘이 false면 400, `transfer*`는 `photoAnalysis`가 true일 때만) | 구현 · 동의 항목은 계획 | F-01, F-20 |
| POST | `/api/auth/email/verify` | 메일 링크 토큰으로 인증 | 구현 | F-21 |
| POST | `/api/auth/email/verify/resend` | 인증 메일 다시 보내기 | 구현 | F-21 |
| POST | `/api/auth/login` | 로그인(세션 쿠키 발급). 시도가 많으면 잠금 | 구현 | F-01 |
| POST | `/api/auth/logout` | 로그아웃 | 구현 | F-01, F-16 |
| POST | `/api/auth/password/forgot` | 비밀번호 재설정 메일. 다시 요청하면 이전 재설정 링크를 지운다 | 구현 | F-21 |
| GET | `/api/auth/password/reset/{token}` | 재설정 링크 확인 | 구현 | F-21 |
| POST | `/api/auth/password/reset` | 새 비밀번호 저장. 저장하면 그 사람의 재설정 링크를 모두 지운다 | 구현 | F-21 |

#### 소유자 (로그인 필요)

| Method | Path | Description | 상태 | 관련 |
|---|---|---|---|---|
| GET | `/api/me` | 현재 사용자(역할 · 사진 이용 동의 포함) | 구현 | F-01 |
| PUT | `/api/me/photo-consent` | 사진 이용 동의(브라우저 분석) · 철회 `{agreed}` | 구현 | N-01 |
| PUT | `/api/me/photo-consent` | 사진 동의 기록(분석 · 외부 전송을 한 번에, 둘 다 필수). 첫 사진을 올릴 때 받는다. 항목별 기록은 아직 없다(이슈 #56 A3) | 확인 필요 | PRD 5-1, F-20, N-01 |
| DELETE | `/api/me` | 계정과 모든 데이터 · 이미지 삭제 | 구현 | F-12 |
| GET | `/api/me/avatar` | 아바타 선택값(없으면 404) | 구현 | F-02, F-03 |
| PUT | `/api/me/avatar` | 아바타 선택값 저장(만들기 · 고치기 같은 요청) | 구현 | F-02, F-03 |
| GET | `/api/me/garments?kind=` | 옷장 목록. `kind=CANDIDATE`면 갖고 싶은 옷, 없으면 전부 | 구현 | F-04, F-05 |
| GET | `/api/me/garments/{id}` | 옷 하나(속성 · 템플릿 값 · 이미지 주소) | 구현 | F-04 |
| POST | `/api/me/garments` | `kind=REGISTER`: 빠르게 넣기 · 사진으로 넣기(최대 30벌, 201). `kind=CANDIDATE`: 갖고 싶은 옷 상품 사진(202 + 태깅 작업) | 구현 | F-04, F-05, F-11 |
| PATCH | `/api/me/garments/{id}` | 속성 · 색 · 사진 고치기 | 구현 | F-04 |
| DELETE | `/api/me/garments/{id}` | 옷 지우기(`deleted_at` 표시, `204`). 옷장 · 코디 추천에서 빠지고 저장한 코디 · 투표에는 "지운 옷"으로 남는다 | 구현 | R6, F-15 |
| PATCH | `/api/me/garments/{id}/purchase` | 구매 판단 `BUY` · `HOLD` · `SKIP` · `BOUGHT`. `BOUGHT`면 내 옷으로 옮김 | 구현 | F-05, F-11 |
| GET | `/api/images/{owner}/{file}` | 내 이미지(옷 · 내 모델 · 입혀 본 사진). 소유자만 | 구현 | N-04 |
| GET | `/api/jobs/{id}` | 태깅 작업 상태 | 구현 | F-11 |
| POST | `/api/jobs/{id}/retry` | 실패한 태깅 다시 시도 | 구현 | F-11 |
| POST | `/api/sessions` | 세션 만들기 `{purpose: RECOMMEND · PURCHASE}` | 구현 | F-06, F-11 |
| GET | `/api/sessions` | 추천을 받은 세션 최신순(코디 탭 · 홈 마감 투표 카드) | 구현 | 7-0 |
| GET | `/api/sessions/{id}` | 세션 하나 | 구현 | F-06 |
| PATCH | `/api/sessions/{id}` | 상황 · 날짜 · 지역 · 보완 칩 · 구매 후보. 모두 생략 · NULL 가능 | 구현 | F-06 |
| POST | `/api/sessions/{id}/recommendations` | 추천 실행 · 이번엔 빼기(`excludedIds`). 구매 고민 세션이면 후보 고정 비교 | 구현 | F-07~F-09, F-11 |
| GET | `/api/me/saved-outfits` | 저장한 코디 최신순 | 구현 | F-15 |
| PUT · DELETE | `/api/sessions/{id}/fits/{rank}/save` | 코디 저장 · 저장 해제 | 구현 | F-15 |
| GET | `/api/sessions/{id}/poll` | 내 투표(진행 · 마감, 득표는 마감 뒤) | 구현 | F-10 |
| POST | `/api/sessions/{id}/polls` | 투표 열기(세션당 한 번), 공유 토큰 발급. (2026-12-17: 공개 체크 없음. 입혀 본 코디는 투표가 열려 있는 동안 방문자에게 사진으로 보인다) | 구현 | F-10 |
| PATCH | `/api/sessions/{id}/polls/{pollId}` | 지금 마감 `{status: CLOSED}` | 구현 | F-10 |
| GET | `/api/fitting/status` | 제공자(`fake` · `fashn`) · 입혀 보기 하루 한도 · 오늘 쓴 횟수(`dailyLimit` · `usedToday`) · 아바타 만들기 하루 한도 · 오늘 쓴 횟수(`modelDailyLimit` · `modelUsedToday`) · 내 모델 · 가장 최근 내 모델 작업(`personJob`, 없으면 null) | 구현(제안 기능) | F-18, F-19 |
| POST | `/api/fitting/person-models` | 확인값 설명문 + 동의한 사진 참조로 내 모델 생성 (202 + 작업). 사진을 보내면 `photoConsent {version, photos: ["FACE", "BODY"]}` 필수, 없으면 400 `CONSENT_REQUIRED` | 구현 | F-18, F-20 |
| DELETE | `/api/fitting/model` | 내 모델 지우기 | 구현 | F-18, PRD 5-1 |
| POST | `/api/fitting/try-ons` | 입혀 보기(202 + 작업) | 구현(제안 기능) | F-19 |
| GET | `/api/fitting/jobs/{id}` | 내 모델 · 입혀 보기 작업 상태(물을 때 제공자 확인) | 구현 | F-18, F-19 |

#### 방문자 (로그인 없음)

| Method | Path | Description | 상태 | 관련 |
|---|---|---|---|---|
| GET | `/api/share/{shareToken}` | 투표 화면 데이터. 득표는 자기 투표 뒤 · 마감 뒤에만. 후보마다 `tryOnImageUrl`(입혀 본 사진이 있고 투표가 열려 있을 때만), `personImageUrl`(입혀 보지 않은 후보, 내 모델이 있고 열려 있을 때) | 구현 | F-10, N-03 |
| GET | `/api/share/{shareToken}/polls/{pollId}/model-image` | 주인의 내 모델 사진(투표가 열려 있을 때만, 아니면 404). 후보 `personImageUrl`이 가리킨다 | 구현(2026-12-17) | F-10 |
| GET | `/api/share/{shareToken}/polls/{pollId}/candidates/{letter}/image` | 후보 코디를 입힌 사진(방문자용. 투표가 열려 있을 때만, 아니면 404) | 구현(2026-12-17) | F-10 |
| PUT | `/api/share/{shareToken}/polls/{pollId}/vote` | 투표 · 선택 바꾸기(`X-Voter-Token`) | 구현 | F-10 |
| POST | `/api/share/{shareToken}/polls/{pollId}/notes` | 한마디 보내기. 투표한 사람만, 투표마다 3번까지, 마감 전만. 소유자에게만 간다(`X-Voter-Token`) | 구현 | F-10 |
| DELETE | `/api/share/{shareToken}/polls/{pollId}/notes/{noteId}` | 한마디 지우기. 지워도 보낸 횟수는 돌아오지 않는다 | 구현 | F-10 |
| POST | `/api/share/{shareToken}/polls/{pollId}/notes` | 한마디(80자, 투표 뒤, 3번까지) | 구현 | F-10 |
| DELETE | `/api/share/{shareToken}/polls/{pollId}/notes/{noteId}` | 내 한마디 지우기(진행 중에만) | 구현 | F-10 |

#### 공용 (로그인 없음)

| Method | Path | Description | 상태 | 관련 |
|---|---|---|---|---|
| GET | `/api/weather?date=&region=` | 날씨와 출처(예보 · 평년 · 계절) | 구현 | F-06, F-08, N-06 |
| POST | `/api/events` | 이벤트 한 건 저장(로그인 전 포함) | 구현 | F-13 |
| GET | `/api/regions?parent=` | 광역 → 시 · 군 목록 | 계획(지금은 화면 상수, 보안 설정에만 열려 있음) | 2-1 |

상황 칩 6개 · 이유 칩 · 빠르게 넣기 20개 목록은 화면 상수(`shared/model`)와 서버 상수가 같은 값을 쓴다. 따로 조회 API를 두지 않는다.

#### 운영자 (`role = ADMIN`)

| Method | Path | Description | 상태 | 관련 |
|---|---|---|---|---|
| GET | `/api/admin/summary?period=today\|7d\|30d` | 제품 KPI · 퍼널 · 마지막으로 본 화면 Top 5 | 구현 | F-14 |
| GET | `/api/admin/fitting/credits` | FASHN 남은 크레딧 | 구현(제안 기능) | N-13 |

PRD에 없어 만들지 않는 것: 기본 제공 옷 목록, 자유 입력 해석, 방문자의 사용자 코디 게시, 세션 목록 관리 · 세션 하나 삭제(부록 B), 공유 중단(부록 B).

### 4.2 Detailed Specification (주요 요청)

#### `PUT /api/me/avatar`

```json
{
  "gender": "FEMALE",
  "personalColor": "SUMMER_COOL",
  "parts": { "glasses": "NONE", "hair": { "length": "SHOULDER", "bangs": "NONE" } },
  "colors": { "skinTone": "SHADE_21", "hairColor": "BLACK" },
  "body": { "heightCm": 163, "buildLevel": "REGULAR", "boneType": "UNKNOWN" },
  "valueSources": { "skinTone": "EDITED", "buildLevel": "CHECK", "heightCm": "DEFAULT" },
  "assetVersion": "v1"
}
```

- **Response (200)**: 저장된 아바타. **Errors**: `400 VALIDATION_ERROR`(키 140~200 밖). 지운 값(`faceShape` · `eyes` · `lid` · `eyebrows` · `mouth` · `glassesColor` · `hair.cut` · `hair.perm` · `hair.tie` · `body.adjustments`)은 예전 화면이 보내도 무시한다(V5, 2026-12-16).
- 사진 관련 필드는 없다. 분석 결과는 `valueSources`의 값으로만 남는다. 값 이름의 정본은 [avatar.md](../../design/avatar.md) 1-3~1-8이다.

#### `POST /api/me/garments`

```json
{ "kind": "REGISTER",
  "items": [
    { "clientRef": "q-7f3a", "owner": "mine", "entry": "QUICK", "type": "SLACKS",
      "color": { "name": "…", "hex": "#1F1F1F", "source": "default" } },
    { "clientRef": "p-19c2", "owner": "mine", "entry": "PHOTO", "type": "SHIRT",
      "color": { "name": "…", "hex": "#F4F4F2", "source": "photo" },
      "attrs": { "…": "…" }, "needsCheck": false, "image": "data:image/png;base64,…" } ] }
```

- **Response (201)**: `{ "items": [ 저장한 옷 … ] }`. 같은 `clientRef`를 다시 보내면 새로 만들지 않고 저장된 옷을 준다.
- 사진은 브라우저가 잘라 낸 PNG만, 한 장 2MB 이하(N-07). 서버가 다시 저장해 메타데이터를 남기지 않는다.
- `kind = "CANDIDATE"`: `{ image, productUrl?, priceKrw?, memo? }` → **202** `{ "items": [ { "garmentId", "jobId", "tagStatus": "PENDING" } ] }`. 상품 사진은 1.2MB 이하.
- **Errors**: `400 VALIDATION_ERROR`(`fieldErrors["items[i]"]`), `413 PAYLOAD_TOO_LARGE`.
- 필드 이름의 정본은 [wardrobe.md](../../design/wardrobe.md) 1-5다.

#### `PATCH /api/sessions/{id}`

```json
{ "situationCode": "PRESENTATION_INTERVIEW", "targetDate": "2027-03-14",
  "regionCode": "경기도 수원시", "regionSource": "PICKED",
  "concernChips": [ "…부위 · 방향 칩…" ] }
```

- 모든 필드는 생략 · NULL 가능하다(F-06). 상황이 없으면 일상, 날짜가 없으면 오늘, 지역이 없으면 최근 지역, 그것도 없으면 계절 기준.
- 날짜는 오늘(KST) ~ 1년 뒤만 받는다. 지역 코드는 지금 화면이 쓰는 정식 명칭이다(행정 코드로 바꿀지는 12장).

#### `POST /api/sessions/{id}/recommendations`

**Request (선택)**: `{ "excludedIds": [1203] }` — 이번엔 뺄 옷, 최대 2벌. 안 보내면 저장된 결과를 준다.

```json
{
  "fits": [
    { "fitId": "F1", "rank": 1, "score": 82.5,
      "items": [ { "garmentId": 1201, "name": "흰 셔츠", "slot": "TOP", "type": "SHIRT",
                   "colorName": "화이트", "colorHex": "#F4F4F2", "template": { "…": "…" },
                   "imageUrl": "/api/images/…", "deleted": false } ],
      "reasons": { "chips": ["…"] }, "why": [ { "kind": "SITUATION", "text": "…" } ] } ],
  "weather": { "source": "FORECAST", "tempMax": 7.0, "tempMin": -4.0, "precipApplied": true },
  "carry": ["UMBRELLA"], "avoid": ["…"], "dropOk": { "1203": true },
  "missingSlots": [], "excludedIds": [1203]
}
```

- 1~2개면 있는 만큼, 0개면 `fits: []` + `missingSlots`(오류가 아니다). 화면은 [옷 넣기]를 보인다.
- 점수 · 체형 이름 · 몸 평가 말은 화면에 보이지 않는다(PRD 7-4). `score`는 테스트 · 정렬용이다.
- **Errors**: `409 DROP_TOO_FEW`(빼면 3개를 못 만듦), `400`(3벌 이상 빼기).

#### `POST /api/sessions/{id}/polls`

```json
{ "fitIds": ["F1", "F2", "F3"], "question": "면접에 뭐가 나을까?", "closesAt": "2026-12-15T21:00:00Z" }
```

- **Response (201)**: `{ "poll": { …, "shareToken" } }`. **Errors**: `409 POLL_EXISTS`(세션당 한 번), `409 CONFLICT`(추천 전), `400`(후보 2~3개 · 질문 40자 · 마감은 지금 이후).
- 마감 방식(1시간 · 3시간 · 오늘 밤 12시 · 직접)은 화면이 `closesAt`으로 바꿔 보낸다.

#### `PUT /api/share/{shareToken}/polls/{pollId}/vote`

**Headers**: `X-Voter-Token: <브라우저 무작위 값>` · **Request**: `{ "choice": "A", "reasonCodes": [] }`

- `choice`는 후보 글자 또는 "다 아쉬워요"이고, 이유 칩(0~2개)은 "다 아쉬워요"일 때만 받는다. 코드 값이 PRD · ERD의 `NONE`이 아니라 `NEITHER`다(구현과 다름, 이슈로 고침).
- **Errors**: `409 POLL_CLOSED`, `400 VALIDATION_ERROR`(목록 밖 선택 · 칩).

#### `POST /api/fitting/person-models` (F-18)

**Request**: 확인된 값과 선택 동의한 이미지 참조를 전송한다. `{ "gender":"FEMALE", "heightCm":161, "buildLevel":"REGULAR", "imageReference":"data:image/jpeg;base64,…", "faceReference":"data:image/jpeg;base64,…" }`. 참조는 각각 선택이다.

```json
{ "jobId": "8f0c…", "kind": "PERSON_MODEL", "status": "RUNNING", "provider": "fashn",
  "imageUrl": null, "elapsedMs": 120, "error": null }
```

- 설명문은 서버가 저장된 아바타 값으로 만든다. 사용자 입력 문장을 받지 않는다.
- 사진 참조는 생성 요청에만 포함하며 전신 사진을 완성 모델로 직접 저장하는 흐름은 사용하지 않는다.
- **Errors**: `409 AVATAR_REQUIRED`, `409 MODEL_IN_PROGRESS`(이미 만드는 중), `429 DAILY_LIMIT`(아바타 만들기 하루 3회, `details.dailyLimit` · `details.kind`), `429 RATE_LIMITED`(제공자 요청 한도), `400 VALIDATION_ERROR`(`IMAGE_FORMAT` · `TOO_LARGE`: jpeg · png · webp, 10MB), `502 AI_UNAVAILABLE`(키 · 크레딧 문제).
- 생성 설명문은 요청에 포함된 값으로 구성되며, 클라이언트는 아바타 저장 후 같은 확인값을 전달한다.

#### `POST /api/fitting/try-ons` (F-19, 제안)

```json
{ "garmentId": 1201, "precise": false }
```

- 사람 이미지는 내 모델(`person_model`)이다. 옷은 사진 있는 내 옷 · 갖고 싶은 옷만(`garmentId`). 엔진은 서버가 옷 종류로 고른다(2.1-2).
- 지금 구현은 `personImage` · `garmentImage` + `category`(data URI) · `quality` · `prompt`도 받는다. 시제품 실험용이라 화면은 쓰지 않는다. `personImage`는 앞 옷을 입힌 결과를 이어 입힐 때만 쓰고, 우리 저장소의 내 결과만 받도록 좁힌다(제안, 12장).
- **Errors**: `409 MODEL_REQUIRED`, `409 GARMENT_PHOTO_REQUIRED`, `404 NOT_FOUND`(남의 옷), `429 DAILY_LIMIT`, `502 AI_UNAVAILABLE`.

#### `GET /api/fitting/jobs/{id}`

```json
{ "jobId": "8f0c…", "kind": "TRY_ON", "status": "FAILED", "provider": "fashn", "imageUrl": null,
  "elapsedMs": 31200, "error": { "code": "IMAGE_UNREADABLE", "message": "사진에서 사람이나 옷을 찾지 못했어요. 다른 사진으로 해 볼까요?" } }
```

- `status`: `RUNNING` · `SUCCEEDED` · `FAILED`. 성공이면 `imageUrl`이 우리 저장소 주소다.

#### `POST /api/events` (F-13)

```json
{ "name": "screen_viewed", "occurred_at": "2026-12-15T09:12:03Z", "visit_key": "v-…",
  "screen_id": "entry", "props": {} }
```

- 이름은 `대상_동작` snake_case여야 한다. PRD 11-2 허용 목록으로 거르는 것은 계획이다(지금은 형식만 본다, 구현과 다름).
- `props`는 4,000자 이하. 사진 · 한마디 내용 · 이름 · 이메일 · 정확한 위치를 넣지 않는다(N-14).

#### `GET /api/admin/summary?period=7d` (F-14)

- 기간 안 이벤트로 제품 KPI 12개(PRD 11-4)를 세고 각 줄에 `stage`를 붙인다: `mvp` 5개(첫 화면 이탈률 · 아바타 완성률 · 옷장 최소 조건 달성률 · 코디 준비 진입률 · 7일 재사용률)는 화면에 카드로 펼치고, `next` 7개는 "다음 단계"로 접는다. 그리고 퍼널 표(단계 · 들어온 수 · 다음 단계 비율 · 여기서 끝난 방문), 마지막으로 본 화면 Top 5를 준다. 분모가 0이면 `null`(화면은 "–"). 운영자 계정의 이벤트는 뺀다(운영자가 한 번이라도 쓴 `visit_key`의 로그인 전 이벤트까지, 운영자의 옷장 · 투표도). 처음 한 바퀴 완료율은 화면이 퍼널 첫 단계 → 마지막 단계로 계산한다.

### 4.3 공통 규칙

- 소유자 API는 로그인 사용자와 소유자가 다르면 **404**로 응답한다(존재를 드러내지 않음).
- 쓰기 요청(POST · PUT · PATCH · DELETE)은 CSRF 헤더가 있어야 한다. 방문자 · 이벤트 API도 같다.
- 이미지는 JSON 안의 data URI로 받는다. 서버는 외부 주소를 받아 대신 가져오지 않는다.
- 외부 API 키는 서버 환경 변수 · `backend/.env`에만 둔다. 응답 · 로그에 남기지 않는다(N-13).
- 날씨를 담은 화면에는 Open-Meteo 출처를 표시하고, 평년값이면 "평년"을 표시한다(N-06).
- 가상 피팅 하루 횟수는 사용자당 오늘(KST) 시작한 작업을 종류별로 따로 센다: 입혀 보기 20회(`FITTING_DAILY_LIMIT`), 내 모델 만들기 3회(`FITTING_MODEL_DAILY_LIMIT`). 입혀 보기를 다 써도 아바타는 만들 수 있다. 실패한 작업은 세지 않는다. 운영자는 제한이 없다(이슈 #56 A5 · C3).

---

## 5. UI/UX Design

화면 배치 · 문구의 정본은 팀 UI 설계 문서(아티팩트 "FitMe UI")와 PRD 7장이다. 이 장은 화면 ID와 경로, 쓰는 API만 잇는다. 탭이 보이는 화면과 단계 화면의 구분은 PRD 7-0을 따른다.

### 5.1 화면 목록 (PRD 7장 화면 ID 기준)

| ID | 화면 | 경로 (구현) | 사용 API | 관련 |
|---|---|---|---|---|
| entry | 첫 화면 · 코디 결과 예시 | `/`, `/example` | `POST /api/events` | F-13 |
| — | 가입 · 메일 인증 · 로그인 · 비밀번호 재설정 | `/signup`, `/signup/verify`, `/verify`, `/login`, `/password/*` | `/api/auth/*` | F-01, F-21 |
| H1 | 홈 | `/home` | `GET /api/me`, `GET /api/sessions`, `GET /api/me/saved-outfits`, `GET /api/me/garments` | 7-0 |
| H2 | 내 아바타(동의 철회 · 로그아웃 · 계정 삭제 · 내 모델) | `/avatar` | `GET /api/me/avatar`, `PUT /api/me/photo-consent`, `DELETE /api/me`, `/api/fitting/*`(제안) | F-12, F-18 |
| 1-1 · 1-4 · 1-8 · 1-10 | 아바타 만들기(얼굴 사진 · 얼굴 값 확인 · 몸 정보 · 최종 확인) | `/start`, `/avatar/new`, `/avatar/edit`(1-4부터) | `PUT /api/me/photo-consent`, `PUT /api/me/avatar`. 분석은 브라우저 | F-02, F-03, F-16 |
| 1-10 · H2 내 모델 | 동의한 사진 보내기 안내 · [아바타 만들기] · 만드는 중(나가도 계속) · 완성 · 실패. 앱 전체에 완성 알림 하나 | 1-10 · H2 안. 예전 `/avatar/model`은 `/avatar/edit`로 보냄 | `POST /api/fitting/person-models`, `GET /api/fitting/status`, `GET /api/fitting/jobs/{id}` | F-18 |
| R0 · Q1 · Q2 | 넣는 방법 · 빠르게 넣기(목록 체크 · 한 벌씩) | `/closet/new` | `POST /api/me/garments`(REGISTER, QUICK) | F-04 |
| R1 ~ R5 | 사진으로 넣기(등록 방법 · 옷 찾기 · 색 확인 · 요약 · 겹치는 옷) | `/closet/new` | `POST /api/me/garments`(REGISTER, PHOTO / CANDIDATE), `GET /api/jobs/{id}` | F-04, F-05, F-17 |
| R6 | 옷장(내 옷 · 갖고 싶은 옷 · 저장한 코디) | `/closet` | `GET /api/me/garments`, `PATCH /api/me/garments/{id}`(옷 수정), `DELETE /api/me/garments/{id}`(옷 빼기), `GET /api/me/saved-outfits`, `PATCH …/purchase`, 저장 해제 | F-05, F-15 |
| 2-1 · ② | 코디 준비(상황 · 날짜 · 지역 / 어떻게 보이고 싶나요) | `/sessions/new`, `/sessions/:id/input` | `POST`/`PATCH /api/sessions`, `GET /api/weather` | F-06 |
| C3 | 코디 결과(BEST · 2 · 3, 날씨 줄, 챙기세요 · 피하는 게 좋아요, 사진 카드, 빼기, 저장, 투표 입구) | `/sessions/:id/result`, `/coordi` | `POST …/recommendations`, `PUT`/`DELETE …/fits/{rank}/save` | F-07~F-09, F-15 |
| 코디 입혀 본 사진 | 코디를 내 모델에 한 번에 입힌 사진, 없으면 [입혀 보기], 실패하면 견본 옷 사진 + [다시 입혀 보기] | C3 · 투표 결과 · 저장한 코디 · 구매 고민 | `GET` · `POST /api/fitting/outfit-try-ons`, `GET /api/fitting/jobs/{id}` | F-19 |
| 투표 만들기 · 진행 중 | 후보 2~3개 · 질문 · 마감 / 링크 복사 · 참여 수 · [지금 마감] · 마감 결과 | `/sessions/:id/poll/new`, `/sessions/:id/poll` | `POST …/polls`, `GET …/poll`, `PATCH …/polls/{pollId}` | F-10 |
| 투표(방문자) | 로그인 없이 투표 · 한마디 · [나도 코디 추천받기] | `/s/:shareToken` | `/api/share/*` | F-10, N-03 |
| 구매 고민 | 후보 1벌 → 함께 입을 코디 → 비슷한 옷 → 판단 | `/sessions/:id/purchase` | `POST /api/sessions`(PURCHASE), `POST …/recommendations`, `PATCH …/purchase` | F-11 |
| A-1 | 관리자(운영자만). [제안] 2026-12-18 변경: 운영자 계정으로 로그인했을 때만 하단 탭에 [관리자 기능]이 보이고, 누르면 관리자 로그인 없이 바로 집계가 열린다(`useMe().role === 'ADMIN'`). 로그인하지 않았거나 일반 계정이면 관리자 로그인(`AdminLogin`)을 보이고, 운영자로 로그인해야 집계가 열린다. 일반 계정은 "운영자 계정이 아니에요". 첫 화면(entry)의 [관리자 기능] 버튼은 뺐다. 이전 [확정]: 지금 계정과 관계없이 매번 관리자 로그인부터 | `/admin` | `POST /api/auth/login` → `GET /api/me`(역할 확인) → `GET /api/admin/summary` | F-14 |

F2 친구 꾸미기는 미정이라 화면 · API를 두지 않는다(PRD 7-5).

### 5.2 User Flow

PRD 6장 그림을 따른다. 큰 흐름만 적는다.

```
첫 사용: 첫 화면 → 가입 · 로그인 → 아바타 1-1~1-10(사진은 선택) → 옷장 최소 조건(상의 + 하의·원피스 + 신발)?
         ├ 미충족 → R0 빠르게 넣기 또는 사진으로 넣기 → 다시 확인
         └ 충족 → 2-1 → ② → C3 코디 3개 + BEST → 저장 또는 친구 투표 열기 → (방문자) 투표 · 한마디
재방문: 로그인 → 홈 → 코디 추천 · 구매 고민 · 옷장(저장한 코디) · 아바타 수정
실사 보기(제안): 1-10 · H2 → 내 모델 → C3에서 고른 코디 입혀 보기
운영자: 이벤트 로그 → A-1 → 이탈이 큰 화면을 다음 판에서 고침
```

### 5.3 프론트엔드 공용 모듈

| 모듈 | 위치 | 책임 |
|---|---|---|
| API 클라이언트 · 가짜 API | `src/shared/api/` (`client.js`, `mock/`) | `fetch`, CSRF 헤더, 오류 변환, `VITE_API_MOCK` 전환 |
| 이벤트 전송 | `src/shared/api/eventLog.js` | 방문 키 · 화면 ID를 붙여 `POST /api/events` |
| 아바타 자리 | `src/shared/renderer/` (`FitAvatar.jsx`, `usePersonImage.js`) | 실사 내 모델 사진, 없으면 예시 모델 사진(`src/assets/avatar/sample-model.jpg` 여성 · `sample-model-male.jpg` 남성 중 고른 것, 불러오기 실패 때도). 기본 옷차림이 아니면 견본 옷 사진을 옆에 보인다. 2D SVG 렌더러(`buildAvatarSvg.js` 등)는 2026-12-16에 지웠다 |
| 사진 분석 | `src/shared/vision/mediapipe.js` | MediaPipe 모델 불러오기 · 분석 |
| 이어 하기 저장 | `src/shared/storage/` (`drafts.js`) | F-16 · F-17 기기 저장, 로그아웃 때 지움 |
| 화면 틀 · 공용 UI | `src/shared/ui/` (`Screen`, `TabBar`, `TopBar`, `Sheet`, `Toast` …) | 하단 탭(홈 · 코디 · 옷장 · 내 아바타 4칸, 운영자 계정이면 관리자 기능까지 5칸. 2026-12-18 [제안] 변경, `TabBar`가 `useMe().role`로 거름) · 단계 화면 틀 · 시트 · 토스트 |
| 기준 값 | `src/shared/model/` | 상황 6개, 옷 종류 · 색, 투표 이유 칩, 날씨 출처 |

### 5.4 Page UI Checklist

> 핵심 규칙만 적는다. 화면 요소 전체는 PRD 7장 표에 있다.

#### 2-1 상황 · 날짜 · 지역
- [ ] 상황 칩 6개 중 하나, 안 고르면 일상. [기타] · 자유 입력 없음
- [ ] 날짜: 오늘 ~ 1년 뒤. 지역: 광역 → 시 · 군. 모두 건너뛸 수 있다(F-06)
- [ ] 날씨 줄에 출처(예보 / 평년 / 날씨 미반영)

#### C3 코디 결과
- [ ] BEST · 코디 2 · 코디 3 탭, 탭 전환 0.5초 이내(N-02), 서버 다시 안 부름
- [ ] 챙기세요 · 피하는 게 좋아요 묶음마다 최대 3개
- [ ] 사진 카드(실제 옷), 근거는 고른 입력과 결과만(점수 · 체형 이름 숨김)
- [ ] 옷 탭 → [이번엔 빼고 다시 고르기] 최대 2벌, [이 코디 저장], [친구에게 투표 맡기기]
- [ ] 0개면 "상의 + 하의(또는 원피스)와 신발이 1벌 이상 있어야 해요" + [옷 넣기]
- [ ] (제안) 입혀 본 사진: 하의 → 상의 → 신발 → 아우터 진행 표시, 빠르게 넣은 옷은 견본 옷 사진으로(2026-12-16 확정. 이전: 2D 아바타로만)

#### 1-1 · 1-8 사진, 1-10 최종 확인
- [ ] 사진 동의(분석 · 외부 전송, 각각 체크, 둘 다 필수)는 첫 사진을 올릴 때 한 번 받는다. 1-10에서는 다시 고르지 않는다(F-20, 2026-12-18).
- [ ] 사진 이용 동의(가입 때 또는 사진을 고를 때, 계정당 한 번) 전에는 파일 선택을 열지 않는다
- [ ] [아바타 만들기] 전에는 외부로 아무것도 보내지 않고, 동의한 사진만 보낸다. "본인 사진만" 안내
- [ ] 사진이 채운 값은 1-4 · 1-8에서 칩으로 보이고 고칠 수 있다. 사진을 지우면 직접 고르지 않은 값만 되돌린다
- [ ] 만드는 중에 나가도 결과가 저장되고 알림이 뜬다

---

## 6. Error Handling

### 6.1 Error Code Definition

| HTTP | `error.code` | 원인 | 화면 처리 |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | 형식 · 범위 위반(`details.fieldErrors`) | 해당 입력란에 표시 |
| 401 | `UNAUTHENTICATED` | 로그인 필요, 다른 기기에서 계정을 지움 | 로그인 화면으로(F-01) |
| 401 | `INVALID_CREDENTIALS` | 이메일 · 비밀번호 틀림 | 로그인 화면 안내 |
| 403 | `EMAIL_NOT_VERIFIED` | 메일 인증 전 로그인 | 인증 메일 다시 보내기 |
| 403 | `CSRF_INVALID` | CSRF 토큰 없음 | 새로고침 안내 |
| 403 | `VOTE_REQUIRED` | 투표 전 한마디 | 투표 먼저 |
| 404 | `NOT_FOUND` | 없음 · 남의 자원 · 없는 공유 링크 | "찾을 수 없어요" |
| 409 | `EMAIL_TAKEN` | 이미 가입한 이메일 | 로그인으로 |
| 409 | `DROP_TOO_FEW` | 빼면 코디 3개를 못 만듦 | 칩을 되돌림 |
| 409 | `POLL_EXISTS` · `POLL_CLOSED` · `NOTE_LIMIT` | 세션당 투표 한 번, 마감된 투표, 한마디 3번 초과 | 원인 문구 |
| 409 | `CONFLICT` | 추천 전 투표 열기, 태깅 전 구매 고민 | 원인 문구 |
| 409 | `AVATAR_REQUIRED` | 아바타 없이 내 모델 만들기(F-18) | [아바타 만들기] |
| 409 | `MODEL_IN_PROGRESS` | 내 모델을 만드는 중에 또 만들기(F-18) | "이미 만들고 있어요" |
| 409 | `MODEL_REQUIRED` | 내 모델 없이 입혀 보기 | [내 모델 만들기] |
| 409 | `GARMENT_PHOTO_REQUIRED` | 사진 없는 옷(빠르게 넣은 옷) 입혀 보기 | "사진을 붙이면 입혀 볼 수 있어요" |
| 410 | `TOKEN_EXPIRED` · `TOKEN_INVALID` | 메일 링크 만료 · 사용함 | 다시 보내기 |
| 413 | `PAYLOAD_TOO_LARGE` | 사진 크기 초과 | 다시 고르기 |
| 429 | `LOGIN_LOCKED` | 로그인 시도 초과 | 잠시 뒤 |
| 429 | `DAILY_LIMIT` | 하루 횟수 초과(입혀 보기 20회 · 아바타 만들기 3회 따로). `details.dailyLimit` · `details.kind` | 입혀 보기: "오늘 입혀 보기를 모두 썼어요. 내일 다시 할 수 있어요"(F-19) · 아바타: "오늘 아바타를 만들 수 있는 횟수를 다 썼어요. 내일 다시 만들 수 있어요" |
| 429 | `RATE_LIMITED` | 제공자 요청 한도 · 방문자 쓰기 한도 | 잠시 뒤 다시 |
| 502 | `AI_UNAVAILABLE` | FASHN 키 오류 · 크레딧 부족 · 제공자 장애(제출 거절) | "잠시 뒤에 다시"(크레딧 부족은 운영 문제라 사용자에게 드러내지 않음). 서버 로그에 경고 |
| 500 | `INTERNAL_ERROR` | 서버 오류 | 공통 오류 화면 |

- 추천 결과가 3개 미만인 것은 오류가 아니라 정상 응답(`fits` 1~2개 또는 빈 목록 + `missingSlots`)이다.
- 날씨를 못 받으면 오류로 올리지 않는다. 평년값 → 계절 기준으로 내려가고 출처에 적는다.
- **작업 실패는 API 오류가 아니다.** 작업 상태 `FAILED` + `error.code`로 보인다:

| 작업 `error.code` | 원인 | 화면 처리 |
|---|---|---|
| `IMAGE_UNREADABLE` | 사람 · 옷을 찾지 못함(포즈 · 이미지 문제) | 다른 사진 고르기 · [다시 찍기] |
| `AI_REJECTED` | 제공자 콘텐츠 검사에서 거절 | "이 사진은 처리할 수 없어요" |
| `AI_TIMEOUT` | 180초 안에 끝나지 않음 | [다시 시도] |
| `AI_FAILED` | 그 밖의 제공자 실패, 결과 이미지 없음, 제공자를 바꿔 다시 켬 | [다시 시도] |

- 실패한 작업은 과금되지 않아 하루 횟수에 세지 않는다(PRD F-19).

### 6.2 Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "키는 140~200cm로 입력해 주세요",
    "details": { "fieldErrors": { "body.heightCm": "키는 140~200cm로 입력해 주세요" } }
  }
}
```

- `@RestControllerAdvice` 한 곳(`ApiExceptionHandler`)에서 만든다. 보안 필터의 401 · 403도 같은 모양이다.

---

## 7. Security Considerations

- [ ] **권한**: PRD 4-4 표를 서버에서 검사한다. `/api/admin/**`는 `ADMIN` 역할만, `/api/auth/**` · `/api/share/**` · `/api/events` · `/api/weather`만 로그인 없이 연다. 소유자 자원은 SQL에 소유자 조건을 늘 건다. 역할 × 동작 전 행을 자동 테스트한다(N-03).
- [ ] **공유 토큰**: 추측할 수 없는 UUID. 투표자 토큰은 해시만 저장한다.
- [ ] **세션 쿠키 · CSRF**: HttpOnly · SameSite=Lax(배포는 Secure), 14일. CSRF 토큰은 쿠키(`XSRF-TOKEN`)로 받아 헤더로 보낸다.
- [ ] **비밀번호**: 해시로만 저장, 로그인 잠금, 메일 링크 토큰도 해시로만 저장한다.
- [ ] **사진 분석**: 얼굴·전신 사진은 브라우저 분석에 동의한 뒤 로컬에서 처리한다. 거부하면 기본값 칩으로 이어가고 수정할 수 있다. 원본·랜드마크는 서버에 저장하지 않는다(N-01, F-20).
- [ ] **사진 해외 전송(PRD 5-1)**: 내 모델 생성 시 얼굴·전신별로 외부 전송 동의를 받는다. 동의한 참조만 `face_reference`·`image_reference`에 포함한다. 동의 사진이 없으면 설명문만 보낸다. 서버는 브라우저가 보내지 않은 참조 사진을 전송하지 않는다. 개인정보 고지에는 FASHN 수신처·목적·보관·삭제 정책을 설명한다.
- [ ] **본인 사진만**: 타인 · 연예인 사진 금지 안내, 신고 경로. 결과 사진을 발표 자료 · 저장소에 올릴 때 당사자 동의.
- [ ] **EXIF · 메타데이터 제거**: 옷 PNG는 서버가 다시 저장해 메타데이터를 남기지 않는다(N-07). FASHN으로 보내는 사람 사진은 보내기 전에 위치 정보(EXIF)를 지운다(제안: 브라우저가 캔버스로 다시 그려 보내고, 서버도 다시 인코딩).
- [ ] **업로드 검사**: 확장자가 아니라 앞 바이트로 형식 검사(png · jpeg · webp), 크기 상한(옷 PNG 2MB, 상품 사진 1.2MB, 가상 피팅 입력 10MB), 저장 키는 서버가 만든 UUID. 외부 주소를 받아 서버가 대신 가져오지 않는다(SSRF 방지).
- [ ] **이미지 접근**: 소유자만 `/api/images/{owner}/{file}`로 읽는다. 이미지는 EC2 로컬 디스크에 비공개로 둔다(S3 안 씀). 만료 주소(N-04)는 아직 아니다(12.2의 4).
- [ ] **외부 키**: `FASHN_API_KEY`, 메일 · DB 비밀번호, 운영자 계정은 서버 환경 변수나 `backend/.env`(Git 제외)에만 둔다. 프론트 번들에 넣지 않는다. 키는 용도(개발 · 데모 · 운영)와 사람마다 나누고, 노출되면 대시보드에서 바로 폐기한다(N-13).
- [ ] **비용 막기**: 가상 피팅은 로그인 필수, 입혀 보기 하루 20회(`FITTING_DAILY_LIMIT`) · 아바타 만들기 하루 3회(`FITTING_MODEL_DAILY_LIMIT`), 제공자에게 묻는 간격 1.5초, 작업 시간 제한 180초.
- [ ] **방문자 입력**: 투표 선택 · 이유 칩을 서버 목록과 대조, 한마디 80자 · 3번(N-07). 요청 수 제한은 계획.
- [ ] **이벤트 로그**: 이름 · 이메일 · 사진 · 글 내용을 넣지 않는다. 90일 뒤 지운다(N-14).
- [ ] **HTTPS**: 브라우저 → Vercel은 HTTPS. Vercel → EC2(Nginx)는 아직 HTTP라 암호화되지 않는다. 도메인을 붙이고 Nginx에서 TLS를 종료(certbot)한 뒤 `vercel.json` 목적지를 `https://`로 바꾼다(12.2).

---

## 8. Test Plan

### 8.1 Test Scope

| Type | Target | Tool | Phase |
|---|---|---|---|
| 단위 | 추천 엔진(조합 · 빼기 · 점수 · 서로 다른 3개 · 결정성), 날씨 규칙 경계값, 설명문 만들기, 엔진 고르기 | JUnit 5 | Do |
| 통합 | 마이그레이션 · CASCADE 삭제 · 권한 매트릭스 · 가상 피팅(가짜 제공자) | Spring Boot Test + Testcontainers | Do |
| 외부 연동 | Open-Meteo · FASHN 어댑터 성공 · 실패 · 시간 초과 | 가짜 HTTP 서버 | Do |
| 모듈 경계 | 2.3-2 규칙 | Spring Modulith | Do |
| 단위 (프론트) | 렌더러 입력 → SVG, 이어 하기 저장, 폴링 훅 | Vitest (계획) | Do |
| E2E · 성능 | 핵심 흐름, 탭 전환 0.5초(N-02, 390×844 · CPU 4배 감속), 네트워크 기록의 사진 요청(N-01) | Playwright (계획) | Do |

### 8.2 기능 요구사항별 테스트 (PRD 8-3 인수 조건)

| F-ID | 시나리오 (Given · When · Then) | 수준 |
|---|---|---|
| F-01 | 로그인하지 않은 사람이 `/api/me/garments`를 부르면 401 `UNAUTHENTICATED`, 화면은 로그인으로 | 통합 · E2E |
| F-02 | 동의한 사용자가 사진을 고르면 20초 안에 값이 채워지거나 중단 안내. 분석하는 동안 서버 요청에 사진이 없다 | E2E |
| F-03 | [사진 없이 직접 고를게요] → 기본값으로 1-10까지, `PUT /api/me/avatar` 200 | E2E |
| F-04 | 옷 0벌 · 빠르게 넣기로 상의 · 하의 · 신발 → 201, 홈 버튼이 [코디 추천]. 같은 `clientRef` 두 번이면 한 벌 | 통합 |
| F-05 | 갖고 싶은 옷은 추천 결과에 없다. `BOUGHT` 뒤 다음 추천부터 쓰인다 | 단위 · 통합 |
| F-06 | `PATCH` 본문 없이 추천 → 일상 · 오늘 · 최근 지역(없으면 계절)으로 C3 | 통합 |
| F-07 | 같은 옷장 · 같은 입력으로 두 번 → 같은 3개와 BEST, 서로 2자리 이상 다름. 못 만들면 빈 목록 + `missingSlots` | 단위 |
| F-08 | 비 60% · 1mm → 흰 신발 · 스웨이드 빠짐 + 우산. 60% · 0.5mm → 옷 그대로, 우산만(FIXTURE 경계값) | 단위 |
| F-09 | 1벌 빼기 → 그 옷 없는 새 3개. 3벌째는 400. 빼면 3개가 안 되면 409 `DROP_TOO_FEW` | 통합 |
| F-10 | 방문자 한 표(브라우저당 1표, 선택 바꾸기는 같은 행). 진행 중 득표는 자기 투표 뒤에만, 마감 뒤 누구나. 한마디는 소유자만 읽음. 마감 뒤 투표는 409 | 통합 |
| F-11 | 구매 후보 `BOUGHT` → 내 옷으로 옮겨짐 | 통합 |
| F-12 | 옷 · 세션 · 내 모델 · 입혀 본 사진이 있는 계정 삭제 → 연결 행 0, 옷 · 내 모델 · 입혀 본 사진 주소가 404 | 통합 |
| F-13 | 로그인 전 첫 화면 → `event_log` 1행(방문 키 · 화면 ID · 이름), 사진 · 한마디 · 위치 없음 | 통합 · E2E |
| F-14 | 운영자가 기간을 고르면 KPI · 퍼널 수가 이벤트 로그 집계와 같다. 일반 사용자는 403 | 통합 |
| F-15 | 코디 2개 저장 → 최신순 2개가 저장 때 옷 · 날씨 그대로. 저장 해제하면 빠짐. 지운 옷이 든 코디는 `deleted: true` | 통합 |
| F-16 | 1-8까지 고르고 닫음 → 1-1에서 [이어서 만들기]로 1-8. 사진은 남지 않고 저장 · 로그아웃이면 지워짐 | 프론트 단위 · E2E |
| F-17 | R3에서 [저장하고 나가기] → 다시 들어오면 찾은 옷 · 고른 색 그대로 R3. 원본 사진은 없음, 7일 뒤 지워짐 | 프론트 단위 · E2E |
| F-18 | 아래 8.3 | 통합 · E2E |
| F-19 | 내 모델 + 사진 있는 상의 1벌 → 1분 안에 결과 저장 또는 실패 안내. 입혀 보기 20회 · 아바타 만들기 3회를 따로 세고 넘으면 429 `DAILY_LIMIT`. 실패는 횟수에 세지 않는다. 사진 없는 옷은 409 `GARMENT_PHOTO_REQUIRED` | 통합(가짜 제공자) |
| F-20 | 분석 미동의는 기본값 칩 흐름. 사진 동의(둘 다)가 있으면 얼굴 · 전신 참조를 요청에 반영하고 미동의 사진 전송 0건. 5회 분석 실패 뒤 사진 없이 진행 | 단위(가입 API 검증) · E2E(가입 → 1-10) |

### 8.3 F-18 사진·동의 분기 확인 기준

가짜 제공자 요청과 브라우저 네트워크 요청을 확인한다.

| 조건 | 요청 확인 |
|---|---|
| 사진 없음·분석 미동의·5회 실패 | 설명문만 포함, 이미지 참조 없음 |
| 얼굴만 외부 전송 동의 | 설명문 + `face_reference`, 전신 참조 없음 |
| 전신만 외부 전송 동의 | 설명문 + `image_reference`, 얼굴 참조 없음 |
| 얼굴·전신 모두 동의 | 설명문 + 두 참조 이미지 |
| 둘 다 사진 있으나 한 장만 동의 | 동의한 한 장만 포함 |
| 키 입력 | 입력 키를 설명문·추천에 반영 |
| 미동의 참조 사진 | 네트워크 요청에 미동의 사진이 없어야 함 |

### 8.4 경계값 · 결정성 (추천 엔진 단위)

- 날짜 = 오늘 + 14일 → 예보, + 15일 → 평년값(ADR-001).
- 지역 없음 → `weather_result.source = SEASON`, 강수 규칙 미적용.
- 강수 확률 60% **그리고** 1mm 이상일 때만 흰 신발 · 스웨이드를 뺀다. 우산 카드는 둘 중 하나만 넘어도(F-08).
- 후보에 갖고 싶은 옷 · 이번에 뺀 옷 · 지운 옷이 없다.
- 규칙 FIXTURE 100% 통과(N-09). 백엔드 테스트 커버리지 70% 이상(N-09, 제안).

### 8.5 Seed Data Requirements

| Entity | Minimum | Key Fields |
|---|:-:|---|
| `situation` | 6 | 격식 범위 · 목표 |
| `region` | 광역 3 + 기초 6 | 특별자치시 1 포함 |
| `climate_normal` | 1지점 × 366 | 평년 최고 · 최저 |
| `garment_template` | 상의 · 하의 각 1 | 시범 2개(반팔 티 · 와이드 바지) |
| `garment`(테스트 옷장) | 슬롯마다 2~4벌, 사진 있는 옷 · 빠르게 넣은 옷 섞어서 | 색 60칸 · 격식 · 보온 |
| 날씨 FIXTURE | 봄 · 여름 · 가을 · 겨울 · 비 · 눈 · 경계값 | 저장 응답 JSON |
| 가상 피팅 | 가짜 제공자, 테스트 이미지(가상 인물) | 실제 사람 사진을 쓰지 않는다 |

---

## 9. Architecture Layers

### 9.1 백엔드

| Layer | 책임 | 위치 |
|---|---|---|
| Web | Controller, 요청 검증, 응답 Map | `{module}/*Controller.java` |
| Service · Store | 트랜잭션, 소유자 조건, SQL(`JdbcClient`) | `{module}/*Service.java`, `*Store.java` |
| Domain | 순수 규칙 | `recommend/Engine.java` · `WeatherRules.java`, `fitting/PersonPrompt.java` |
| Port · Adapter | 외부 API | `fitting/port/`, `fitting/adapter/`, `weather/`(Open-Meteo), `wardrobe/ImageStore` |
| Migration | 스키마 | `src/main/resources/db/migration/V*__*.sql` |

- `recommend`는 Domain만 있다(Web · 저장 없음).
- 포트 구현은 설정(`fitting.provider`: `auto` · `fake` · `fashn`)으로 바꾼다.

### 9.2 프론트엔드

| Layer | 책임 | 위치 |
|---|---|---|
| Page | 라우트 화면 | `src/features/{feature}/` |
| Component | 화면 조각 | `src/features/{feature}/`, `src/shared/ui/` |
| Hook · Query | TanStack Query 훅, 폼 상태 | `src/shared/api/use*.js`, `src/features/{feature}/` |
| API | `fetch` 래퍼 · 가짜 API · 오류 변환 | `src/shared/api/` |
| Renderer | 아바타 자리(실사 내 모델 · 예시 모델 사진 + 견본 옷 사진). 2D 그림은 없다(2026-12-16) | `src/shared/renderer/` |
| Vision | MediaPipe 분석 | `src/shared/vision/` |
| Storage | 이 기기 저장(이어 하기) | `src/shared/storage/` |

- 페이지가 `fetch`를 직접 부르지 않는다. `features` 사이에서 서로 import하지 않고, 공용은 `shared`로 옮긴다.

---

## 10. Coding Convention Reference

### 10.1 Naming

| Target | Rule | Example |
|---|---|---|
| React 컴포넌트 · 파일 | PascalCase | `FitAvatar.jsx` |
| 훅 | `use` + camelCase | `useSavedOutfits.js` |
| JS 유틸 | camelCase | `usePersonImage.js` |
| Java 클래스 | PascalCase | `FittingService` |
| Java 패키지 | 소문자 | `org.fitme.backend.fitting` |
| DB 테이블 · 컬럼 | snake_case, 단수 | `style_session.target_date` |
| API 경로 | 소문자 복수 명사, kebab-case | `/api/me/saved-outfits` |
| JSON 필드 | camelCase(이벤트 본문만 PRD 11-2대로 snake_case) | `targetDate`, `visit_key` |
| 코드 값(enum) | UPPER_SNAKE_CASE | `PRESENTATION_INTERVIEW`, `PERSON_MODEL` |
| 이벤트 이름 | `대상_동작`, 과거형 snake_case | `garment_saved`, `person_model_created` |

용어는 [glossary.md](../../glossary.md)를 따른다(세션 = `style_session`, 코디 = `outfit`, 내 모델 = `person_model`).

### 10.2 Environment Variables

| Variable | Purpose | Scope |
|---|---|---|
| `VITE_API_MOCK` | 프론트 가짜 API 켜기 | Client |
| `SPRING_DATASOURCE_URL` / `USERNAME` / `PASSWORD` | PostgreSQL(개발은 compose가 채움). jar만 실행하는 배포에서는 필수, RDS는 `jdbc:postgresql://<엔드포인트>:5432/<DB>?sslmode=require` | Server |
| `FITME_FRONTEND_URL` | 메일 링크가 여는 화면 주소 | Server |
| `FITME_MAIL_FROM`, `SPRING_MAIL_HOST` / `PORT` / `USERNAME` / `PASSWORD` | 메일. 비우면 링크를 서버 로그에 찍는다(개발용. 운영에서 비우면 인증 메일이 가지 않아 새 사용자가 로그인할 수 없다). Gmail SMTP 값: `smtp.gmail.com` / `587` / 발송 전용 Gmail 주소 / 앱 비밀번호(16자리), `FITME_MAIL_FROM=FitMe <그 Gmail 주소>` | Server |
| `FITME_STORAGE_DIR` | 이미지 저장 폴더. 배포에서는 반드시 절대 경로(EC2: `/opt/fitme/data/images`). 기본값은 빌드한 PC의 경로다(S3는 쓰지 않음, 2026-12-18) | Server |
| `FITME_ADMIN_EMAIL` / `FITME_ADMIN_PASSWORD` | 운영자 계정 | Server |
| `FITME_COOKIE_SECURE` | 세션 · CSRF 쿠키에 `Secure`를 붙임(기본 `false`). 배포(HTTPS)에서는 `true`, 로컬 http 개발은 `false` | Server |
| `FITME_SEED_DEMO` | 개발용 예시 계정(운영에서는 `false`) | Server |
| `FITTING_PROVIDER` | `auto` · `fake` · `fashn` | Server |
| `FASHN_API_KEY` | FASHN 키(용도 · 사람마다 따로) | Server |
| `FITTING_DAILY_LIMIT` | 입혀 보기 하루 횟수(기본 20) | Server |
| `FITTING_MODEL_DAILY_LIMIT` | 아바타 만들기 하루 횟수(기본 3) | Server |

값은 `backend/.env`(Git 제외, 예시는 `.env.example`), jar를 실행한 폴더의 `.env`(배포 서버, systemd `WorkingDirectory`) 또는 OS 환경 변수로 넣는다. OS 환경 변수가 우선한다. 프론트(Vercel)에는 비밀 값을 두지 않는다.

### 10.3 This Feature's Conventions

| Item | Convention |
|---|---|
| 상태 관리 | 서버 데이터는 TanStack Query, 이어 하기 값은 `shared/storage` |
| 오류 처리 | 백엔드 `ApiExceptionHandler` 한 곳에서 6.2 형식, 프론트 API 클라이언트 한 곳에서 분기 |
| 시간 | 서버는 KST(`Kst`)로 날짜를 정한다. 테스트에서 날짜를 고정 |
| 규칙 번호 | 추천 코드에 recommendation.md 규칙 번호를 주석으로 |
| 설계 참조 | 핵심 클래스 머리에 근거 문서 장 번호(예: `virtual-fitting.md 4-3`) |
| 표시 | 설계 밖 컬럼은 마이그레이션에 `[구현 추가]`, 제안 기능은 `[제안]` 주석 |

---

## 11. Implementation Guide

### 11.1 저장소 구조

```
p-project/
├── frontend/                 Vite + React
│   └── src/
│       ├── app/               라우터, 공통 레이아웃, QueryClient
│       ├── features/          admin, auth, avatar, coordi, home, purchase, result, session, share, wardrobe
│       └── shared/            api(+mock), model, renderer, storage, ui, vision
├── backend/                  Spring Boot (Maven)
│   ├── compose.yaml           개발 PostgreSQL 17
│   └── src/main/
│       ├── java/org/fitme/backend/
│       │   ├── common/ config/ auth/ account/ avatar/ wardrobe/
│       │   └── weather/ session/ recommend/ share/ event/ fitting/
│       └── resources/db/migration/   V1__init · V2__email_login_only · V3__fitting
└── docs/
```

### 11.2 Implementation Order (PRD 10-2 단계)

| 단계 | 할 일 | 끝났다는 기준 | 지금 |
|---|---|---|---|
| M0 | 옷 템플릿 시범 2개 · 메시 렌더러 검증, 휴대폰 MediaPipe 속도, 규칙 FIXTURE. 확정 (2026-12-16): 템플릿 · 메시 대신 견본 옷 사진 시범(색 바꾸기 → 입혀 보기) | 1개당 제작 시간 · fps 측정값 | 진행 중 |
| M1 | 로그인, 1-1~1-10 API 연결, 아바타 이어 하기, 이벤트 로그 | F-01~F-03 · F-13 · F-16 | 백엔드 구현 |
| M2 | 빠르게 넣기 · 사진 등록 API, 갖고 싶은 옷 · [샀어요], 옷 등록 이어 하기 | F-04 · F-05 · F-17 | 백엔드 구현, 옷 삭제 계획 |
| M3 | 날씨, 추천 엔진, C3 · 사진 카드 · 이번엔 빼기, 코디 저장 · 저장한 코디 | F-06~F-09 · F-15, N-02 | 백엔드 구현 |
| M4 | 공유 토큰, 투표 · 한마디 API | F-10, N-03 | 백엔드 구현 |
| M4-b | `fitting` 모듈 연결, 사진 외부 전송 동의, 1-10 · H2 내 모델, C3 입혀 본 사진 | F-18 · F-19, N-01 | 백엔드 초안(PR #42), 화면 · 동의 계획 |
| M5 | 계정 삭제, 관리자 화면, 사용성 테스트 → KPI 첫 측정, 구매 고민 API(조건부) | F-11 · F-12 · F-14, N-09~N-12 | 백엔드 구현, 배포 계획 |

단계마다 구현을 시작할 때 5~15분 단위 Phase로 나눠 `docs/01-plan/`에 쓴다. 문서와 구현이 다른 곳은 GitHub 이슈로 관리한다.

### 11.3 Session Guide

#### Module Map

| Module | Scope Key | Description | Estimated Turns |
|---|---|---|:-:|
| 기술 검증 | `module-0` | 렌더러 메시 PoC, MediaPipe 속도(M0) | 20-30 |
| 계정 · 아바타 · 이벤트 | `module-1` | auth, account, avatar, event, 화면 연결(M1) | 30-40 |
| 옷장 | `module-2` | wardrobe, ImageStore, 태깅 작업(M2) | 30-40 |
| 날씨 · 추천 · 결과 | `module-3` | weather, recommend, session, 저장한 코디(M3) | 40-50 |
| 공유 · 투표 | `module-4` | share, 권한 테스트(M4) | 25-35 |
| 가상 피팅 | `module-5` | fitting, 동의, 내 모델 · 입혀 보기 화면(M4-b) | 30-40 |
| 관리자 · 마무리 | `module-6` | 관리자 화면, 배포, 구매 고민(M5) | 30-40 |

#### Recommended Session Plan

| Session | Phase | Scope | Turns |
|---|---|---|:-:|
| 1 | Do | `--scope module-0` (검증 결과로 이 문서 갱신) | 20-30 |
| 2 | Do | `--scope module-1,module-2` | 60-80 |
| 3 | Do | `--scope module-3` | 40-50 |
| 4 | Do | `--scope module-4,module-5` | 55-75 |
| 5 | Do | `--scope module-6` | 30-40 |
| 6 | Check + Report | 전체, 구현과 다른 곳(12.2) 이슈 정리 | 30-40 |

---

## 12. 정하지 않은 것과 이 설계에 미치는 영향

### 12.1 PRD의 제안 · 확인 필요 항목

| 항목 | PRD | 영향 받는 곳 | 이 문서의 가정 |
|---|---|---|---|
| FASHN 국외 전송 고지 전문 | F-20 확인 필요 | 모델 생성 동의 안내, 개인정보 처리방침 | 수신자·국가·목적·보관·삭제 정책을 정확히 명시 |
| 입혀 보기 엔진 | 이슈 #56 C1 | `createOutfitTryOn` | 코디 한 장을 Max로 한 번에. 옷 하나씩 입히는 `engineFor`(v1.6 · Max)는 화면이 쓰지 않는다 |
| 하루 횟수 | 이슈 #56 A5 · C3 | `ai_job` 세기 | 입혀 보기 20 · 아바타 만들기 3을 따로, 실패는 세지 않음 |
| FASHN 두 참조 조합 | 5-1 검증 과제 | FASHN 호출 기록·출력 | 얼굴·전신 참조를 함께 보낸 요청 성공·품질·비용을 확인 |
| 붙일 화면 | 5-1 제안 | 1-10 · H2 · C3 | 5.1 표대로. 팀 UI 설계 문서를 다시 그린 뒤 확정 |
| 입혀 본 사진 보관 | 9장 보관 제안 | 저장소 · `ai_job.result_key` | 계정 · 내 모델을 지울 때 함께 지운다. 기간 보관은 정하지 않음 |
| 여러 옷 입히기(이어 입히기) | 7-4 제안 | `POST /api/fitting/try-ons` `personImage` | 앞 결과를 다음 사람 이미지로. 내 결과만 받게 좁힌다 |
| 저장소 | 8-1 확정 (2026-12-18) | `ImageStore` | EC2 로컬 디스크(루트 볼륨 EBS). S3 호환 버킷은 쓰지 않음 |
| 인증 · 배포 | 8-1 제안 · 배포 구현 | 2.2-3 | 세션 쿠키 + CSRF. 배포는 Vercel + EC2(Nginx · jar) + RDS(2026-12-17) |
| 추천 가중치 | 5장 제안 | `recommend` | 날씨 25 · 상황 25 · 색 17 · 몸 보완 20 (87점. 새 옷 점수는 2026-12-17에 뺌) |
| 옷 속성 분류 모델 | 5장 확인 필요 | 태깅 작업 | 지금은 픽셀 규칙 + "확인 필요" |
| 구매 고민 | 7-6 MVP 조건부 | `session` PURCHASE | 수요가 낮으면 Post-MVP |
| 관리자 화면 집계 | 11-5 제안 | `event` | 기간 안 이벤트를 서버에서 셈 → 사용자가 늘면 SQL 집계 |
| 비기능 목표값 | N-08~N-12 제안 | 테스트 · 배포 | PRD 값 그대로 |
| 빠르게 넣은 옷 입혀 보기 | 부록 B 구현 검토 | — | 하지 않는다 |

### 12.2 구현과 다른 곳 (구현과 다름, 이슈로 고침)

| # | PRD · 이 문서 | 지금 코드 |
|---|---|---|
| 1 | 내 모델을 지우면 그 모델로 입혀 본 사진도 지운다(5-1 · 9장) | 내 모델 이미지만 지운다 |
| 2 | 설명문은 저장된 아바타 값으로 만든다 | 요청 본문으로 값을 덮어쓸 수 있고 키 범위가 140~210(아바타는 140~200) |
| 3 | 입혀 보기의 사람 이미지는 내 모델 | 아무 `personImage` data URI나 받는다 |
| 4 | 이미지는 만료 주소로만(N-04) | 로컬 디스크 + 소유자 확인 경로(캐시 30일) |
| 5 | 이벤트 이름은 서버 허용 목록(PRD 11-2) | 형식만 검사 |
| 6 | 사진 분석 동의도 시각 · 문구 판을 서버에 남긴다(F-20) | 분석 동의는 시각(`app_user.photo_consent_at`)만 남기고 문구 판은 남기지 않는다. 보내기 동의는 작업마다 사진 종류 · 문구 판을 남긴다(V7) |
| 10 | ERD 코드 값 `OUTFIT` · `H1 H3 MIDNIGHT CUSTOM` · `NONE` | `RECOMMEND` · `AT MANUAL` · `NEITHER` |
| 11 | 지역 목록 API(2-1) | 보안 설정에만 `/api/regions`가 열려 있고 컨트롤러가 없다(화면 상수 사용) |
| 12 | V1의 `[구현 추가]` 컬럼(3.2) | ERD에 없다. ERD에 올릴지, 지울지 정한다 |
| 13 | main 머지 뒤 10분 안에 자동 배포(N-12) | 백엔드는 손으로 jar를 올리고 서비스를 다시 시작한다. GitHub Actions 작업이 없다 |
| 14 | 모든 구간 HTTPS(7장) | Vercel → EC2 구간이 HTTP다(도메인 · certbot은 후속, PR #60) |

---

## Version History

| Version | Date | Changes | Author |
|---|---|---|---|
| 0.1 | 2026-12-10 | 첫 초안: PRD v4 기준, 설계안 C(실용 균형) 선택. 기술 스택, 시스템 · 모듈 · 배포 다이어그램, 모듈 간 통신, ERD(v3 대비 변경 포함), API 초안. UI는 시안 대기 | CloudAndEngineer |
| 0.2 | 2026-12-10 | Plan v2.0(PRD v4 기준)에 맞춰 Context Anchor와 머리말 갱신 | CloudAndEngineer |
| 0.3 | 2026-12-11 | 상황 "기타" 직접 입력 제외(PRD C-84): `situation_other_text`·`situation_interpreted` 컬럼, `OTHER` 상황 행, `POST /api/interpretations/situation` 삭제 | CloudAndEngineer |
| 0.3.1 | 2026-12-14 | 3장(Data Model)을 PRD v5 ERD로 바꿈(`docs/ERD.drawio`) | CloudAndEngineer |
| 0.4 | 2026-12-15 | 문서 전체를 PRD v5(단일 기준)에 맞춤. 기본 제공 옷 · LLM 해석 · FR 번호 · 드레스 코드 · 소셜 로그인 삭제. 스택을 구현(Spring Boot 4.1 · Java 21 · JdbcClient · Flyway · PostgreSQL 17 · React 19)에 맞춤. 외부 이미지 AI FASHN과 `fitting` 모듈, 내 모델 · 입혀 보기 데이터 흐름(사진 경우 ①~④), 3장에 `person_model` · `ai_job` 확장(V3)과 `auth_provider` EMAIL만(V2) 추가. 4장 API를 컨트롤러 기준으로 다시 씀(구현 · 계획 · 제안 표시), 5장 화면을 PRD 7장 ID로, 6장 가상 피팅 오류, 7장 해외 전송 동의 · 키 · EXIF, 8장 F-01~F-19 테스트와 F-18 사진 경우 테스트, 12장 제안 항목과 구현과 다른 곳 | CloudAndEngineer |
| 0.4.2 | 2026-12-16 | PRD 5-1 기준을 반영: 두 종류 사진 참조·설명문 생성, 사진별 외부 전송 동의, 기본값 및 분석 5회 실패 흐름, 키 추천 신호 | CloudAndEngineer |
| 0.4.2 | 2026-12-16 | PRD 5-1 · 5-2 확정 변경(MVP 아바타 = 실사 내 모델, 2D 렌더러 · 옷 템플릿 제외, 빠르게 넣은 옷은 견본 옷 사진)을 머리말 안내와 원칙 · 스택 · M0 · 빠르게 넣은 옷 줄에 표시. 테이블(`garment_template` · `avatar`) · API 세부는 팀 결정 뒤 | CloudAndEngineer |
| 0.4.3 | 2026-12-16 | 아바타 만들기를 4개 화면(1-1 · 1-4 · 1-8 · 1-10)으로 줄임, 화면을 떠나도 내 모델 작업을 끝내는 서버 확인(`background-poll-ms`), `personJob` · `MODEL_IN_PROGRESS` 추가 | ji-hyeon-im |
| 0.4.7 | 2026-12-17 | 옷장 옷 지우기 `DELETE /api/me/garments/{id}` 구현(API 표 · R6 화면 표, 12.2의 7번 해소). 옷 사진 잘라 내기 · 종류 고르기 변경은 wardrobe.md 1-1 · 1-6 | kimonha |
| 0.4.6 | 2026-12-16 | 이슈 #56 결정 반영: 입혀 보기 하루 20회 · 아바타 만들기 하루 3회를 따로 세고 실패는 세지 않음(A5 · C3), `ai_job.credits`(V7) · 이벤트에 쓴 크레딧 예상값(A4), 사진 보내기 동의를 서버가 확인 · 기록(A3, V7), 코디 한 장 Max(C1), 실패 화면(C5), 12.2에서 고친 줄 삭제 |
| 0.4.5 | 2026-12-16 | 코디 입혀 보기 결과를 다시 씀: `ai_job.outfit_key` · `model_key`(V6), `GET /api/fitting/outfit-try-ons` 추가, `POST`에 `sampleImages`(사진 없는 옷은 견본 옷 사진) · 같은 조합은 새로 보내지 않음, 투표 소유자 후보에 `garments`. 2.4-6을 코디 한 벌 방식으로 다시 씀 |
| 0.4.4 | 2026-12-16 | 2D 부품 아바타 코드 삭제(아바타 자리는 실사 내 모델 → 예시 모델 사진), 아바타 표에서 얼굴형 · 눈 · 쌍꺼풀 · 눈썹 · 입 · 테 색 · 컷 · 펌 · 묶음 · 부위 보정 칸 삭제(V5), `PUT /api/me/avatar` 예시 갱신, 만들 수 없는 실패(하루 횟수 · 서비스 불가)는 예시 모델로 이어 감 |
| 0.4.14 | 2026-12-18 | [제안] 하단 탭 [관리자 기능]은 운영자 계정에만, 일반 사용자는 4칸. 운영자로 로그인해 있으면 관리자 로그인 없이 바로 집계. 첫 화면 [관리자 기능] 버튼 삭제(화면 표 A-1 · 프론트 구조 표, PRD 7-0 · F-14) | kimonha |
| 0.4.13 | 2026-12-18 | PRD 확정 반영: 관리자 로그인 · 하단 탭 · 첫 화면 관리자 기능 · 관리자 화면 표시 규칙(PRD 5장 · 7-0 · 7-7 · F-14)을 [제안]에서 [확정]으로(화면 표 A-1 · 프론트 구조 표) | CloudAndEngineer |
| 0.4.12 | 2026-12-18 | [제안] 관리자 화면 진입 변경(PRD 7-0 · 7-7 · F-14): `/admin`은 `RequireAuth` 없이 열고 관리자 로그인부터 보임, 하단 탭(5칸)과 로그인 전 첫 화면 오른쪽 위에 관리자 기능 추가. 화면 표 A-1 · 프론트 구조 표 반영 | CloudAndEngineer |
| 0.4.11 | 2026-12-18 | 실제 배포(PR #60 · #63)에 맞춤: 2.1 스택 표 배포 · 이미지 저장 · 개발 DB, 2.2-3 배포 구성도(Vercel · EC2 · RDS · Gmail SMTP), 이미지 저장소 확정: S3를 쓰지 않고 EC2 로컬 디스크(t3 루트 볼륨 = EBS, 2026-12-18 팀 결정), 7장 HTTPS, 10.2 환경 변수, 12.1, 12.2의 13 · 14 | kimonha |
| 0.4.10 | 2026-12-17 | 비밀번호 재설정 링크: 다시 요청하거나 비밀번호를 바꾸면 이전 링크를 지움(4장 API 표, PRD F-21) | ji-hyeon-im |
| 0.4.9 | 2026-12-17 | 메일 발송(2.1 스택 표): 지금은 팀원 학교 계정을 임시로 쓰고 출시 전에 발송 전용 계정으로 바꿈, 메일을 HTML(버튼) + 글자 버전으로 보냄, 링크 주소 끝 `/` 잘라 냄 | ji-hyeon-im |
| 0.4.8 | 2026-12-17 | 메일 발송 방식 [제안]: Gmail SMTP(발송 전용 계정 · 앱 비밀번호 · 587), SMTP 대기 5초 제한(2.1 스택 표), 10.2 메일 환경 변수에 Gmail 값과 운영에서 비울 때의 영향 | CloudAndEngineer |
