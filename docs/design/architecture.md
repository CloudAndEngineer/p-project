# FitMe 시스템 구조와 데이터 모델

- **상태:** PRD v2 9장·10장을 옮기고 그 뒤의 결정(avatar.md, recommendation.md, result-sharing.md, llm.md)을 반영한 판. "제안"이라고 적은 항목은 팀 확인 전이다.
- **작성일:** 2026-12-05
- **구성:** `.github/ISSUE_TEMPLATE/04_system_architecture.md`의 순서(전체 구조 → 스택 선정 사유 → ERD → 테이블 명세)를 따르고, API 초안과 처리 흐름을 덧붙였다.
- **용어:** `docs/glossary.md`

> PRD v2 9장 다이어그램보다 이 문서가 최신이다. 날씨는 Open-Meteo 예보 API 하나이고, 실패하면 DB에 넣어 둔 기상청 일별 평년값으로 추천한다(NASA POWER 폴백과 과거 기상 API는 2026-12-06에 뺐다). 최신 구조는 이 문서와 `docs/diagrams/system-component_v2.mermaid`를 기준으로 한다.

## 1. 전체 시스템 아키텍처

```mermaid
flowchart LR
    OWNER[소유자]
    VISITOR[방문자 · 공유 링크]

    subgraph Browser[브라우저]
        FE[React 프론트엔드<br/>입력 흐름 · 결과 · 공유 화면]
        RENDER[2D 레이어 합성<br/>인라인 SVG · 색 칠하기]
        STATIC[정적 에셋<br/>몸 · 얼굴 · 헤어 · 의상 SVG]
    end

    subgraph Server[애플리케이션 서버]
        APP[Spring Boot API]
        REC[추천 엔진<br/>필터 · 규칙 점수 · 이유]
    end

    subgraph Storage[저장소]
        DB[(PostgreSQL)]
    end

    subgraph AI[모델 서버 · Post-MVP · llm.md]
        LLM[드레스 코드 해석<br/>Kanana-2 3B 또는 Qwen 소형]
    end

    subgraph Weather[외부 날씨 API]
        OM[Open-Meteo 예보 API<br/>오늘 ~ +14일 · 기온 · 강수 확률 · 적설]
    end

    OWNER --> FE
    VISITOR -->|공유 링크| FE
    FE --> RENDER
    RENDER --> STATIC
    FE -->|HTTPS · REST · JSON| APP
    APP --> REC
    APP --> DB
    APP -->|일 최고·최저기온| OM
    APP -.->|사전이 놓친 표현만| LLM
```

점선은 Post-MVP 연결이다. 댓글 검사(금칙어)는 댓글과 함께 Post-MVP라 그림에서 뺐다(result-sharing.md 4-2).

### 계층별 역할

| 계층 | 기술 | 역할 | 관련 |
|---|---|---|---|
| 프론트엔드 | React (JavaScript · JSX) | 입력 5단계(아바타 만들기 → 보완하고 싶은 점 → 옷장 만들기(건너뛰기) → 상황·날짜·지역 → 드레스 코드(건너뛰기)), 임시 저장, 결과 화면, 공유 화면, 사용자 추천 핏 편집기, 투표(이유 칩) | FR-01~FR-29, NFR-05 |
| 레이어 합성 | 브라우저 인라인 SVG | 레이어 순서대로 겹치고 CSS 변수로 색을 칠한다. 키·상하체 비율은 구간별 세로 배율. 의상 교체 0.5초(NFR-04)를 서버 왕복 없이 맞춘다 | avatar.md, result-sharing.md, asset-spec |
| 백엔드 API | Spring Boot (Java) | 로그인·소유자 확인, 세션 CRUD·임시 저장, 공유 링크 접근 제어, 날씨 조회·폴백, 계절 판정, 추천 실행, 입력 검증, 삭제 | FR-12~FR-29, NFR-02~NFR-09 |
| 추천 엔진 | 백엔드 안의 모듈 (별도 서버 아님) | 계절·보유 의류·상황으로 거르고, 규칙 점수로 핏 3개를 고르고, 적용된 규칙을 `reasons`로 남긴다. LLM을 쓰지 않는다 | FR-13~FR-16, FR-28, recommendation.md, avatar.md, D-01 |
| 모델 서버 (Post-MVP) | Ollama 또는 vLLM (OpenAI 호환 API) | 사전이 놓친 드레스 코드 표현 → JSON. 댓글을 다시 넣으면 유해성 분류. 백엔드만 호출한다. MVP에는 두지 않는다(제안) | FR-09, FR-22, llm.md, D-15 |
| 데이터베이스 | PostgreSQL | 세션, 아바타 선택값, 카탈로그, 핏, 투표 | architecture.md |
| 정적 에셋 | 프론트엔드 빌드에 포함(제안) | 에셋은 공용이고 사용자별로 만들어지지 않으므로 별도 파일 저장소 없이 정적 파일로 배포한다 | asset-spec 9장, D-09 |
| 외부 날씨 API | Open-Meteo 예보 API | 날짜·지역의 일 최고·최저기온, 강수 확률, 적설 | FR-12, weather.md |

