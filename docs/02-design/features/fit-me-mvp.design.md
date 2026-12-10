# fit-me-mvp Design Document

> **Summary**: PRD v4 기준 소프트웨어 구조 설계. 기술 스택, 시스템·컴포넌트·배포 다이어그램, 모듈 간 통신 방법, ERD와 테이블 명세, API 초안을 정한다. UI 화면은 디자이너 시안을 받은 뒤 5장에 채운다.
>
> **Project**: Fit Me (Team-Zero)
> **Version**: 0.1.0 (pre-implementation)
> **Author**: CloudAndEngineer
> **Date**: 2026-12-10
> **Status**: Draft
> **Planning Doc**: [fit-me-mvp.plan.md](../../01-plan/features/fit-me-mvp.plan.md)
> **Requirements baseline**: `docs/PRD_v4.html` (0장이 1~14장보다 우선). Plan v2.0도 PRD v4 기준이다. 이 문서가 다른 곳과 부딪히면 PRD v4 → 이 문서 → Plan 순서로 따른다.

### 표기

- **확정**: PRD 또는 팀 결정으로 정해진 것
- **제안**: 이 문서에서 처음 고른 안. 팀 확인 전이다
- **검증 후 확정**: PRD 0-7 기술 검증 결과로 바뀔 수 있는 것
- `D-xx`, `Q-xx`: PRD의 미결정 사항과 질문 번호

### Pipeline References

| Phase | Document | Status |
|-------|----------|--------|
| Phase 1 | 스키마·용어: [glossary.md](../../glossary.md), 이 문서 3장 | ✅ (이 문서가 v4 기준 ERD) |
| Phase 2 | 협업 컨벤션: [team-conventions.md](../../conventions/team-conventions.md). 코드 컨벤션은 이 문서 10장 | 일부 |
| Phase 3 | 화면 목업 | ❌ 디자이너 시안 대기 |
| Phase 4 | API 명세: 이 문서 4장 | ✅ 초안 |

---

## Context Anchor

> Plan v2.0(PRD v4 기준)의 Context Anchor를 그대로 옮겼다.

| Key | Value |
|-----|-------|
| **WHY** | 컬러·체형 정보가 코디로 이어지지 않고, 차려입을 자리에서 맞는 스타일을 찾지 못하며, 사기 전에 어울릴지 알 수 없다 |
| **WHO** | 20대 초중반 대학생(취업준비생 포함) 소유자(로그인, 아바타·옷장 보유)와 공유 링크 방문자(로그인 없이 투표·대안 코디) |
| **RISK** | 부품 조립 아바타·의상 템플릿·2D 메시 변형의 기술 검증 실패(PRD 0-7), 부품·템플릿 에셋 제작 일정, 옷 사진 → 템플릿 변환 정확도(Q-25), 외부 AI(배경 제거·태깅·LLM) 비용·장애, 점수 규칙(D-01) 미확정, 기본 제공 의상 부족으로 3개 핏 미충족, 질문 Q-01~Q-28 확정 지연 |
| **SUCCESS** | 필터 위반 0건(계절·격식·추천 범위), 계절 경계값 판정 정확, 같은 입력에 같은 추천·같은 아바타 그림, 의상 교체 ≤ 0.5초, 사진 동의 전 업로드 0건·얼굴·전신 원본 서버 저장 0건, 방문자 권한 위반 0건, 날씨 출처 표기 |
| **SCOPE** | M0 기술 검증·기반·기준 데이터 → M1 로그인·아바타(사진 분석·편집·부품 조립) → M2 옷장(등록·배경 제거·태깅·템플릿) → M3 세션 입력·날씨·규칙 추천·렌더링 → M4 공유·투표·사용자 추천 핏 → M5 LLM 해석·구매 고민 |

---

## 1. Overview

### 1.1 Design Goals

1. **결정성**: 같은 입력·같은 날씨·같은 옷이면 같은 추천과 같은 아바타 그림이 나온다. 추천은 규칙 기반이고, 아바타는 부품·템플릿 조립이라 생성형 이미지가 끼지 않는다(PRD C-81).
2. **브라우저에서 그리기**: 아바타와 착장은 브라우저가 부품·템플릿·메시 변형으로 그린다. 서버는 그림이 아니라 "무엇을 입혔는지"만 저장한다. 의상 교체 0.5초(NFR-04)를 네트워크와 무관하게 지킨다.
3. **사진은 최소로 보낸다**: 얼굴·전신 사진은 브라우저 안에서 분석하고 서버로 보내지 않는다(제안, 2.1-3). 서버로 가는 사진은 옷 사진뿐이다.
4. **외부 서비스는 바꾸기 쉽게**: 날씨·배경 제거·태깅·LLM·이미지 저장소는 백엔드의 포트(인터페이스) 뒤에 둔다. 서비스를 바꿔도 다른 모듈을 고치지 않는다(PRD 12장 "외부 AI 의존").
5. **팀 규모에 맞는 운영**: 실행할 서버는 API 서버 하나와 DB 하나다. 큐 서버·AI 서버를 따로 두지 않는다.

### 1.2 Design Principles

- **모듈형 모놀리스**: 백엔드는 하나의 Spring Boot 앱이지만 기능 모듈별 패키지로 나누고, 모듈 사이는 공개 서비스 인터페이스와 이벤트로만 통신한다(2.3).
- **포트와 어댑터는 경계에만**: 외부 연동(날씨, AI, 저장소)에만 포트를 둔다. 내부 기능은 controller → service → repository 3계층으로 단순하게 간다.
- **서버가 권한의 유일한 판정자**: PRD 3장 권한 표는 백엔드 한 곳(`share`·`auth` 모듈)에서 검사한다. 프론트엔드의 버튼 숨기기는 편의일 뿐이다.
- **실패해도 추천은 멈추지 않는다**: LLM 해석·태깅이 실패하면 칩 선택·직접 입력으로, 예보가 실패하면 평년값으로 내려간다(llm.md 1장, FR-12).
- **결정은 한 곳에만**: 점수 규칙은 `recommendation.md`, 입력 정의는 `avatar.md`, 화면 표시는 `result-sharing.md`. 이 문서는 구조만 다루고 규칙은 링크한다.

---

## 2. Architecture

### 2.0 Architecture Comparison

| Criteria | A: 최소 구성 | B: 서비스 분리 | **C: 실용 균형** |
|----------|:-:|:-:|:-:|
| **구성** | React + Spring Boot 단일 계층 + PostgreSQL. 외부 AI 동기 호출, 이미지는 서버 디스크 | React + Spring Boot + Python AI 서버(rembg·VLM·로컬 LLM) + 메시지 큐 + 헥사고날 계층 | React + Spring Boot 모듈형 모놀리스 + PostgreSQL + S3 호환 저장소. 외부 연동만 포트/어댑터, 비동기 작업은 DB 작업 표 + 폴링 |
| **실행할 서버** | 2 (API, DB) | 4 이상 (API, AI, 큐, DB) + GPU 검토 | 2 (API, DB) + 관리형 저장소 |
| **복잡도** | 낮음 | 높음 | 중간 |
| **유지보수** | 중간 | 높음 | 높음 |
| **작업량** | 적음 | 많음 | 중간 |
| **위험** | 외부 AI 지연이 요청을 묶음, 이미지 저장 방식 재작업 | 배포·GPU 사양(D-09) 부담, 학생 팀 운영 부담 | 작업 표 폴링 구현이 필요 |

**Selected**: **C. 실용 균형** (2026-12-10 사용자 선택) — 외부 AI 호출이 수 초~수십 초라 요청 안에서 기다리면 안 되고(A의 문제), 그렇다고 큐 서버·AI 서버를 따로 운영할 규모는 아니다(B의 문제). DB 작업 표와 폴링이면 서버를 늘리지 않고 비동기 처리를 할 수 있다.

### 2.1 기술 스택

#### 2.1-1. 선정 표

| 영역 | 선정 | 상태 | 이유 (대안과 비교) |
|---|---|---|---|
| 프론트엔드 언어·프레임워크 | **React + JavaScript(JSX)** | 확정 (팀) | 입력 단계가 많은 폼과 상태에 따라 다시 그리는 아바타 뷰어를 컴포넌트로 나누기 쉽다. |
| 빌드 도구 | **Vite** | 제안 | Create React App은 유지보수가 끝났다. 개발 서버가 빠르고 설정이 적다 |
| 라우팅 | **React Router** | 제안 | 입력 단계·결과·공유 화면을 URL로 나눈다. 공유 링크 `/s/{shareToken}`을 그대로 받는다 |
| 서버 상태 | **TanStack Query** | 제안 | API 응답 캐시, 작업 상태 폴링(`refetchInterval`), 실패 재시도를 직접 만들지 않는다 |
| 화면 상태 | **Zustand** | 제안 | 아바타 편집 중 값, 입력 흐름 임시 값처럼 여러 화면이 함께 쓰는 값만. 대안 Redux는 보일러플레이트가 많다 |
| 스타일 | **CSS Modules** | 제안 | 추가 의존성 없이 컴포넌트 단위로 스타일을 가둔다. 디자인 시안을 받은 뒤 디자인 토큰(CSS 변수)을 정한다 |
| 아바타·착장 렌더러 | **PixiJS (WebGL) `MeshPlane`** | 제안 · 검증 후 확정 | 2D 메시 변형(FR-53)은 SVG로 하기 어렵다. PixiJS는 격자 메시의 꼭짓점을 옮겨 이미지를 휘게 하는 기능을 기본 제공한다. 대안: Canvas 2D 직접 구현(작업량 큼), three.js(3D용이라 과함). 0-7 검증에서 PixiJS로 시험한다 |
| 얼굴·전신 사진 분석 | **MediaPipe Tasks Vision** (Face Landmarker, Pose Landmarker, Image Segmenter), 브라우저 실행 | 제안 · 검증 후 확정 | 팀원 디자인 시안(아바타 생성 v4 1-1~1-3)이 "사진은 휴대폰 안에서만 분석하고 저장하지 않아요"로 되어 있다. 사진이 서버·외부 AI로 가지 않아 NFR-01·Q-10 부담이 줄고 비용이 없다. 2.1-3 참고 |
| 백엔드 | **Spring Boot (Java 21 이상)** | 확정 (팀) | 권한 규칙·트랜잭션 삭제·입력 검증을 계층으로 나누기 좋고 JPA로 PostgreSQL을 다룬다. 버전은 구현 시작 시점의 최신 안정판 |
| 백엔드 구성 | Spring Web(MVC), Spring Data JPA, Spring Security, Bean Validation, Spring `RestClient` | 제안 | 동기 MVC로 충분하다. 외부 호출만 작업 실행기에서 비동기로 돈다 |
| 모듈 경계 검사 | **Spring Modulith** (선택) | 제안 | 패키지 의존 규칙(2.3)을 테스트 하나로 검사하고, 모듈 간 이벤트 발행을 지원한다. 넣지 않으면 ArchUnit 테스트로 대신한다 |
| DB | **PostgreSQL 16 이상** | 확정 | 관계·CASCADE 삭제·CHECK·`text[]`·`jsonb`·UUID. 선정 이유는 [architecture.md](../../design/architecture.md) 2-1 |
| DB 마이그레이션 | **Flyway** | 제안 | 스키마를 SQL 파일로 버전 관리. JPA `ddl-auto`는 개발에서도 쓰지 않는다 |
| 이미지 저장소 | **S3 호환 객체 저장소** (운영: AWS S3 또는 Cloudflare R2, 로컬: MinIO) | 제안 (D-09) | 비공개 버킷 + 만료 주소(NFR-10). S3 API만 쓰면 업체를 바꿔도 코드가 같다 |
| 비동기 작업 | **DB 작업 표(`ai_job`) + Spring 스케줄러 + 스레드 풀** | 제안 | `SELECT … FOR UPDATE SKIP LOCKED`로 작업을 가져간다. 큐 서버 없이 재시도·상태 조회가 된다. 2.3-4 |
| 배경 제거 | 외부 API, 백엔드 어댑터 뒤 | 제안 (D-07, D-15) | 서버에 모델을 띄우면 Python·GPU가 필요하다(B안). 후보와 비교 기준은 2.1-2 |
| 의상 속성 태깅 | 비전 LLM API(JSON 스키마 출력), 백엔드 어댑터 뒤. **대표색은 서버가 픽셀로 계산** | 제안 (D-15) | 색은 모델보다 픽셀 계산이 정확하고 같은 결과가 나온다. 종류·넥라인·소매 같은 형태만 모델에 맡긴다 |
| 텍스트 해석 (FR-46, Q-14) | LLM API(JSON 스키마 출력), 백엔드 어댑터 뒤, 실패 시 키워드 사전 | 제안 (D-15) | PRD v4가 보완 특징 자유 입력의 LLM 해석을 "임시 확정"했다. 후보는 2.1-2 |
| 날씨 | **Open-Meteo 예보 API** + 기상청 일별 평년값(DB) | 확정 | [weather.md](../../design/weather.md). v4: 날짜 +1년, 강수는 14일 이내만(FR-12), 예보 밖 기온은 Q-11 |
| 로그인 | Spring Security **세션 쿠키** + 로그인 방식은 D-06 | 제안 (D-06) | SPA와 API를 같은 도메인으로 배포하면(2.2-3) HttpOnly 쿠키 세션이 JWT보다 단순하고 탈취 위험이 작다. 소셜 로그인이면 OAuth2 Client를 붙인다 |
| 테스트 | 백엔드: JUnit 5, Spring Boot Test, **Testcontainers**(PostgreSQL), **WireMock**(외부 API). 프론트: **Vitest** + React Testing Library. E2E: **Playwright** | 제안 | 외부 API 없이 FIXTURE로 전체 추천을 돌린다(Plan 4.2) |
| 배포 | Docker 이미지 + Docker Compose, Nginx(정적 파일 + `/api` 프록시), GitHub Actions | 제안 (D-09) | 2.2-3 |