### v1 구조에서 달라진 점 (제안)

- **"파일 저장소"가 필요 없다.** 아바타는 선택값 저장이고 이미지 파일을 만들지 않는다. 의상·몸·얼굴 에셋은 모두 공용이라 프론트엔드 정적 파일로 충분하다.
- **임시 원본 사진 저장소를 두지 않는다.** MVP는 얼굴 사진을 받지 않는다(2026-12-06 확정, avatar.md 1-2). 동의 단계, 사진 API, `photo_consent`·`face_source`·`temp_photo_key` 컬럼도 없다. Post-MVP에 사진 판별을 넣으면 브라우저 안에서만 처리해 서버 저장소 없이 간다.

## 2. 기술 스택 선정 사유

| 영역 | 선정 기술 | 선정 이유 (대안과 비교) | 근거 |
|---|---|---|---|
| Frontend | React (JavaScript · JSX) | 입력 단계가 많은 폼과, 상태에 따라 레이어를 바꿔 그리는 아바타 뷰어를 컴포넌트로 나누기 쉽다. 인라인 SVG를 JSX로 다룰 수 있다. 대안 Vue·Svelte도 가능하나 팀 경험 기준으로 선택(사후 기록 필요) | 팀 결정 |
| Avatar 렌더링 | 2D 레이어 합성 (SVG) | 3D(three.js)는 의상 변형 파이프라인 부담이 커 MVP에서 제외. 캔버스(래스터) 합성보다 SVG가 색 칠하기와 배율 조정이 간단하다 | avatar.md, asset-spec |
| Backend | Spring Boot (Java) | 권한 규칙·트랜잭션 삭제(FR-24)·입력 검증을 계층으로 나누기 좋고 JPA로 PostgreSQL을 다룬다. 대안 Node(Express)·FastAPI는 더 가볍지만 팀 경험 기준으로 선택(사후 기록 필요) | 팀 결정 |
| AI (트랙) | 규칙 기반 추천. MVP는 LLM 없음(제안) | 점수는 같은 입력에 같은 결과가 나와야 테스트·근거 표시가 된다. 드레스 코드는 키워드 사전으로 시작하고(댓글은 Post-MVP), LLM은 Post-MVP에 사전이 놓친 표현 해석에만 붙인다 | llm.md, D-15 |
| Database | PostgreSQL | 관계·CASCADE 삭제·CHECK·배열·jsonb·UUID | architecture.md |
| 날씨 | Open-Meteo 예보 API | 16일 예보, 키 불필요(비상업). CC BY 4.0 출처 표기 | weather.md, NFR-09 |
| 로그인 | 미정 | 자체 계정 vs 소셜 로그인 | D-06 |
| 배포 | 미정 | 서버 사양(특히 GPU 여부)이 모델 서버 선택을 정한다 | D-09, D-15 |