#### 2.1-2. 외부 AI 후보 (시험 전)

서비스는 정하지 않는다(D-07, D-15). 어댑터 인터페이스만 고정하고, 아래 기준으로 시험한 뒤 하나를 고른다. 비교 기준은 [llm.md](../../design/llm.md) 7-2(데이터 보관, 품질, 시간, 비용, 바꾸기 쉬움)를 따른다.

| 쓰임 | 포트 | 후보 | 메모 |
|---|---|---|---|
| 배경 제거 (FR-37) | `BackgroundRemovalPort` | 상용 배경 제거 API / 오픈 모델(BiRefNet 등)을 브라우저에서 실행 | 브라우저 실행이면 비용이 없지만 휴대폰 성능·모델 라이선스를 확인해야 한다 |
| 속성 태깅 (FR-38) | `GarmentTaggingPort` | 비전 LLM API(예: Claude Haiku 계열, Gemini, GPT 계열) / Kanana-1.5-v 3B 자체 호스팅 | 출력은 템플릿 선택에 필요한 값까지(Q-25). 옷 이미지만 보낸다 |
| 텍스트 해석 (FR-46, Q-14) | `TextInterpretationPort` | 위 LLM API 중 하나 / Kanana-2 3B 자체 호스팅 | 짧은 한국어 입력 → JSON. 실패하면 키워드 사전 |

- 무료 등급 API는 개발·시험에만 쓴다(llm.md 1장).
- 호출마다 `ai_job`에 제공처·소요 시간·추정 비용을 남긴다(NFR-14).

#### 2.1-3. 사진 분석을 브라우저에서 하는 안 (Q-10, Q-22, Q-23에 대한 제안)

| 항목 | 서버·외부 AI 분석 (PRD 0-2 FR-02 문구) | **브라우저 분석 (디자인 시안, 제안)** |
|---|---|---|
| 사진 전송 | 서버와 외부 AI로 간다 | 기기 밖으로 나가지 않는다 |
| 동의 문구 | 외부 전송·국외 이전·보관 기간을 적어야 한다 | 분석 목적과 "저장하지 않음"만 적으면 된다(동의 단계는 유지) |
| 서버 저장소 | 원본 임시 보관과 삭제 작업이 필요하다 | 필요 없다 |
| 비용 | 호출마다 든다 | 없다 |
| 정확도 | 모델에 따라 높을 수 있다 | 얼굴형·피부톤은 특징점·색 계산 규칙에 달렸다. 0-7 검증 대상 |
| 결과 | 분석값을 부품·체형 값으로 바꿔 편집 화면에 미리 골라 둔다 | 같음 |

분석 결과는 **부품과 체형 값의 초기 선택**에만 쓰고(Q-22 제안과 같음), 서버에는 사용자가 확인한 선택값만 저장한다. 키는 분석하지 않는다(FR-33).

### 2.2 Software Diagram

#### 2.2-1. 시스템 구성도

```mermaid
flowchart LR
    OWNER[소유자 · 로그인]
    VISITOR[방문자 · 공유 링크]

    subgraph Browser[브라우저]
        SPA[React SPA<br/>입력 흐름 · 옷장 · 결과 · 공유]
        ANALYZE[사진 분석<br/>MediaPipe · 기기 안에서만]
        RENDER[아바타·착장 렌더러<br/>PixiJS 메시 변형]
        ASSET[정적 에셋<br/>얼굴 부품 · 기준 몸 · 의상 템플릿<br/>메시 정의 JSON]
    end

    subgraph Server[애플리케이션 서버]
        API[Spring Boot API<br/>모듈형 모놀리스]
        WORKER[작업 실행기<br/>같은 프로세스 · 스케줄러]
    end

    subgraph Data[데이터]
        DB[(PostgreSQL)]
        OBJ[(S3 호환 저장소<br/>비공개 버킷)]
    end

    subgraph External[외부 서비스]
        OM[Open-Meteo 예보 API]
        AIIMG[배경 제거 API]
        VLM[비전·텍스트 LLM API]
    end

    OWNER --> SPA
    VISITOR -->|/s/shareToken| SPA
    SPA --> ANALYZE
    SPA --> RENDER
    RENDER --> ASSET
    SPA -->|HTTPS · REST · JSON| API
    SPA -->|만료 주소로 옷 이미지 읽기| OBJ
    API --> DB
    API -->|옷 사진 저장 · 만료 주소 발급| OBJ
    API -->|작업 등록| DB
    WORKER -->|작업 가져가기| DB
    WORKER --> OBJ
    WORKER --> AIIMG
    WORKER --> VLM
    API -->|보완 특징 · 기타 상황 해석| VLM
    API -->|일 최고·최저 · 강수 확률 · 적설| OM
```

- 사진 분석과 렌더링은 브라우저 안에서 끝난다. 서버로 가는 이미지는 옷 사진뿐이다.
- 작업 실행기는 API와 같은 프로세스에서 돈다. 부하가 커지면 같은 jar를 작업 전용 프로필로 하나 더 띄울 수 있다(코드 변경 없음).
- 이전 v3 구조의 Try-On API와 `TRYON_RESULT`는 없다. 베스트 코디 실사 착장(FR-52)은 Q-28 제안대로 Post-MVP로 보고, 넣게 되면 `WORKER → Try-On API` 어댑터 하나를 더한다.

#### 2.2-2. 컴포넌트 구성도 (모듈)

```mermaid
flowchart TB
    subgraph FE[프론트엔드 features]
        f_auth[auth]
        f_avatar[avatar<br/>사진 분석 · 편집 · 확인]
        f_wardrobe[wardrobe<br/>등록 · 확인 · 목록 · 구매 후보]
        f_session[session<br/>상황 · 날짜·지역 · 보완 특징]
        f_result[result<br/>핏 3개 · 이유 · 챙길 것]
        f_share[share<br/>공유 화면 · 투표 · 사용자 핏]
        r_render[(renderer<br/>공용 라이브러리)]
        r_api[(api client<br/>공용)]
    end

    subgraph BE[백엔드 모듈]
        b_auth[auth / user]
        b_avatar[avatar]
        b_wardrobe[wardrobe]
        b_catalog[catalog<br/>기본 제공 의상 · 템플릿]
        b_ref[reference<br/>상황 · 지역 · 평년값]
        b_weather[weather]
        b_session[session]
        b_rec[recommendation]
        b_share[share<br/>공유 · 투표 · 사용자 핏]
        b_interp[interpretation<br/>보완 특징 · 기타 상황]
        b_job[job<br/>작업 표 · 실행기]
        b_media[media<br/>저장소 · 만료 주소]
        b_common[common<br/>오류 · 보안 · 시간]
    end

    f_avatar --> r_render
    f_result --> r_render
    f_share --> r_render
    FE --> r_api --> BE

    b_session --> b_weather
    b_session --> b_rec
    b_session --> b_interp
    b_rec --> b_wardrobe
    b_rec --> b_catalog
    b_rec --> b_ref
    b_weather --> b_ref
    b_wardrobe --> b_job
    b_wardrobe --> b_media
    b_wardrobe --> b_catalog
    b_share --> b_session
    b_share --> b_catalog
    b_auth -.->|UserDeleted 이벤트| b_avatar
    b_auth -.->|UserDeleted 이벤트| b_wardrobe
    b_auth -.->|UserDeleted 이벤트| b_session
```

실선은 공개 서비스 호출, 점선은 이벤트다. 화살표를 거꾸로 거는 의존(예: `recommendation → session`)은 금지한다(2.3-2).