### 2-1. PostgreSQL을 고른 이유와 기각한 안

| 이유 | 내용 |
|---|---|
| 관계가 고정된 데이터 | 세션 1 : N 핏, 핏 N : M 의상. 외래 키와 조인으로 다룬다 |
| 삭제 일관성 | `ON DELETE CASCADE`로 세션 삭제 시 프로필·핏·투표를 한 트랜잭션에서 지운다(FR-24, NFR-02) |
| 값 검증 | `CHECK`로 키 140~210cm, RGB 0~255, 격식도 1~5를 DB에서도 막는다 |
| 배열·JSON | 계절 태그, 보유 의류 종류를 `text[]`, 추천 이유·드레스 코드 해석을 `jsonb`로 저장하고 조건 검색한다 |
| UUID | 추측하기 어려운 공유 토큰을 기본 지원한다(NFR-06) |
| 도구 | Spring Boot(JPA)와 함께 쓰는 자료가 많고 무료다. 개발·테스트도 같은 버전(Docker)을 쓴다 |

| 기각한 안 | 버린 이유 |
|---|---|
| MySQL / MariaDB | 배열 타입이 없어 계절 태그 등을 별도 테이블이나 JSON으로 풀어야 한다. 그 외에는 대체 가능 |
| MongoDB | 세션 삭제 시 여러 컬렉션 일관성과 관계 조회를 직접 관리해야 한다 |
| SQLite / H2 | 여러 사용자가 동시에 쓰는 서버 DB로 부적합. 테스트용으로만 |
| Supabase / Firebase | 백엔드를 Spring Boot로 직접 만들기로 해서 역할이 겹친다 |

## 3. 데이터베이스 ERD

`docs/ERD.drawio`는 v1 이전 설계라 그대로 두고(파일 관리 원칙), 현재 모델은 아래 mermaid로 관리한다. ERD.drawio에서 바꿀 점은 3-3에 정리했다.

```mermaid
erDiagram
    USER ||--o{ SESSION : owns
    SITUATION ||--o{ SESSION : "selected in"
    REGION ||--o{ SESSION : "selected in"
    REGION }o--|{ CLIMATE_NORMAL : "fallback normals"
    SESSION ||--|| AVATAR_PROFILE : has
    SESSION ||--o| WEATHER_RESULT : has
    SESSION ||--o{ OUTFIT : has
    SESSION ||--o{ POLL : has
    OUTFIT ||--|{ OUTFIT_ITEM : contains
    CLOTHING_ITEM ||--o{ OUTFIT_ITEM : "used in"
    POLL ||--o{ VOTE : receives
    OUTFIT ||--o{ POLL : "option A or B"

    USER {
        uuid user_id PK
        text login_identity "D-06"
        timestamptz created_at
    }
    SESSION {
        uuid session_id PK
        uuid owner_user_id FK
        text status "DRAFT AVATAR_READY RECOMMENDED"
        uuid share_token "NULL means not shared"
        text situation_code FK
        boolean has_dress_code
        text dress_code_text
        text_array owned_clothing_types
        date target_date
        text region_code FK
        timestamptz created_at
        timestamptz updated_at
    }
    AVATAR_PROFILE {
        uuid session_id PK
        text gender "F M nullable (제안)"
        text face_shape
        text skin_tone
        text hair_style
        text hair_color
        text personal_color
        smallint height_cm "140-210 nullable"
        text build_level "nullable"
        text_array body_concerns
        text bone_type "nullable"
    }
    WEATHER_RESULT {
        uuid session_id PK
        text source "OPEN_METEO_FORECAST CLIMATE_NORMAL FIXTURE"
        numeric temp_max
        numeric temp_min
        smallint precip_prob_max "0-100 nullable"
        numeric snowfall_sum "cm nullable"
        numeric temp_avg
        text season
        timestamptz fetched_at
    }
    CLOTHING_ITEM {
        bigint item_id PK
        text category "TOP BOTTOM SHOES OUTER"
        text type
        text asset_key
        smallint color_r
        smallint color_g
        smallint color_b
        text_array seasons
        smallint formality "1-5"
        smallint layer_z_index "nullable"
        text length
        text fit
        text neckline
        text rise
        text silhouette
        text author
        text license
    }
    OUTFIT {
        bigint outfit_id PK
        uuid session_id FK
        text origin "AI USER"
        smallint rank_order "AI only"
        numeric score "AI only"
        jsonb reasons "AI only"
        timestamptz created_at
    }
    OUTFIT_ITEM {
        bigint outfit_id PK
        text slot PK "TOP BOTTOM SHOES OUTER"
        bigint item_id FK
    }
    POLL {
        bigint poll_id PK
        uuid session_id FK
        bigint outfit_a_id FK
        bigint outfit_b_id FK
        text status "OPEN CLOSED"
        timestamptz created_at
        timestamptz closed_at
    }
    VOTE {
        bigint poll_id PK
        text voter_token_hash PK
        text choice "A B NEITHER"
        text_array reason_codes "0~2개, 칩 목록 안"
        timestamptz created_at
        timestamptz updated_at
    }
    SITUATION {
        text situation_code PK
        text label
        smallint formality_min
        smallint formality_max
        smallint formality_target
    }
    REGION {
        text region_code PK
        text sido
        text sigungu
        numeric latitude
        numeric longitude
        text normal_station_id FK
    }
    CLIMATE_NORMAL {
        text station_id PK
        smallint month_day PK "MMDD"
        numeric temp_max
        numeric temp_min
    }
```