| 백엔드 모듈 | 책임 | 관련 요구사항 |
|---|---|---|
| `auth` / `user` | 로그인(D-06), 현재 사용자, 계정 삭제 | FR-26, FR-35 |
| `avatar` | 아바타 선택값(부품·색·체형·보정) 저장·조회·삭제, 값 범위 검증 | FR-02, FR-32~FR-34, FR-45, FR-53 |
| `wardrobe` | 내 옷·구매 후보 등록, 태그 확인·수정, 목록, 삭제 표시, 구매 판단 | FR-36~FR-39, FR-41~FR-43 |
| `catalog` | 기본 제공 의상, 의상 템플릿 정의 | FR-20, FR-47 |
| `reference` | 상황 목록, 지역 2단계 목록·좌표, 기상청 평년값 | FR-06, FR-11, FR-12 |
| `weather` | 예보 조회, 평년값 폴백, FIXTURE, 옷차림 계절 판정 | FR-12, FR-13, NFR-09 |
| `session` | 세션 생성·임시 저장·삭제, 입력값, 상태 전환, 추천 실행 요청 | FR-01, FR-06, FR-11, FR-24, FR-25, FR-46, FR-50 |
| `recommendation` | 거르기 → 조합 → 점수 → 서로 다른 3개 → 이유. 순수 계산(입출력 객체만) | FR-13~FR-17, FR-28, FR-31, FR-42 |
| `share` | 공유 토큰, 방문자 권한, 투표, 사용자 추천 핏 | FR-18, FR-19, FR-29, NFR-03, NFR-06, NFR-08 |
| `interpretation` | 자유 입력 → 부위 칩·정도(FR-46), "기타" 상황 → 가까운 상황·격식(Q-14) | FR-06, FR-46 |
| `job` | 작업 표, 실행기, 재시도, 비용 기록 | NFR-14, NFR-15 |
| `media` | 업로드 검증·EXIF 제거·저장, 만료 주소, 삭제 | NFR-10, NFR-11 |

#### 2.2-3. 배포 구성도 (제안, D-09)

```mermaid
flowchart LR
    U[사용자 브라우저] -->|HTTPS| NGINX

    subgraph VM[서버 1대 · Docker Compose]
        NGINX[Nginx<br/>React 빌드 정적 파일<br/>/api 역방향 프록시]
        APP[app 컨테이너<br/>Spring Boot jar<br/>API + 작업 실행기]
        PG[(postgres 컨테이너<br/>볼륨 백업)]
    end

    NGINX -->|/api| APP
    APP --> PG
    APP --> S3[(S3 / R2 버킷)]
    U -->|만료 주소| S3
    APP --> EXT[Open-Meteo · AI API]

    subgraph CI[GitHub Actions]
        B[빌드 · 테스트 · 이미지 푸시]
    end
    B -.-> VM
```

- SPA와 API를 같은 도메인(`/` 와 `/api`)으로 내보내 CORS 설정과 쿠키 문제를 없앤다.
- 정적 에셋(부품·템플릿)은 Nginx가 오래 캐시하도록 파일 이름에 버전을 붙인다(`assets/v3/…`).
- 로컬 개발: `infra/docker-compose.yml`로 PostgreSQL, MinIO, WireMock(외부 API 흉내)을 띄우고 앱은 IDE에서 실행한다.
- DB를 관리형(예: 클라우드 PostgreSQL)으로 옮길지는 D-09에서 정한다. 코드는 바뀌지 않는다.

### 2.3 모듈 간 통신 방법

#### 2.3-1. 통신 경로 요약

| 경로 | 방식 | 형식 | 인증 | 동기/비동기 |
|---|---|---|---|---|
| 브라우저 → API (소유자) | REST over HTTPS | JSON, 옷 업로드만 `multipart/form-data` | 세션 쿠키(HttpOnly, Secure, SameSite=Lax) + CSRF 토큰 헤더 | 동기. 오래 걸리는 처리는 `202 Accepted` + 작업 ID |
| 브라우저 → API (방문자) | REST over HTTPS | JSON | 경로의 `shareToken` + 투표자 토큰 헤더 `X-Voter-Token` | 동기 |
| 브라우저 → 저장소 | HTTPS GET | 이미지 | 서버가 발급한 만료 주소(기본 10분) | — |
| 브라우저 → 작업 상태 | REST 폴링 `GET /api/jobs/{id}` | JSON | 소유자 쿠키 | 1.5초 간격, 끝나면 멈춤 |
| 백엔드 모듈 → 모듈 | 자바 메서드 호출(공개 서비스 인터페이스) | DTO | — | 동기, 같은 트랜잭션 가능 |
| 백엔드 모듈 → 모듈 (부수 효과) | Spring 애플리케이션 이벤트, 커밋 후 처리(`@TransactionalEventListener(AFTER_COMMIT)`) | 이벤트 레코드 | — | 커밋 후 실행 |
| API → 작업 실행기 | `ai_job` 행 추가(같은 트랜잭션) | DB 행 | — | 비동기 |
| 백엔드 → 외부 API | HTTP(Spring `RestClient`), 포트/어댑터 | JSON / 이미지 | 서버에만 있는 키(NFR-07) | 날씨·텍스트 해석은 동기(시간 제한), 이미지 AI는 작업 실행기 |

#### 2.3-2. 백엔드 모듈 규칙

```
com.teamzero.fitme
├── common/            오류 응답, 보안 설정, 시간(KST Clock), 페이지
├── auth/              ← 다른 모듈이 import 가능: auth.CurrentUser
├── avatar/
│   ├── AvatarService.java        (public, 모듈의 공개 API)
│   ├── api/                      (Controller, 요청·응답 DTO)
│   ├── domain/                   (엔티티, 값 객체 — package-private)
│   └── persistence/              (Repository — package-private)
├── wardrobe/ … 같은 구조
└── ai/                ← 외부 AI 포트 인터페이스와 어댑터 구현
```

1. 다른 모듈의 `domain`·`persistence` 패키지를 import하지 않는다. 다른 모듈은 루트의 `*Service` 인터페이스와 그 DTO만 쓴다.
2. 다른 모듈의 테이블을 JPA 연관관계로 직접 잇지 않는다. 다른 모듈 엔티티는 ID(`Long`, `UUID`)로만 참조한다. DB 외래 키는 그대로 둔다.
3. 의존 방향은 2.2-2 그림을 따른다. 순환이 생기면 이벤트로 끊는다.
4. `recommendation`은 DB·HTTP에 의존하지 않는 순수 계산 모듈이다. `session`이 후보 옷·날씨·프로필을 모아 `RecommendationInput`으로 넘기고 `RecommendationResult`를 받는다. 그래서 FIXTURE 단위 테스트가 쉽다.
5. 규칙 검사는 Spring Modulith `ApplicationModules.verify()` 또는 ArchUnit 테스트 하나로 CI에서 막는다.

**이벤트 목록 (제안)**

| 이벤트 | 발행 | 구독 | 하는 일 |
|---|---|---|---|
| `GarmentPhotoUploaded` | wardrobe | job | 배경 제거 → 태깅 작업 등록 (실제로는 같은 트랜잭션에서 작업 행을 넣고, 이벤트는 실행기를 깨우는 신호로만 쓴다) |
| `GarmentProcessed` | job | wardrobe | 정리 이미지 키·태그·템플릿 후보 저장, 상태 `AUTO_TAGGED` |
| `GarmentDeleted` | wardrobe | share, media | 그 옷이 든 진행 중 투표 표시, 더는 쓰이지 않는 이미지 삭제 작업 등록 |
| `SessionDeleted` | session | media | (세션에는 이미지가 없으므로 현재 구독 없음. 확장용) |
| `UserDeleted` | auth | avatar, wardrobe, session, media | 계정 데이터 삭제(DB는 CASCADE), 저장소 이미지 삭제 작업 등록(FR-35) |

#### 2.3-3. 프론트엔드 ↔ 백엔드 규칙

- API 주소는 `/api` 하나로 시작한다(같은 도메인). 프론트엔드는 `api client` 모듈 한 곳에서만 `fetch`를 부른다.
- 모든 오류 응답은 6.2 형식이다. `api client`가 `error.code`로 분기한다.
- 서버 시간이 기준이다. 날짜 허용 범위(오늘 ~ +1년, KST) 검사는 화면과 서버 둘 다 하지만, 서버 결과가 우선한다.
- 결과 화면은 핏 3개와 각 옷의 템플릿 값·이미지 주소를 **한 번에** 받는다. 핏 바꿔 보기는 서버를 다시 부르지 않는다(NFR-04).
- 방문자 투표자 토큰: 처음 투표할 때 브라우저가 UUID를 만들어 `localStorage`에 두고 헤더로 보낸다. 서버는 해시만 저장한다(result-sharing.md 4-1).

#### 2.3-4. 비동기 작업 (옷 등록)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: 업로드 저장 + 작업 행 추가
    QUEUED --> RUNNING: 실행기가 SKIP LOCKED로 가져감
    RUNNING --> SUCCEEDED: 배경 제거 · 태깅 · 템플릿 후보 저장
    RUNNING --> QUEUED: 일시 오류, 재시도(최대 3회, 지수 대기)
    RUNNING --> FAILED: 재시도 초과 · 영구 오류
    FAILED --> QUEUED: 사용자가 다시 시도
    SUCCEEDED --> [*]
```

- 실행기는 2초마다 `QUEUED`이고 `run_after <= now()`인 작업을 최대 N개(스레드 풀 크기) 가져간다.
- `RUNNING`인 채로 10분이 지나면(서버 재시작 등) `QUEUED`로 되돌린다.
- 한 작업 = 옷 한 벌의 "배경 제거 → 대표색 계산 → 태깅 → 템플릿 후보" 묶음. 단계별 결과를 저장해 재시도 때 끝난 단계는 건너뛴다.
- 태깅이 끝내 실패하면 옷은 남기고 `tag_status = FAILED`로 두어 사용자가 직접 고르게 한다(llm.md 7-3).

### 2.4 Data Flow

#### 2.4-1. 아바타 만들기

```mermaid
sequenceDiagram
    participant U as 사용자
    participant FE as React
    participant MP as MediaPipe (브라우저)
    participant API as Spring Boot
    participant DB as PostgreSQL

    U->>FE: 아바타 만들기 시작
    FE->>U: 사진 이용 안내·동의 (FR-02)
    alt 동의 + 사진 있음
        U->>FE: 얼굴·전신 사진 선택 (FR-03)
        FE->>MP: 특징점 · 포즈 · 분할 (기기 안)
        MP-->>FE: 얼굴형 · 피부톤 · 헤어 · 안경 · 체격 · 체형 후보
        Note over FE: 사진은 메모리에서만 쓰고 버린다
    else 동의 안 함 · 사진 없음
        FE->>FE: 기본값으로 편집 화면 (FR-34)
    end
    U->>FE: 편집 · 보정 · 키 입력 (140~210cm)
    FE->>FE: 부품 조립 + 메시 변형 미리보기 (렌더러)
    U->>FE: 확인
    FE->>API: PUT /api/me/avatar (선택값 + 값 출처)
    API->>API: 범위 검증 (부품 코드 · 키 · 보정값)
    API->>DB: avatar upsert, status = READY
    API-->>FE: 200 아바타