### 3-1. 주요 테이블 명세

| 테이블 | 설명 | 주요 제약 | 관련 |
|---|---|---|---|
| `USER` | 소유자 계정. 방문자는 저장하지 않는다 | 로그인 방식에 따라 컬럼 확정(D-06) | FR-26 |
| `SESSION` (핵심) | 코디 추천 한 번. 입력값과 상태를 가진다. `status`: `DRAFT`(입력 중·임시 저장) → `AVATAR_READY`(아바타 생성) → `RECOMMENDED`(추천 완료) | 아바타 생성 전 입력 필드 NULL 허용. `share_token` UNIQUE | FR-01, FR-11, FR-18, FR-25 |
| `AVATAR_PROFILE` | 아바타 = 레이어 선택값. 이미지 파일을 만들지 않는다 | `height_cm` CHECK 140~210. 체형 4종 모두 NULL 허용 | FR-04, FR-05, FR-10, FR-27, avatar.md |
| `WEATHER_RESULT` | 추천에 쓴 날씨와 판정 계절. 어느 출처에서 왔는지 남긴다 | 세션당 0..1 | FR-12, FR-13 |
| `CLOTHING_ITEM` | 공용 가상 의상 카탈로그. 색이 다르면 다른 행, 같은 `asset_key` | RGB CHECK 0~255, `seasons` 1개 이상, `formality` CHECK 1~5 | FR-20, recommendation.md, asset-spec 7장 |
| `OUTFIT` (핵심) | 핏. AI 추천 핏과 사용자 추천 핏을 `origin`으로 구분 | `origin = AI`일 때만 `rank_order`·`score`·`reasons` | FR-14~FR-19, FR-28 |
| `OUTFIT_ITEM` | 핏을 이루는 의상. 슬롯별 1개 | PK(outfit_id, slot). TOP·BOTTOM·SHOES 필수(앱에서 검증), 슬롯과 의상 카테고리 일치 | FR-21, NFR-08 |
| `POLL`, `VOTE` (제안) | A/B 투표와 표. `VOTE.reason_codes`는 투표 이유 칩 | 세션당 OPEN 1개(부분 UNIQUE 인덱스). `VOTE` PK(poll_id, voter_token_hash). `reason_codes` 0~2개, 앱 상수 목록 안의 값만 | FR-29, result-sharing.md |
| `COMMENT` (Post-MVP) | 댓글. MVP 테이블에서 뺐다(2026-12-06). 다시 넣으면 session_id, body, created_at, 처음엔 소유자만 열람 | 길이 상한(D-10) | FR-22, result-sharing.md 4-2 |
| `SITUATION` (제안) | 상황 목록과 허용·목표 격식도 | 목록은 D-03 | FR-06, recommendation.md |
| `REGION` (제안) | 광역·기초자치단체와 대표 좌표. 날씨 API는 좌표로 조회하므로 지역 이름을 좌표로 바꾸는 표가 필요하다. `normal_station_id`는 폴백 평년값을 읽을 가까운 기상청 지점 | 시드 데이터. 좌표 출처는 확인 필요 | FR-11, FR-12 |
| `CLIMATE_NORMAL` (제안) | 기상청 일별 평년값(1991~2020). Open-Meteo 실패 때만 읽는다 | 시드 데이터, PK(station_id, month_day). 약 8만 행 | FR-12, weather.md 1-2 |

### 3-2. PRD 10장에서 바꾼 점 (제안)

| 항목 | PRD 10장 | 이 문서 | 이유 |
|---|---|---|---|
| 공유 식별자 | `session_id`를 공유 URL에 사용, `share_enabled` | **`share_token`을 따로 두고**, 공유 중단 시 NULL, 다시 공유하면 새로 발급 | 세션 ID를 URL로 쓰면 공유를 중단했다가 다시 켤 때 예전에 링크를 받은 사람도 다시 들어온다. 또 세션 ID가 노출되면 소유자용 API 경로와 같은 값이 된다. NFR-03·NFR-06을 더 확실히 지킨다 |
| `AVATAR_PROFILE.avatar_asset_key` | 있음 | **삭제** | avatar.md: 아바타는 선택값이고 이미지 파일이 없다 |
| 헤어 | 없음 | `hair_style`, `hair_color` 추가 | avatar.md ②안 |
| 상황 | `SESSION.situation` 문자열 | `SITUATION` 표 + `situation_code` FK | recommendation.md 격식도 범위를 상황마다 둔다 |
| 지역 | `region_sido`, `region_sigungu` 문자열 | `REGION` 표 + `region_code` FK | 좌표 조회. 오타·표기 차이 방지 |
| 의상 속성 | 기본 속성 + 체형 속성 제안 | `formality`, `author`, `license` 추가. `lightness`는 RGB에서 계산하므로 컬럼 삭제. `sleeve`·`material`은 D-01 후 추가 | recommendation.md, asset-spec 7장 |
| `temp_photo_key`, `photo_consent`, `face_source` | 있음 | **삭제** | MVP는 얼굴 사진을 받지 않는다(avatar.md 1-2) |

### 3-3. ERD.drawio에서 바꿀 점

| 현재 ERD | 조치 |
|---|---|
| MAKEUP_ITEM, MAKEUP_RECOMMENDATION | 제거 (범위 제외) |
| AVATAR_PROFILE.body_type | `build_level`, `body_concerns[]`, `bone_type`으로 나눔. 모두 NULL 허용 (FR-27) |
| AVATAR_PROFILE.preferred_styles, weight_kg | 제거 (PRD 입력 항목에 없음, 몸무게는 받지 않음) |
| AVATAR_PROFILE.height_cm "Post-MVP (Nullable)" | MVP 선택 입력, NULL 허용 (FR-27) |
| AVATAR_PROFILE.skin_tone_level "17호~25호" | 피부톤 선택지 확정(D-02) 후 반영 |
| SEASON_CLIMATE_RULE (기상청 기후통계 날짜 구간, TRANSITIONAL) | FR-13 판정 규칙(일평균 기온 + 월)으로 대체. 고정값이라 코드 상수로 둔다 |
| CLOTHING_ITEM.thickness, target_personal_colors, target_body_types, style_tags, is_tuckable | 3-1의 `CLOTHING_ITEM`으로 정리. 퍼스널컬러 매칭은 D-01 결정에 따름. 넣어 입기는 MVP 제외(asset-spec 5장) |
| OUTFIT_RECOMMENDATION.recommendation_reason, tpo_tag | `OUTFIT.reasons`(jsonb)와 `SITUATION`으로 대체 |
| 없음 | USER, SESSION, WEATHER_RESULT, POLL, VOTE, SITUATION, REGION 추가(COMMENT는 Post-MVP). OUTFIT에 `origin` 추가 |