```

#### 2.4-2. 옷 등록

```mermaid
sequenceDiagram
    participant FE as React
    participant API as Spring Boot
    participant OBJ as 저장소
    participant DB as PostgreSQL
    participant W as 작업 실행기
    participant AI as 배경 제거 · 태깅 API

    FE->>API: POST /api/me/garments (multipart, 여러 장)
    API->>API: 형식 · 크기 검증, EXIF 제거 (NFR-11)
    API->>OBJ: 원본 저장
    API->>DB: garment(tag_status=PENDING) + ai_job(QUEUED)
    API-->>FE: 202 [garmentId, jobId]
    loop 1.5초마다
        FE->>API: GET /api/jobs/{jobId}
    end
    W->>DB: 작업 가져가기 (SKIP LOCKED)
    W->>AI: 배경 제거
    W->>OBJ: 정리 이미지 저장
    W->>W: 대표색 계산 (픽셀)
    W->>AI: 속성 태깅 (JSON 스키마)
    W->>DB: 태그 · 템플릿 후보 저장, SUCCEEDED
    FE->>API: GET /api/me/garments/{id}
    FE->>FE: 확인 화면: 정리 이미지 + 템플릿 미리 입혀 보기
    FE->>API: PATCH /api/me/garments/{id} (확인·수정, tag_status=CONFIRMED)
```

#### 2.4-3. 추천

```mermaid
sequenceDiagram
    participant FE as React
    participant S as session
    participant WX as weather
    participant OM as Open-Meteo
    participant R as recommendation (순수 계산)
    participant DB as PostgreSQL

    FE->>S: POST /api/sessions/{id}/recommendations
    S->>DB: 세션 · 아바타 · 지역 · 상황 조회
    opt 날짜·지역 있음
        S->>WX: 날씨(날짜, 지역)
        WX->>OM: 예보 (오늘 ~ +16일 안)
        alt 예보 실패 · 예보 범위 밖
            WX->>DB: 기상청 일별 평년값
        end
        WX-->>S: 기온 · 강수(14일 이내만) · 출처 · 계절
    end
    Note over S: 날짜 없음 → 오늘 계절, 지역 없음 → 날씨 미반영 (Q-12 제안)
    S->>DB: 후보 옷 (내 옷 + 활성 기본 제공)
    S->>R: RecommendationInput
    R-->>S: 핏 최대 3개 · 점수 · reasons · 부족 원인 · 챙길 것
    S->>DB: weather_result · outfit · outfit_item 저장, status = RECOMMENDED
    S-->>FE: 핏 + 각 옷의 템플릿 값 · 이미지 주소 + 날씨 · 출처
    FE->>FE: 렌더러로 Best 핏 착장 (서버 왕복 없음)
```

- 외부 AI를 부르지 않으므로 추천 요청 전체 목표는 3초 이내(제안)다. 대부분은 날씨 API 시간이다.
- 상황이 "기타"면 세션 저장 시점에 이미 해석해 `situation_interpreted`에 넣어 둔다(4.2 `POST /api/interpretations/situation`). 추천 시점에는 LLM을 부르지 않는다.

#### 2.4-4. 공유와 투표

```mermaid
sequenceDiagram
    participant O as 소유자
    participant V as 방문자
    participant API as share 모듈
    participant DB as PostgreSQL

    O->>API: PUT /api/sessions/{id}/share
    API->>DB: share_token = 새 UUID
    API-->>O: /s/{shareToken}
    O->>API: POST /api/sessions/{id}/polls (핏 A·B, 질문)
    V->>API: GET /api/share/{shareToken}
    API->>DB: 토큰으로 세션 조회 (NULL이면 404)
    API-->>V: 핏 · 옷 · 아바타 선택값 (체형 정보·근거 제외)
    V->>API: PUT /api/share/{token}/polls/{pollId}/vote (X-Voter-Token)
    API->>API: 선택값 · 이유 칩 목록 검증 (NFR-08)
    API->>DB: vote upsert (poll_id, voter_token_hash)
    API-->>V: 비율 · 칩 집계 (투표한 뒤에만)