ERD.drawio를 직접 고칠지, 이 문서의 mermaid를 기준으로 삼고 ERD.drawio는 v1 기록으로 남길지는 팀이 정한다.

### 3-4. 삭제 규칙

- `SESSION` 삭제 → `AVATAR_PROFILE`, `WEATHER_RESULT`, `OUTFIT`, `OUTFIT_ITEM`, `POLL`, `VOTE`를 `ON DELETE CASCADE`로 한 트랜잭션에서 삭제. (FR-24, NFR-02).
- `OUTFIT` 삭제(소유자가 사용자 추천 핏 삭제) → 그 핏이 들어간 `POLL`은 `CLOSED`로 바꾸고 표는 남긴다(result-sharing.md). 외래 키는 `ON DELETE SET NULL`이 아니라 앱에서 먼저 마감한 뒤 삭제한다.
- 추천을 다시 요청(FR-15 조건 완화) → `origin = AI` 핏만 지우고 새로 만든다. 사용자 추천 핏은 남긴다. AI 핏이 들어간 진행 중 투표는 마감한다.
- `CLOTHING_ITEM`은 공용이라 세션과 함께 지우지 않는다. 핏에서 쓰는 의상은 삭제하지 않고 비활성 표시한다(제안).

## 4. 주요 처리 흐름

### 4-1. 추천 요청

```mermaid
sequenceDiagram
    participant FE as 프론트엔드
    participant API as Spring Boot
    participant OM as Open-Meteo
    participant LLM as 모델 서버
    participant DB as PostgreSQL

    FE->>API: POST 추천 요청 (세션)
    API->>DB: 세션·아바타·지역 좌표 조회
    API->>OM: 날짜·좌표 일 최고·최저기온 · 강수 확률 · 적설
    alt Open-Meteo 실패
        API->>DB: 지역 지점의 그날 평년 최고·최저 (CLIMATE_NORMAL)
        Note over API,DB: source = CLIMATE_NORMAL, 비·눈 규칙 미적용
        opt 평년값도 없음
            API-->>FE: 원인 · 재시도 안내 (추천 보류)
        end
    end
    API->>API: 일평균 → 계절 판정 (FR-13)
    opt 드레스 코드 있음
        API->>LLM: 자유 입력 → 색·격식도 JSON
        Note over API,LLM: 실패 시 키워드 사전 (recommendation.md)
    end
    API->>DB: 후보 의상 조회 (계절·보유 종류·상황 격식도)
    API->>API: 핏 조합 · 규칙 점수 · reasons
    API->>DB: WEATHER_RESULT, OUTFIT, OUTFIT_ITEM 저장, status = RECOMMENDED
    API-->>FE: 핏 3개(또는 부족 안내), 날씨, 출처
```

- Open-Meteo가 실패하면 기상청 일별 평년값으로 추천하고 평년 기온임을 표시한다. 평년값도 없으면 추천하지 않고 재시도 안내를 보낸다(FR-12, weather.md 1-2).
- 응답 시간: 날씨·LLM 호출은 NFR-04(의상 교체 0.5초) 측정에서 빠진다. 추천 요청 전체의 목표는 정하지 않았다(제안: 5초 이내, 진행 표시).

### 4-2. 의상 교체 (서버 왕복 없음)

결과 화면은 핏 3개와 의상 메타데이터를 한 번에 받는다. 핏을 바꾸거나 사용자 추천 핏 편집기에서 의상을 고르면 브라우저가 레이어만 바꿔 그린다. 그래서 0.5초 목표(NFR-04)는 네트워크와 무관하게 측정할 수 있다(result-sharing.md).

## 5. API 초안 (제안)

경로는 초안이다. 권한은 PRD 3장 표를 따른다.

### 소유자 (로그인 필요)

| 메서드·경로 | 동작 | 관련 |
|---|---|---|
| `POST /api/sessions` | 세션 생성 | FR-01 |
| `GET /api/sessions` | 내 세션 목록 | FR-26 |
| `GET /api/sessions/{sessionId}` | 세션 전체(체형 근거 포함) | FR-16~FR-18 |
| `PATCH /api/sessions/{sessionId}` | 입력값 저장·임시 저장. `DRAFT`일 때만 | FR-25 |
| `DELETE /api/sessions/{sessionId}` | 세션 삭제 | FR-24 |
| `PUT /api/sessions/{sessionId}/avatar` | 아바타 선택값 저장 → `AVATAR_READY` | FR-10, FR-27 |
| `POST /api/sessions/{sessionId}/recommendations` | 추천 실행·재실행 | FR-12~FR-16 |
| `PUT`·`DELETE /api/sessions/{sessionId}/share` | 공유 시작(새 `share_token`)·중단 | FR-18 |
| `DELETE /api/sessions/{sessionId}/outfits/{outfitId}` | 사용자 추천 핏 삭제 | FR-19 |
| `POST /api/sessions/{sessionId}/polls`, `PATCH .../polls/{pollId}` | 투표 열기·마감 | FR-29 |

### 방문자 (로그인 없음, `share_token`으로 접근)

| 메서드·경로 | 동작 | 관련 |
|---|---|---|
| `GET /api/share/{shareToken}` | 공유 화면 데이터. **체형 정보와 체형 근거를 응답에서 뺀다** | FR-18, FR-28 |
| `POST /api/share/{shareToken}/outfits` | 사용자 추천 핏 게시. 카탈로그 의상·슬롯 일치만 허용 | FR-19, NFR-08 |
| `PUT /api/share/{shareToken}/polls/{pollId}/vote` | 투표·변경(선택, 이유 칩). 브라우저 투표자 토큰을 헤더로 보내고 서버는 해시만 저장. 응답에 비율·칩 집계 포함 | FR-29 |
| `GET /api/share/{shareToken}/polls/{pollId}/result` | 결과 조회. 그 토큰의 표가 있을 때만 비율·칩 집계, 없으면 403 | FR-29 |

### 공용

| 메서드·경로 | 동작 |
|---|---|
| `GET /api/catalog/items` | 의상 카탈로그(편집기용) |
| `GET /api/regions` | 지역 목록 |
| `GET /api/situations` | 상황 목록 |

### 공통 규칙

- 공유가 중단된 `shareToken`은 404로 응답한다(존재 여부를 드러내지 않는다).
- 소유자 API는 로그인 사용자와 `owner_user_id`가 다르면 404로 응답한다.
- 방문자 쓰기 API는 요청 횟수를 제한한다(D-10). 방문자가 쓰는 자유 글은 MVP에 없다(댓글 Post-MVP).
- 외부 API 키와 모델 서버 주소는 브라우저에 노출하지 않는다(NFR-07).
- 날씨를 보여 주는 응답에는 출처 필드를 넣어 화면에 표기한다(NFR-09).

## 6. 정하지 않은 것

| 항목 | 영향 | 결정 |
|---|---|---|
| 배포 기술 | 서버·GPU 사양 | D-09 |
| 로그인 방식 | `USER` 컬럼, 인증 방식 | D-06 |
| 점수 규칙 | `CLOTHING_ITEM` 속성 확정, `reasons` 형식 | D-01 |
| LLM·가드레일 모델 | 모델 서버 유무 | D-15 |
| 투표 MVP 포함, FR-19 순서 | `POLL`, `VOTE`, 방문자 API | D-14 |
| `share_token` 분리 | `SESSION` 컬럼, 공유 API 경로 | 이 문서 3-2 제안. 팀 확인 필요 |
| 지역 좌표 출처 | `REGION` 시드 데이터 | 확인 필요 |