```

- 방문자도 아바타를 볼 수 있어야 하므로 공유 응답에는 아바타 **선택값**(부품·색·체형 변형값)이 들어간다. 키·체격·보정 같은 체형 원래 값과 체형 근거 문구는 빼고 렌더러가 쓰는 변형값만 보낸다(FR-28, D-21과 함께 확인).

### 2.5 Dependencies

| Component | Depends On | Purpose |
|-----------|-----------|---------|
| `session` | `weather`, `recommendation`, `wardrobe`, `catalog`, `reference`, `avatar`, `interpretation` | 입력을 모아 추천 실행 |
| `recommendation` | 없음 (입력 객체만) | 결정적 계산 |
| `weather` | `reference`, `OpenMeteoPort` | 예보 + 평년값 + FIXTURE |
| `wardrobe` | `media`, `job`, `catalog` | 업로드, 작업 등록, 템플릿 후보 |
| `job` | `ai` 포트들, `media` | 이미지 AI 호출 |
| `share` | `session`, `catalog`, `avatar` | 공유 화면 조립, 사용자 핏 검증 |
| `interpretation` | `TextInterpretationPort`, 키워드 사전 | 해석 + 폴백 |
| 프론트 `renderer` | 정적 에셋, PixiJS | 부품 조립 + 메시 변형 |

---

## 3. Data Model

### 3.1 ERD

v3 ERD(PRD v3 10-1, 이전 판 `git show 1bc9966:docs/design/architecture.md` 7-2)에서 v4로 바꾼 점은 3.4에 있다. 모델을 이렇게 정한 이유는 [architecture.md](../../design/architecture.md) 3장에 있다.

```mermaid
erDiagram
    APP_USER ||--o| AVATAR : has
    APP_USER ||--o{ GARMENT : owns
    APP_USER ||--o{ STYLE_SESSION : owns
    APP_USER ||--o{ AI_JOB : requests
    GARMENT_TEMPLATE ||--o{ GARMENT : "shaped by"
    GARMENT ||--o| PURCHASE_CANDIDATE : "details (CANDIDATE)"
    GARMENT ||--o{ AI_JOB : "processed by"
    SITUATION ||--o{ STYLE_SESSION : "selected in"
    REGION ||--o{ STYLE_SESSION : "selected in"
    REGION }o--o| CLIMATE_STATION : "fallback normals"
    CLIMATE_STATION ||--o{ CLIMATE_NORMAL : has
    STYLE_SESSION ||--o| WEATHER_RESULT : has
    STYLE_SESSION ||--o{ OUTFIT : has
    STYLE_SESSION |o--o| GARMENT : "purchase target"
    OUTFIT ||--|{ OUTFIT_ITEM : contains
    GARMENT ||--o{ OUTFIT_ITEM : "used in"
    STYLE_SESSION ||--o{ POLL : has
    OUTFIT ||--o{ POLL : "option A or B"
    POLL ||--o{ VOTE : receives

    APP_USER {
        uuid user_id PK
        text auth_provider "D-06"
        text provider_subject "D-06"
        text display_name
        timestamptz created_at
    }
    AVATAR {
        uuid user_id PK "FK, 계정당 1개"
        text status "DRAFT READY"
        text gender "nullable, FR-30 제안"
        text face_shape "부품 코드"
        text eyes "부품 코드"
        text eyebrows "부품 코드"
        text mouth "부품 코드"
        text hair_style "부품 코드"
        text hair_color "색 코드"
        text glasses "부품 코드, NONE 허용"
        text skin_tone "13 17 19 21 22 23 25 27"
        text personal_color "SPRING_WARM … UNKNOWN"
        smallint height_cm "140-210 nullable"
        text build_level "nullable, 3단계"
        text bone_type "nullable"
        jsonb body_adjustments "부위별 보정 FR-34"
        jsonb value_sources "항목별 AI분석 직접선택 기본값"
        text asset_version "렌더러 에셋 판"
        timestamptz updated_at
    }
    GARMENT {
        bigint garment_id PK
        text source "CATALOG OWNED CANDIDATE"
        uuid owner_user_id FK "CATALOG면 NULL"
        text category "TOP BOTTOM OUTER DRESS SHOES BAG"
        text garment_type "티셔츠 셔츠 …"
        text template_code FK "nullable, 템플릿 밖은 NULL"
        text fit
        text length
        text neckline
        text collar
        text sleeve
        text closure
        text pocket
        text color_hex
        text color_name "퍼스널컬러 팔레트 이름"
        text pattern "SOLID STRIPE CHECK"
        text material
        text_array seasons
        smallint formality "1-5"
        text original_image_key "nullable"
        text image_key "정리 이미지"
        text tag_status "PENDING AUTO_TAGGED CONFIRMED FAILED"
        jsonb auto_tags "모델 원본 출력"
        text author "CATALOG"
        text license "CATALOG"
        boolean active
        timestamptz deleted_at
        timestamptz created_at
    }
    GARMENT_TEMPLATE {
        text template_code PK
        text category
        text garment_type
        text asset_key "기준 몸판 · 메시 정의"
        text_array required_parts
        text_array allowed_fits
        text_array allowed_lengths
        int version
        boolean active
    }
    PURCHASE_CANDIDATE {
        bigint garment_id PK "FK"
        text product_url
        int price_krw
        text memo
        text decision "BUY HOLD SKIP BOUGHT"
        timestamptz decided_at
    }
    STYLE_SESSION {
        uuid session_id PK
        uuid owner_user_id FK
        text purpose "OUTFIT PURCHASE"
        text status "DRAFT RECOMMENDED"
        text situation_code FK "nullable"
        text situation_other_text "기타 입력"
        jsonb situation_interpreted
        date target_date "nullable, 오늘 ~ +1년"
        text region_code FK "nullable"
        text item_scope "MINE_FIRST MINE_ONLY"
        bigint candidate_garment_id FK "PURCHASE만"
        text_array concern_chips "FR-46"
        text concern_text
        jsonb concern_interpreted
        uuid share_token "UNIQUE, NULL이면 비공유"
        timestamptz created_at
        timestamptz updated_at
    }
    WEATHER_RESULT {
        uuid session_id PK "FK"
        text source "OPEN_METEO_FORECAST CLIMATE_NORMAL FIXTURE NONE"
        numeric temp_max
        numeric temp_min
        numeric temp_avg
        smallint precip_prob_max "nullable"
        numeric snowfall_sum "nullable"
        boolean precip_applied "14일 이내만 true"
        text season
        timestamptz fetched_at
    }
    OUTFIT {
        bigint outfit_id PK
        uuid session_id FK
        text origin "AI USER"
        smallint rank_order "AI만"
        numeric score "AI만"
        jsonb reasons "AI만, 적용 규칙"
        timestamptz created_at
    }
    OUTFIT_ITEM {
        bigint outfit_id PK "FK"
        text slot PK "TOP BOTTOM OUTER SHOES DRESS"
        bigint garment_id FK
    }
    POLL {
        bigint poll_id PK
        uuid session_id FK
        bigint outfit_a_id FK
        bigint outfit_b_id FK
        text question
        text status "OPEN CLOSED"
        timestamptz created_at
        timestamptz closed_at
    }
    VOTE {
        bigint poll_id PK "FK"
        text voter_token_hash PK
        text choice "A B NEITHER"
        text_array reason_codes "0-2개"
        timestamptz updated_at
    }
    SITUATION {
        text situation_code PK
        text label
        smallint formality_min
        smallint formality_max
        numeric formality_target
        text_array allowed_shoe_types "nullable"
        smallint sort_order
    }
    REGION {
        text region_code PK "행정구역 코드"
        text parent_code "광역이면 NULL"
        text level "SIDO SIGUNGU"
        text name
        text display_group "전남·광주 나눔 표시용"
        numeric latitude "시·군·구청"
        numeric longitude
        text station_id FK "nullable"
    }
    CLIMATE_STATION {
        text station_id PK
        text name
    }
    CLIMATE_NORMAL {
        text station_id PK "FK"
        smallint month_day PK "MMDD"
        numeric temp_max
        numeric temp_min
    }
    AI_JOB {
        uuid job_id PK
        uuid user_id FK
        text kind "GARMENT_PROCESS STORAGE_PURGE"
        bigint garment_id FK "nullable"
        text status "QUEUED RUNNING SUCCEEDED FAILED"
        jsonb progress "단계별 결과"
        smallint attempts
        timestamptz run_after
        text provider
        int elapsed_ms
        numeric cost_estimate
        text error_code
        timestamptz created_at
        timestamptz finished_at
    }
```

테이블 이름은 PostgreSQL 예약어와 겹치지 않게 `app_user`, `style_session`으로 한다(`user`는 예약어, `session`은 SQL 표준 키워드).

### 3.2 테이블 명세

| 테이블 | 설명 | 주요 제약 | 관련 |
|---|---|---|---|
| `app_user` | 소유자 계정. 방문자는 저장하지 않는다 | (`auth_provider`, `provider_subject`) UNIQUE. 컬럼은 D-06 후 확정 | FR-26, FR-35 |
| `avatar` | 계정당 하나. **이미지가 아니라 선택값**이다. 렌더러가 이 값과 정적 에셋으로 그린다 | PK = `user_id`(1:1). `height_cm` CHECK 140~210. 부품 코드는 앱에서 에셋 목록(`asset_version`)과 대조. `body_adjustments` 예: `{"shoulder": 1, "arm": 0, "waist": -1}` (−2~+2, Q-07 제안) | FR-32~FR-34, FR-45, FR-53 |
| `garment` | **내 옷, 구매 후보, 기본 제공 의상을 한 테이블에** 둔다(3.4). 템플릿 값(형태·부품·표면)과 추천 속성(계절·격식)을 함께 가진다 | CHECK (`source = 'CATALOG'`) = (`owner_user_id IS NULL`). `formality` CHECK 1~5. `seasons` 1개 이상. `template_code`가 NULL이면 이미지로만 표시(신발·가방, PRD 0-7). 삭제는 `deleted_at` 표시 | FR-20, FR-36~FR-39, FR-41, FR-47 |
| `garment_template` | 의상 템플릿 정의. 기준 몸판 에셋과 메시 정의 파일 위치, 고를 수 있는 핏·기장·부품 | 시드 데이터. 에셋 파일과 같은 판(`version`)으로 관리 | FR-47, FR-53, Q-26 |
| `purchase_candidate` | 구매 후보만의 정보 | `garment.source = 'CANDIDATE'`인 행에만(앱 검증) | FR-41, FR-43 |
| `style_session` | 코디 추천·구매 고민 한 번 | `situation_code`·`target_date`·`region_code` 모두 NULL 허용(FR-11 선택 입력). `situation_code = 'OTHER'`이면 `situation_other_text` 필수. `share_token` UNIQUE. `purpose = 'PURCHASE'`이면 `candidate_garment_id` 필수 | FR-01, FR-06, FR-11, FR-25, FR-46, FR-50 |
| `weather_result` | 추천에 쓴 날씨와 계절, 출처 | 세션당 0..1. 지역을 건너뛰면 `source = 'NONE'`, 기온 NULL | FR-12, FR-13, NFR-09 |
| `outfit`, `outfit_item` | 핏과 슬롯별 옷 | `origin = 'AI'`일 때만 순위·점수·이유. `outfit_item` PK(outfit_id, slot). 슬롯과 `garment.category` 일치. `DRESS`가 있으면 `TOP`·`BOTTOM` 없음(앱 검증). 방문자 핏(`USER`)은 `source = 'CATALOG'` 옷만(NFR-08) | FR-14~FR-19, FR-28 |
| `poll`, `vote` | A/B 투표 | 세션당 `OPEN` 1개(부분 UNIQUE 인덱스). `vote` PK(poll_id, voter_token_hash). `reason_codes` 0~2개, 앱 상수 목록 안 | FR-29 |
| `situation` | 상황 칩과 격식 범위·목표. `OTHER` 행 포함 | 시드. 대학생 기준 7개 + 기타(D-03) | FR-06, recommendation.md 3-2 |
| `region` | 광역 → 기초 2단계. 좌표는 시·군·구청 | 시드. 특별자치시는 하위 없음. 전남광주통합특별시는 `display_group`으로 둘로 나눠 표시. 일반구 제외, 제주 행정시 포함(Q-13 제안) | FR-11 |
| `climate_station`, `climate_normal` | 기상청 일별 평년값(1991~2020) | 시드 약 8만 행. Open-Meteo 실패·예보 범위 밖에서만 읽음 | FR-12, Q-11 |
| `ai_job` | 비동기 작업과 외부 AI 호출 기록 | 실행기 조회용 인덱스 (`status`, `run_after`) | NFR-14, NFR-15 |

### 3.3 인덱스

| 테이블 | 인덱스 | 쓰임 |
|---|---|---|
| `garment` | (`owner_user_id`, `category`) WHERE `deleted_at IS NULL` | 옷장 목록, 추천 후보 |
| `garment` | (`source`, `category`) WHERE `source = 'CATALOG' AND active` | 기본 제공 후보 |
| `garment` | GIN(`seasons`) | 계절 거르기(후보가 많아질 때) |
| `style_session` | (`owner_user_id`, `updated_at DESC`) | 내 세션 목록 |
| `style_session` | UNIQUE(`share_token`) | 공유 링크 |
| `poll` | UNIQUE(`session_id`) WHERE `status = 'OPEN'` | 세션당 진행 중 투표 1개 |
| `region` | (`parent_code`) | 2차 필터 |
| `ai_job` | (`status`, `run_after`) | 실행기 |

### 3.4 v3 ERD에서 바꾼 점 (제안)

| 항목 | v3 (PRD v3 10-1) | v4 이 문서 | 이유 |
|---|---|---|---|
| 아바타 | `AVATAR.avatar_image_key`, 생성 상태 GENERATING | **선택값 컬럼**(부품·색·체형·보정·값 출처), 이미지 없음 | 부품 조립(FR-45)이라 그림은 브라우저가 그린다 |
| 착장 결과 | `TRYON_RESULT`(조합 캐시) | **삭제** | 템플릿 착장은 브라우저에서 즉시 그린다. FR-52를 넣으면 다시 추가 |
| 옷 테이블 | `WARDROBE_ITEM` + `CATALOG_ITEM`, `OUTFIT_ITEM`은 둘 중 하나(XOR) | **`GARMENT` 하나** + `source` | 속성 목록이 같고(asset-spec 7-2) 추천 후보 조회·`OUTFIT_ITEM` 외래 키가 하나로 단순해진다. 구매 후보 전용 값은 `PURCHASE_CANDIDATE`로 분리 |
| 의상 속성 | 대표색, 형태 속성 | + **템플릿 값**(`template_code`, 핏·기장·넥라인·카라·소매·여밈·주머니·무늬·소재) | FR-47 |
| 세션 입력 | 상황·날짜·지역 필수, 드레스 코드 | 셋 다 NULL 허용, `situation_other_text`, 보완 특징(`concern_*`), 드레스 코드 컬럼 삭제 | FR-06, FR-11, FR-46, C-74 |
| 세션 상태 | DRAFT → AVATAR_READY → RECOMMENDED | **DRAFT → RECOMMENDED** | 아바타가 계정 단위라 세션에 아바타 단계가 없다 |
| 날씨 | 출처 3종 | + `NONE`(지역 건너뜀), `precip_applied` | FR-11, FR-12 |
| 지역 | `sido`, `sigungu` 문자열 컬럼 | 자기 참조 2단계(`parent_code`, `level`) + 평년값 지점 분리 | FR-11 2단계 필터 |
| 작업 | `TRYON_RESULT`가 작업 상태를 겸함 | **`AI_JOB`** 따로 | 옷 처리·저장소 삭제를 같은 실행기로 |
| 사용자 테이블 | `USER` | `app_user` | 예약어 |

### 3.5 삭제 규칙

| 삭제 | 함께 지워지는 것 | 방법 |
|---|---|---|
| 세션 (FR-24) | `weather_result`, `outfit`, `outfit_item`, `poll`, `vote` | `ON DELETE CASCADE`. 아바타·옷장은 남는다 |
| 옷 (FR-39) | 없음. `deleted_at` 표시 | 이미 핏에 쓰였으면 핏은 남기고 "삭제된 옷 포함" 표시. 쓰이지 않는 이미지는 `STORAGE_PURGE` 작업으로 삭제 |
| 사용자 핏 (FR-19) | `outfit_item` | 그 핏이 든 `OPEN` 투표는 앱에서 먼저 `CLOSED`로 바꾼 뒤 삭제(architecture.md 3-1) |
| 추천 다시 하기 | `origin = 'AI'` 핏만 | 사용자 핏은 남기고, AI 핏이 든 진행 중 투표는 마감 |
| 아바타 (FR-35) | 없음 | 선택값 행만 삭제. 이미지가 없어 저장소 작업 없음 |
| 계정 (FR-35) | 아바타, 내 옷·구매 후보, 세션 전부, 작업 | `app_user` 기준 CASCADE + 커밋 후 `UserDeleted` → 저장소 이미지 삭제 작업. 외부 AI에 남은 옷 이미지는 D-15 |
| 기본 제공 의상 | 지우지 않는다 | `active = false` |

### 3.6 시드 데이터

| 데이터 | 양 | 출처 | 비고 |
|---|---|---|---|
| `situation` | 7 + 기타 | recommendation.md 3-2 | 대학생 기준(Q-21) |
| `region` | 광역 17 + 기초 약 250 | 행정안전부 행정구역 코드 + 청사 주소 좌표(Q-13 제안) | 좌표 변환 스크립트를 `infra/seed/`에 둔다 |
| `climate_station`, `climate_normal` | 지점 수십 × 366 | 기상청 일별 평년값 | weather.md 1-2 |
| `garment_template` | MVP 종류 수 | PRD 0-7 제안 표(상의 3·하의 3·아우터 3·원피스 1) | Q-26 확정 후 |
| `garment` (CATALOG) | 계절 4 × 격식 구간 3 × 슬롯별 최소 수 | asset-spec 8장 규칙 | 템플릿 + 색 조합으로 만들어 이미지 제작 부담을 줄인다 |

---

## 4. API Specification

경로는 초안이다. 응답은 JSON, 시간은 ISO-8601(KST 오프셋 포함), 날짜는 `YYYY-MM-DD`.

### 4.1 Endpoint List

#### 소유자 (로그인 필요)

| Method | Path | Description | 관련 |
|---|---|---|---|
| GET | `/api/me` | 현재 사용자 | FR-26 |
| DELETE | `/api/me` | 계정과 모든 데이터 삭제 | FR-35 |
| GET | `/api/me/avatar` | 아바타 선택값 (없으면 404) | FR-34 |
| PUT | `/api/me/avatar` | 아바타 선택값 저장(만들기·고치기 같은 요청) | FR-32~FR-34, FR-45 |
| DELETE | `/api/me/avatar` | 아바타 삭제 | FR-35 |
| POST | `/api/me/garments` | 옷 사진 업로드(여러 장, `kind=OWNED|CANDIDATE`) → 202 | FR-36, FR-41 |
| GET | `/api/me/garments` | 옷장 목록 (`category`, `season`, `kind` 필터) | FR-39 |
| GET | `/api/me/garments/{garmentId}` | 옷 하나 (태그·템플릿 값·이미지 주소) | FR-38 |
| PATCH | `/api/me/garments/{garmentId}` | 태그·템플릿 값 확인·수정 | FR-38, FR-47 |
| DELETE | `/api/me/garments/{garmentId}` | 옷 삭제(표시) | FR-39 |
| PATCH | `/api/me/garments/{garmentId}/purchase` | 구매 판단 기록, "샀어요"면 보유로 옮김 | FR-43 |
| GET | `/api/jobs/{jobId}` | 작업 상태 | NFR-15 |
| POST | `/api/jobs/{jobId}/retry` | 실패 작업 다시 시도 | NFR-15 |
| POST | `/api/sessions` | 세션 생성(`purpose`) | FR-01 |
| GET | `/api/sessions` | 내 세션 목록 | FR-26 |
| GET | `/api/sessions/{sessionId}` | 세션 전체(체형 근거 포함) | FR-16~FR-18 |
| PATCH | `/api/sessions/{sessionId}` | 입력값 저장·임시 저장 | FR-25 |
| DELETE | `/api/sessions/{sessionId}` | 세션 삭제 | FR-24 |
| POST | `/api/sessions/{sessionId}/recommendations` | 추천 실행·다시 실행 | FR-12~FR-17 |
| PUT / DELETE | `/api/sessions/{sessionId}/share` | 공유 시작(새 토큰)·중단 | FR-18 |
| POST | `/api/sessions/{sessionId}/polls` | 투표 열기 | FR-29 |
| PATCH | `/api/sessions/{sessionId}/polls/{pollId}` | 투표 마감 | FR-29 |
| DELETE | `/api/sessions/{sessionId}/outfits/{outfitId}` | 사용자 핏 삭제 | FR-19 |
| POST | `/api/interpretations/concerns` | 보완 특징 자유 입력 해석 | FR-46 |
| POST | `/api/interpretations/situation` | "기타" 상황 해석 | FR-06, Q-14 |

#### 방문자 (로그인 없음)

| Method | Path | Description | 관련 |
|---|---|---|---|
| GET | `/api/share/{shareToken}` | 공유 화면 데이터(체형 원래 값·근거 제외) | FR-18, FR-28 |
| POST | `/api/share/{shareToken}/outfits` | 사용자 핏 게시(기본 제공 의상만) | FR-19, NFR-08 |
| PUT | `/api/share/{shareToken}/polls/{pollId}/vote` | 투표·변경 (`X-Voter-Token`) | FR-29 |
| GET | `/api/share/{shareToken}/polls/{pollId}/result` | 결과(투표한 토큰만) | FR-29 |

#### 공용 (로그인 없음, 캐시 가능)

| Method | Path | Description |
|---|---|---|
| GET | `/api/situations` | 상황 칩 목록 |
| GET | `/api/regions?parent={code}` | 광역 목록(파라미터 없음) 또는 기초 목록 |
| GET | `/api/catalog/garments` | 기본 제공 의상(사용자 핏 편집기용) |
| GET | `/api/templates` | 의상 템플릿 목록과 에셋 판 |

### 4.2 Detailed Specification (주요 요청)

#### `PUT /api/me/avatar`

**Request:**
```json
{
  "parts": { "faceShape": "OVAL_02", "eyes": "EYE_04", "eyebrows": "BROW_02",
             "mouth": "MOUTH_01", "hairStyle": "HAIR_F_SEETHROUGH", "glasses": "NONE" },
  "colors": { "skinTone": "21", "hairColor": "DARK_BROWN" },
  "personalColor": "SUMMER_COOL",
  "gender": null,
  "body": { "heightCm": 168, "buildLevel": "REGULAR", "boneType": "UNKNOWN",
            "adjustments": { "shoulder": 1, "arm": 0, "waist": 0, "head": 0 } },
  "valueSources": { "faceShape": "AI", "skinTone": "EDITED", "heightCm": "USER" },
  "assetVersion": "v1"
}
```

**Response (200):** 저장된 아바타 + `status: "READY"`.
**Errors:** `400 VALIDATION_ERROR`(모르는 부품 코드, 키 범위 밖, 보정값 −2~+2 밖).

- 사진 관련 필드는 없다. 분석 결과는 `valueSources`의 값(`AI`)으로만 남는다(2.1-3).

#### `POST /api/me/garments`

**Request:** `multipart/form-data` — `files[]`(최대 10장, 장당 10MB, JPEG·PNG·HEIC·WebP), `kind`(`OWNED` | `CANDIDATE`), 구매 후보면 `productUrl`·`priceKrw`·`memo`(선택).

**Response (202):**
```json
{ "items": [ { "garmentId": 1201, "jobId": "8f0c…", "tagStatus": "PENDING" } ] }
```

**Errors:** `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `429 RATE_LIMITED`(등록 한도 D-19).

#### `GET /api/jobs/{jobId}`

```json
{ "jobId": "8f0c…", "status": "RUNNING", "step": "TAGGING", "garmentId": 1201, "error": null }
```

#### `PATCH /api/sessions/{sessionId}`

```json
{
  "situationCode": "OTHER", "situationOtherText": "동아리 OB 모임",
  "targetDate": "2027-03-14", "regionCode": "11680",
  "itemScope": "MINE_FIRST",
  "concernChips": ["SHOULDER", "LEGS"], "concernText": "어깨가 좀 넓어 보였으면"
}
```

- 날짜는 오늘(KST) ~ +1년만 받는다. 모든 필드는 생략·NULL 가능(FR-11, FR-25).

#### `POST /api/interpretations/concerns`

**Request:** `{ "text": "머리가 조금만 작았으면, 다리 좀만 더 길게" }`
**Response (200):**
```json
{ "chips": [ { "part": "HEAD", "direction": "SMALLER" }, { "part": "LEGS", "direction": "LONGER" } ],
  "ignored": [], "source": "LLM", "message": "이렇게 이해했어요" }
```

- LLM이 실패하거나 시간 제한(3초)을 넘으면 키워드 사전으로 해석하고 `source: "DICTIONARY"`. 둘 다 못 하면 빈 `chips`와 "칩으로 골라 주세요" 안내(FR-46). 해석 결과를 저장하지는 않는다. 사용자가 확인한 값을 세션 `PATCH`로 보낸다.

#### `POST /api/sessions/{sessionId}/recommendations`

**Response (200):**
```json
{
  "weather": { "source": "OPEN_METEO_FORECAST", "tempMax": 7.0, "tempMin": -4.0,
               "season": "WINTER", "precipApplied": true, "attribution": "Open-Meteo (CC BY 4.0)" },
  "outfits": [
    { "outfitId": 501, "rank": 1, "score": 8.5,
      "items": [ { "slot": "TOP", "garmentId": 1201, "source": "OWNED",
                   "template": { "code": "TOP_SHIRT", "fit": "REGULAR", "length": "HIP",
                                 "neckline": "COLLAR", "sleeve": "LONG", "colorHex": "#F4F4F2", "pattern": "SOLID" },
                   "imageUrl": "https://…(만료 주소)" } ],
      "reasons": [ { "rule": "S1", "text": "발표 자리에 맞게 단정한 옷으로 골랐어요" } ] }
  ],
  "shortage": null,
  "carryTips": [ "추워요: 목도리, 장갑" ]
}
```

- 3개 미만이면 `shortage: { "count": 1, "causes": ["WINTER_BOTTOM_MISSING"], "fillWithCatalog": true }`(FR-15).

#### `PUT /api/share/{shareToken}/polls/{pollId}/vote`

**Headers:** `X-Voter-Token: <브라우저 UUID>` · **Request:** `{ "choice": "A", "reasonCodes": ["COLOR", "FIT_TO_PLACE"] }`
**Response (200):** `{ "result": { "A": 0.6, "B": 0.3, "NEITHER": 0.1, "reasons": { "COLOR": 4 } } }`

### 4.3 공통 규칙

- 소유자 API는 로그인 사용자와 소유자가 다르면 **404**로 응답한다(존재를 드러내지 않음).
- 공유가 중단된 `shareToken`은 404.
- 방문자 쓰기 API(사용자 핏, 투표)는 IP·투표자 토큰별 요청 수를 제한한다(D-10. 제안: 분당 20회).
- 외부 API 키는 서버 환경 변수에만 둔다(NFR-07). 응답·로그에 남기지 않는다.
- 날씨를 담은 응답에는 `attribution`을 넣는다(NFR-09).
- 이미지 주소는 매 응답마다 새로 발급한 만료 주소다. 프론트엔드는 저장하지 않는다.

---

## 5. UI/UX Design

> **디자이너 시안 대기.** 화면 배치와 Page UI 체크리스트는 시안을 받은 뒤 채운다. 지금은 화면 목록과 화면이 쓰는 API만 정해 둔다. 아바타 생성 화면은 팀원 디자인 파일 "FitMe 아바타 생성 v4"의 1-1~1-3을 일부 확인했고(값 출처 표시 7종, 사진 경로 A~D), 나머지는 파일을 받은 뒤 반영한다.

### 5.1 화면 목록 (흐름 기준)

| 화면 | 경로 (제안) | 사용 API | 관련 |
|---|---|---|---|
| 로그인 | `/login` | D-06 | FR-26 |
| 홈 · 내 세션 목록 | `/` | `GET /api/sessions` | FR-26 |
| 아바타 만들기 시작 · 사진 동의 | `/avatar/new` | — | FR-02, FR-03 |
| 사진 분석 중 · 결과 | `/avatar/analyze` | — (브라우저 분석) | FR-32, FR-33 |
| 아바타 편집 · 보정 · 키 | `/avatar/edit` | `GET`/`PUT /api/me/avatar` | FR-34, FR-45 |
| 아바타 확인 | `/avatar/confirm` | `PUT /api/me/avatar` | FR-34 |
| 옷장 목록 | `/wardrobe` | `GET /api/me/garments` | FR-39 |
| 옷 등록 · 처리 중 · 확인 | `/wardrobe/new`, `/wardrobe/{id}/confirm` | `POST /api/me/garments`, `GET /api/jobs/{id}`, `PATCH` | FR-36~FR-38 |
| 세션 입력: 상황 · 날짜·지역 · 보완 특징 · 범위 | `/sessions/{id}/input/*` | `PATCH /api/sessions/{id}`, `/api/situations`, `/api/regions`, `/api/interpretations/*` | FR-06, FR-11, FR-46, FR-50 |
| 결과 | `/sessions/{id}/result` | `POST …/recommendations`, `GET /api/sessions/{id}` | FR-14~FR-17, FR-28, FR-31 |
| 공유 설정 · 투표 열기 | 결과 화면 안 | `PUT …/share`, `POST …/polls` | FR-18, FR-29 |
| 공유 화면(방문자) | `/s/{shareToken}` | `GET /api/share/{token}`, 투표 API | FR-18, FR-19, FR-29 |
| 구매 고민 | `/sessions/{id}/purchase` | 추천 API + `PATCH …/purchase` | FR-41~FR-43 |

입력 순서(아바타 먼저인지, 상황 먼저인지)는 Q-01이 정해지면 라우트 순서만 바꾼다. API는 영향이 없다.

### 5.2 User Flow

```
첫 방문: 로그인 → 아바타 만들기(동의 → 사진 분석 → 편집 → 확인) → 세션 입력 → 결과 → 공유·투표
다음 방문: 홈 → 새 세션 → 세션 입력 → 결과
옷장: 홈 → 옷장 → 등록(촬영·갤러리) → 처리 중 → 확인
방문자: 공유 링크 → 핏 보기 → 투표(이유 칩) → 사용자 핏 만들기(선택)
```

### 5.3 프론트엔드 공용 컴포넌트

| Component | Location | Responsibility |
|---|---|---|
| `AvatarCanvas` | `src/shared/renderer/` | `AvatarSpec` + 옷 목록 → PixiJS 캔버스. 같은 입력이면 같은 그림 |
| `useJobPolling` | `src/shared/api/` | 작업이 끝날 때까지 폴링 |
| `ValueSourceBadge` | `src/shared/ui/` | AI 분석·AI 추천·직접 선택·수정함·기본값·모름·확인 필요 표시 |
| `RegionPicker` | `src/features/session/` | 광역 → 기초 2단계 |
| `ChipSelector` | `src/shared/ui/` | 상황·보완 특징·이유 칩 |

### 5.4 Page UI Checklist

> 시안을 받으면 화면마다 요소를 채운다. 지금 확정할 수 있는 요소만 적는다.

#### 세션 입력 (상황)
- [ ] 칩: 상황 7개 + "기타" (FR-06)
- [ ] 입력란: "기타"를 누르면 나타남, 해석 결과 "이렇게 이해했어요" (Q-14)

#### 세션 입력 (날짜·지역)
- [ ] 달력: 오늘 ~ +1년만 선택 가능, 건너뛰기 버튼 (FR-11)
- [ ] 지역: 광역 선택 → 기초 선택, 특별자치시는 2차 없음, 광주·전남 따로 (FR-11)

#### 결과
- [ ] Best 핏을 입은 아바타, 나머지 2개 목록, 옷마다 "내 옷"/"기본 제공" (FR-16, FR-17)
- [ ] 추천 이유 한 줄 요약 + 입력 항목별 반영 여부 (FR-28)
- [ ] 날씨 줄 + 출처 "Open-Meteo" 또는 "평년 기온" / "날씨 미반영" (NFR-09, Q-12)
- [ ] 챙길 것 최대 2개 (FR-31)

---

## 6. Error Handling

### 6.1 Error Code Definition

| HTTP | `error.code` | 원인 | 화면 처리 |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | 형식·범위 위반 (`details.fieldErrors`) | 해당 입력란에 표시 |
| 401 | `UNAUTHENTICATED` | 로그인 필요 | 로그인 화면으로 |
| 403 | `CSRF_INVALID` | CSRF 토큰 없음 | 새로고침 안내 |
| 403 | `VOTE_REQUIRED` | 투표 전 결과 조회 | 투표 화면으로 |
| 404 | `NOT_FOUND` | 없음 · 남의 자원 · 공유 중단 | "찾을 수 없어요" |
| 409 | `INVALID_STATE` | 예: 아바타 없이 추천, 마감된 투표에 투표 | 원인 문구 |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | 업로드 크기·형식 | 다시 고르기 |
| 429 | `RATE_LIMITED` | 요청 한도 (D-10, D-19) | 잠시 뒤 다시 |
| 502 | `WEATHER_UNAVAILABLE` | 예보·평년값 모두 없음 | 원인 + 다시 시도 (FR-12) |
| 500 | `INTERNAL_ERROR` | 서버 오류 | 공통 오류 화면, 서버 로그에 요청 ID |

- 추천 결과가 3개 미만인 것은 오류가 아니라 정상 응답의 `shortage`다(FR-15).
- 외부 AI 실패는 API 오류로 올리지 않는다. 작업 상태 `FAILED` + `error_code`(`AI_TIMEOUT`, `AI_REJECTED`, `IMAGE_UNREADABLE`)로 보이고, 화면은 "다시 시도"와 직접 입력을 준다(NFR-15).

### 6.2 Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "키는 140~210cm 사이로 입력해 주세요",
    "details": { "fieldErrors": { "body.heightCm": "RANGE" } },
    "requestId": "01JF…"
  }
}
```

---

## 7. Security Considerations

- [ ] **권한**: PRD 3장 표를 `share`·`auth` 모듈에서 검사하고, 역할 × 동작 전 행을 자동 테스트한다(NFR-03).
- [ ] **공유 토큰**: UUID v4, 공유 중단 시 NULL, 다시 공유하면 새 토큰(NFR-06).
- [ ] **세션 쿠키**: HttpOnly · Secure · SameSite=Lax, CSRF 토큰(Spring Security 기본).
- [ ] **업로드**: 확장자가 아니라 파일 내용으로 형식 검사, 크기 제한, EXIF 제거 후 저장, 원본 파일 이름은 저장 키에 쓰지 않음(NFR-11).
- [ ] **저장소**: 비공개 버킷, 만료 주소만(NFR-10). 기본 제공 의상 이미지는 공개 정적 파일 가능.
- [ ] **사진**: 얼굴·전신 사진은 서버로 보내지 않는다(제안 2.1-3). 동의 전에는 파일 선택 요소를 보여 주지 않는다(FR-02 인수 기준).
- [ ] **외부 키**: 환경 변수에만, 프론트엔드 번들 검사(NFR-07).
- [ ] **방문자 입력**: 투표 선택값·이유 칩·사용자 핏 옷 ID를 서버 목록과 대조(NFR-08). 자유 글 없음.
- [ ] **LLM 입력**: 사용자 문장은 데이터로만 넘기고 시스템 지시와 섞지 않는다. 출력은 JSON 스키마로 받고 칩 목록 밖 값은 버린다(프롬프트 주입 대비).
- [ ] **요청 수 제한**: 방문자 쓰기, 옷 업로드, 해석 API(D-10, D-19).
- [ ] **HTTPS**: Nginx에서 TLS 종료, HTTP는 HTTPS로 이동.

---

## 8. Test Plan

### 8.1 Test Scope

| Type | Target | Tool | Phase |
|---|---|---|---|
| 단위 | 추천 엔진(거르기·점수·동점·서로 다른 3개), 계절 판정, 해석 폴백, 템플릿 값 검증 | JUnit 5 | Do |
| 단위 (프론트) | 렌더러 입력 → 메시 꼭짓점 계산, 지역 선택, 폴링 훅 | Vitest | Do |
| 통합 | Repository·CASCADE 삭제·권한 매트릭스 | Spring Boot Test + Testcontainers | Do |
| 외부 연동 | Open-Meteo·AI 어댑터 성공·실패·시간 초과 | WireMock | Do |
| 모듈 경계 | 2.3-2 규칙 | Spring Modulith / ArchUnit | Do |
| L1 API | 4장 엔드포인트 | Playwright request | Do |
| L2/L3 UI·E2E | 시안 확정 후 | Playwright | Do (시안 후) |

### 8.2 L1: API Test Scenarios

| # | Endpoint | Method | Test | Status | Expected |
|---|---|---|---|:-:|---|
| 1 | `/api/me/avatar` | PUT | 키 139 | 400 | `fieldErrors.body.heightCm` |
| 2 | `/api/me/avatar` | PUT | 모르는 부품 코드 | 400 | `VALIDATION_ERROR` |
| 3 | `/api/me/garments` | POST | 텍스트 파일을 .jpg로 | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| 4 | `/api/me/garments` | POST | 정상 2장 | 202 | `items.length = 2`, 작업 `QUEUED` |
| 5 | `/api/sessions/{id}` | PATCH | 날짜 = 오늘 + 1년 + 1일 | 400 | 날짜 범위 |
| 6 | `/api/sessions/{id}/recommendations` | POST | FIXTURE 겨울 + 하의 없음 | 200 | `shortage.causes` 포함, 필터 위반 0 |
| 7 | `/api/sessions/{id}/recommendations` | POST | 같은 입력 두 번 | 200 | 두 응답의 핏·점수·이유 동일 |
| 8 | `/api/sessions/{id}` | GET | 다른 사용자 | 404 | `NOT_FOUND` |
| 9 | `/api/share/{token}` | GET | 공유 중단 후 | 404 | `NOT_FOUND` |
| 10 | `/api/share/{token}` | GET | 정상 | 200 | 체형 원래 값·체형 근거 없음 |
| 11 | `/api/share/{token}/polls/{id}/vote` | PUT | 목록 밖 칩 | 400 | `VALIDATION_ERROR` |
| 12 | `/api/share/{token}/polls/{id}/result` | GET | 투표 전 | 403 | `VOTE_REQUIRED` |
| 13 | `/api/share/{token}/outfits` | POST | 내 옷(OWNED) ID 포함 | 400 | 기본 제공만 허용 |
| 14 | `/api/sessions/{id}` | DELETE | 삭제 후 연결 행 | 204 | 연결 테이블 잔존 0 |
| 15 | `/api/interpretations/concerns` | POST | LLM 시간 초과(WireMock) | 200 | `source = DICTIONARY` |

### 8.3 경계값·결정성 (추천 엔진 단위)

- 일평균 20.0℃ → 여름, 5.0℃ → 봄/가을, 4.9℃ → 겨울(W1).
- 날짜 = 오늘 + 14일 → 강수 규칙 적용, + 15일 → 미적용(FR-12).
- 지역 없음 → `WEATHER_RESULT.source = NONE`, 계절은 날짜(또는 오늘) 월 기준(Q-12 제안).
- "내 옷 우선": 슬롯에 맞는 내 옷이 1벌이면 그 슬롯에 기본 제공이 나오지 않는다(FR-50).

### 8.4 Seed Data Requirements

| Entity | Minimum | Key Fields |
|---|:-:|---|
| `situation` | 8 | 격식 범위·목표 |
| `region` | 광역 3 + 기초 6 | 특별자치시 1, 광주·전남 포함 |
| `climate_normal` | 1지점 × 366 | 평년 최고·최저 |
| `garment_template` | 상의·하의·아우터 각 1 | 필수 부품 |
| `garment` (CATALOG) | 계절 4 × 슬롯별 3 | 계절·격식·색 이름 |
| 날씨 FIXTURE | 봄·여름·가을·겨울·비·눈·경계값 | 저장 응답 JSON |

---

## 9. Architecture Layers

### 9.1 백엔드 (모듈 안 3계층)

| Layer | 책임 | 위치 |
|---|---|---|
| Web | Controller, 요청·응답 DTO, 입력 검증 | `{module}/api/` |
| Service | 트랜잭션, 권한, 모듈 공개 API | `{module}/{Module}Service.java` |
| Domain | 엔티티, 값 객체, 규칙 | `{module}/domain/` |
| Persistence | Spring Data Repository | `{module}/persistence/` |
| Adapter | 외부 API 구현(포트 구현) | `ai/`, `weather/openmeteo/`, `media/s3/` |

- `recommendation`은 Domain만 있다(Web·Persistence 없음).
- 포트 인터페이스는 쓰는 쪽 모듈에 두고, 구현은 어댑터 패키지에 둔다. 프로필(`fixture`, `live`)로 구현을 바꾼다.

### 9.2 프론트엔드

| Layer | 책임 | 위치 |
|---|---|---|
| Page | 라우트 화면, 데이터 불러오기 | `src/features/{feature}/pages/` |
| Component | 화면 조각 | `src/features/{feature}/components/`, `src/shared/ui/` |
| Hook / Query | TanStack Query 훅, 폼 상태 | `src/features/{feature}/hooks/` |
| API | `fetch` 래퍼, 오류 변환 | `src/shared/api/` |
| Renderer | 아바타·착장 그리기(React 밖 순수 모듈 + 얇은 React 래퍼) | `src/shared/renderer/` |
| Analysis | MediaPipe 분석 → 부품·체형 후보 | `src/features/avatar/analysis/` |

- 페이지가 `fetch`를 직접 부르지 않는다. `features` 사이에서 서로 import하지 않고, 공용은 `shared`로 옮긴다.

---

## 10. Coding Convention Reference

### 10.1 Naming

| Target | Rule | Example |
|---|---|---|
| React 컴포넌트·파일 | PascalCase | `AvatarCanvas.jsx` |
| 훅 | `use` + camelCase | `useJobPolling.js` |
| JS 유틸 | camelCase | `formatKstDate.js` |
| 폴더 | kebab-case | `wardrobe-confirm/` |
| Java 클래스 | PascalCase | `RecommendationService` |
| Java 패키지 | 소문자 | `com.teamzero.fitme.wardrobe` |
| DB 테이블·컬럼 | snake_case, 단수 | `style_session.target_date` |
| API 경로 | 소문자 복수 명사, kebab-case | `/api/me/garments` |
| JSON 필드 | camelCase | `targetDate` |
| 코드 값(enum) | UPPER_SNAKE_CASE | `MINE_FIRST`, `OPEN_METEO_FORECAST` |

용어는 [glossary.md](../../glossary.md)를 따른다(세션 = `style_session`, 핏 = `outfit`, 사용자 추천 핏 = `outfit.origin = USER`).

### 10.2 Environment Variables

| Variable | Purpose | Scope |
|---|---|---|
| `VITE_API_BASE_URL` | API 주소(같은 도메인이면 `/api`) | Client |
| `SPRING_DATASOURCE_URL` / `USERNAME` / `PASSWORD` | PostgreSQL | Server |
| `STORAGE_ENDPOINT` / `STORAGE_BUCKET` / `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` | S3 호환 저장소 | Server |
| `STORAGE_PRESIGN_TTL` | 만료 주소 시간(기본 10분) | Server |
| `WEATHER_SOURCE_MODE` | `LIVE` / `FIXTURE` | Server |
| `OPEN_METEO_BASE_URL` | 날씨 API | Server |
| `AI_BG_REMOVAL_PROVIDER` / `AI_BG_REMOVAL_API_KEY` | 배경 제거 | Server |
| `AI_LLM_PROVIDER` / `AI_LLM_API_KEY` / `AI_LLM_MODEL` | 태깅·해석 | Server |
| `AI_MODE` | `LIVE` / `FIXTURE`(저장 응답) | Server |
| `AUTH_*` | 로그인(D-06) | Server |

### 10.3 This Feature's Conventions

| Item | Convention |
|---|---|
| 상태 관리 | 서버 데이터는 TanStack Query, 여러 화면이 쓰는 편집 값만 Zustand |
| 오류 처리 | 백엔드 `@RestControllerAdvice` 한 곳에서 6.2 형식, 프론트 `api client` 한 곳에서 분기 |
| 시간 | 서버는 `Clock`(KST) 주입. 테스트에서 날짜를 고정 |
| 규칙 번호 | 추천 코드에 recommendation.md 규칙 번호를 주석으로(`// S1`, `// F4`) |
| 설계 참조 | 핵심 클래스 머리에 `// Design Ref: §2.3-2 …` |

---

## 11. Implementation Guide

### 11.1 저장소 구조 (제안)

```
p-project/
├── frontend/                 Vite + React
│   ├── public/assets/v1/      얼굴 부품 · 기준 몸 · 의상 템플릿 · 메시 JSON
│   └── src/
│       ├── app/               라우터, 공통 레이아웃, QueryClient
│       ├── features/          auth, avatar, wardrobe, session, result, share
│       └── shared/            api, renderer, ui
├── backend/                  Spring Boot (Gradle)
│   └── src/main/java/com/teamzero/fitme/
│       ├── common/ auth/ avatar/ wardrobe/ catalog/ reference/
│       ├── weather/ session/ recommendation/ share/ interpretation/
│       └── job/ media/ ai/
│   └── src/main/resources/db/migration/   Flyway V1__… SQL
├── infra/
│   ├── docker-compose.yml     postgres, minio, wiremock (로컬)
│   ├── nginx/
│   └── seed/                  지역 · 평년값 · 상황 · 템플릿 · 기본 제공 의상
└── docs/
```

### 11.2 Implementation Order

0. [ ] **기술 검증 먼저 (PRD 0-7)**: PixiJS 메시로 기준 몸 + 상의 템플릿 1개를 키 3단계 × 핏 2종으로 그려 보고, MediaPipe로 얼굴형·피부톤 후보가 쓸 만한지 확인한다. 결과로 2.1의 "검증 후 확정" 항목을 정한다.
1. [ ] 기반: 저장소 구조, Docker Compose, Flyway V1(3장 전체), 오류 형식, 로그인(D-06 임시안), CI
2. [ ] 기준 데이터: 상황·지역·평년값 시드, `reference` API
3. [ ] 날씨: Open-Meteo 어댑터, 평년값 폴백, FIXTURE, 계절 판정 + 경계값 테스트
4. [ ] 추천 엔진: 순수 계산 모듈 + FIXTURE 단위 테스트(필터 위반 0, 결정성)
5. [ ] 아바타: 백엔드 선택값 API, 프론트 편집·확인, 렌더러, 사진 분석
6. [ ] 옷장: 업로드·검증·저장소, 작업 실행기, 배경 제거·태깅 어댑터, 확인 화면
7. [ ] 세션·결과: 입력 화면, 추천 API 연결, 결과 렌더링, 이유·챙길 것
8. [ ] 공유·투표·사용자 핏, 권한 매트릭스 테스트
9. [ ] 해석(LLM): 보완 특징·"기타" 상황, 사전 폴백
10. [ ] 구매 고민 도우미

### 11.3 Session Guide

#### Module Map

| Module | Scope Key | Description | Estimated Turns |
|---|---|---|:-:|
| 기술 검증 | `module-0` | 렌더러 메시 PoC, MediaPipe 분석 PoC (0-7) | 20-30 |
| 기반 | `module-1` | 저장소 구조, Compose, Flyway, 오류 형식, 로그인, CI | 30-40 |
| 기준 데이터·날씨 | `module-2` | reference, weather, FIXTURE, 계절 판정 | 25-35 |
| 추천 엔진 | `module-3` | recommendation 순수 계산 + 테스트 | 30-40 |
| 아바타 | `module-4` | avatar API, 편집·확인 화면, 렌더러 통합, 사진 분석 | 40-50 |
| 옷장·작업 | `module-5` | media, job, ai 어댑터, wardrobe API·화면 | 40-50 |
| 세션·결과 | `module-6` | session API, 입력·결과 화면 | 35-45 |
| 공유·투표 | `module-7` | share, poll, 사용자 핏, 권한 테스트 | 30-40 |
| 해석·구매 고민 | `module-8` | interpretation, 구매 고민 흐름 | 25-35 |

#### Recommended Session Plan

| Session | Phase | Scope | Turns |
|---|---|---|:-:|
| 1 | Do | `--scope module-0` (검증 결과로 이 문서 갱신) | 20-30 |
| 2 | Do | `--scope module-1` | 30-40 |
| 3 | Do | `--scope module-2,module-3` | 50-60 |
| 4 | Do | `--scope module-4` | 40-50 |
| 5 | Do | `--scope module-5` | 40-50 |
| 6 | Do | `--scope module-6` (시안 필요) | 35-45 |
| 7 | Do | `--scope module-7,module-8` | 50-60 |
| 8 | Check + Report | 전체 | 30-40 |

`module-2`·`module-3`은 화면이 없어 시안을 기다리지 않고 바로 시작할 수 있다. `module-6` 이후 화면 작업은 시안이 필요하다.

---

## 12. 정하지 않은 것과 이 설계에 미치는 영향

| 항목 | 영향 받는 곳 | 이 문서의 가정 |
|---|---|---|
| D-06 로그인 방식 | `app_user` 컬럼, `auth` 모듈 | 세션 쿠키. 방식만 바꾸면 된다 |
| D-09 배포·저장소 | 2.2-3 | 서버 1대 + Docker Compose + S3 호환 |
| D-07, D-15 외부 AI 서비스 | `ai` 어댑터 | 포트만 고정, 서비스는 시험 후 |
| D-01, D-12 점수 규칙 | `recommendation` | recommendation.md 5장 규칙(S3 드레스 코드 제외) |
| D-10, D-19 한도 | 요청 수 제한 값 | 4.3 제안값 |
| Q-01 입력 순서 | 프론트 라우트 순서 | API 영향 없음 |
| Q-10, Q-22, Q-23 사진 처리 | 아바타 흐름, 동의 문구 | 브라우저 분석(2.1-3) |
| Q-11, Q-12 먼 날짜·건너뛰기 | `weather` | 16일 밖은 평년값, 지역 없음은 `NONE` |
| Q-13 지역 목록 | `region` 시드 | Q-13 제안 |
| Q-25~Q-27 템플릿·체형 범위 | `garment` 템플릿 컬럼, 렌더러 | 0-7 제안 표, 범위 밖은 가장 가까운 경계 체형으로 그림 |
| Q-28 / FR-52 실사 Try-On | 어댑터 추가 여부 | Post-MVP |

---

## Version History

| Version | Date | Changes | Author |
|---|---|---|---|
| 0.1 | 2026-12-10 | 첫 초안: PRD v4 기준, 설계안 C(실용 균형) 선택. 기술 스택, 시스템·모듈·배포 다이어그램, 모듈 간 통신, ERD(v3 대비 변경 포함), API 초안. UI는 시안 대기 | CloudAndEngineer |
| 0.2 | 2026-12-10 | Plan v2.0(PRD v4 기준)에 맞춰 Context Anchor와 머리말 갱신 | CloudAndEngineer |
