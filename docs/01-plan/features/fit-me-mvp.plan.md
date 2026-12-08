# fit-me-mvp Planning Document

> **Summary**: 퍼스널컬러·피부톤·얼굴형·체형을 반영한 2D 아바타에, 상황·드레스 코드·약속 날 날씨(계절)·가진 옷 종류로 거른 뒤 규칙 점수로 고른 코디 3개를 입혀 보여 주고, 공유 링크로 친구의 투표와 대안 코디를 받는 Fit Me MVP
>
> **Project**: Fit Me (Team-Zero)
>
> **Version**: 0.1.0 (pre-implementation)
>
> **Author**: CloudAndEngineer
>
> **Date**: 2026-12-07
>
> **Status**: Draft
>
> **Requirements baseline**: `docs/PRD_v2.html` + `docs/design/*.md`. 이후 PRD 수정은 `docs/PRD_v3.md`에 작성한다. `docs/PRD.html`(v1 계열)은 이 Plan의 기준이 아니다.

---

## Executive Summary

| Perspective | Content |
|-------------|---------|
| **Problem** | 퍼스널컬러·체형을 알아도 어떤 색과 핏을 어떻게 조합해 입을지 모르고, 데이트·발표·면접처럼 차려입을 자리에서 나에게 맞는 스타일을 찾지 못한다. 상황·드레스 코드·날씨·가진 옷·같이 가는 사람 의견을 혼자 한 번에 따지기 어렵다. |
| **Solution** | 얼굴형·헤어·피부톤·키를 고른 2D SVG 레이어 아바타를 만들고, 계절·보유 의류·상황 격식도로 거른 사전 제작 의상 에셋을 규칙 점수로 조합해 서로 다른 코디 3개를 추천한다. 날씨는 Open-Meteo 예보(실패 시 기상청 일별 평년값)로 받는다. 추천에는 LLM을 쓰지 않는다. |
| **Function/UX Effect** | 5단계 입력(대부분 기본값·건너뛰기 가능) 후 Best 핏이 입혀진 아바타와 대안 2개, 추천 이유, 챙길 것 안내를 본다. 의상 교체는 서버 왕복 없이 0.5초 안에 반영된다. 결과 링크를 받은 친구는 로그인 없이 A/B 투표(이유 칩)와 대안 코디 게시를 할 수 있다. |
| **Core Value** | "내 컬러·체형이면 이렇게 입으면 된다"를 내 아바타로 바로 확인하고, 같은 입력에 같은 결과가 나오는 근거 있는 추천과 친구의 가벼운 의견으로 코디 결정을 끝낸다. |

---

## Context Anchor

> Auto-generated from Executive Summary. Propagated to Design/Do documents for context continuity.

| Key | Value |
|-----|-------|
| **WHY** | 컬러·체형 정보가 코디로 이어지지 않고, 차려입을 자리에서 맞는 스타일을 찾지 못한다 |
| **WHO** | 세션 소유자(로그인, 퍼스널컬러·체형을 어느 정도 알지만 코디로 옮기지 못하는 사람), 공유 링크 방문자(로그인 없이 투표·대안 코디를 남기는 친구) |
| **RISK** | 2D 에셋 제작 일정(아바타·의상 SVG 약 33~35종 모양), 카탈로그 부족으로 3개 핏 미충족, 점수 규칙(D-01) 미확정, 제안 상태 기능(투표·성별·겨울 점퍼 필수 등)의 팀 확정 지연, Open-Meteo 단일 출처 |
| **SUCCESS** | 필터 위반 0건(계절·보유 의류·격식도), 계절 경계값(20.0/5.0/4.9℃) 판정 정확, 같은 입력에 같은 추천, 의상 교체 ≤ 0.5초, 사진 업로드 요청 0건, 방문자 권한 위반 0건, 날씨 출처 표기 |
| **SCOPE** | M0 에셋·시드 데이터 → M1 로그인·세션·아바타·입력 5단계 → M2 날짜·지역·날씨·계절 → M3 규칙 추천·레이어 렌더링·이유 표시 → M4 공유·투표·사용자 추천 핏 |

---

## 1. Overview

### 1.1 Purpose

PRD v2(`docs/PRD_v2.html`)의 MVP 범위(FR-01~FR-31 중 MVP 항목, NFR-02~NFR-09)를 구현 가능한 모듈·요구사항·완료 기준으로 정리한다. 이 문서는 Design 단계(아키텍처 비교, 점수 규칙 확정, API·화면 상세)의 입력이다.

### 1.2 Background

- 팀원이 PRD를 v2로 대폭 개정했고(변경 C-01~C-62, `docs/design/changes-v1-to-v2.md`), 팀은 v2를 요구사항 기준으로 삼기로 했다(2026-12-07).
- 이전 Plan(v0.1~v0.6)은 `PRD.html` 기준(실사 아바타, LLM 추천, FLUX 카탈로그, Fashn Try-On)이었다. v2는 이를 2D SVG 레이어와 규칙 기반 추천으로 바꿨고, FASHN Try-On은 Post-MVP 후보로 남겼다(C-32).
- 설계 근거는 주제별 문서에 있다: `weather.md`, `avatar.md`, `recommendation.md`, `result-sharing.md`, `llm.md`, `architecture.md`, `asset-spec.md`, 용어는 `docs/glossary.md`.

### 1.3 Related Documents

- Requirements: `docs/PRD_v2.html` (다음 개정: `docs/PRD_v3.md`)
- Design rationale: `docs/design/README.md`, `docs/design/*.md`
- Change log v1 → v2: `docs/design/changes-v1-to-v2.md`
- Architecture / ERD / API draft: `docs/design/architecture.md`, `docs/diagrams/system-component_v2.mermaid`
- Flow: `docs/diagrams/flowchart_v2.mermaid`
- Team conventions (branch·commit·PR): `docs/conventions/team-conventions.md`
- Survey: `docs/survey.md`

---

## 2. Scope

### 2.1 In Scope

**M0. 에셋·시드 데이터 준비** (`asset-spec.md`)
- [ ] 아바타 SVG: 몸 1종, 얼굴형(MVP 3종 제안), 헤어 5 × 머리색 5, 피부톤 8, 얼굴 꾸미기(제안: 눈·눈썹·입·안경·볼터치) — D-02
- [ ] 의상 SVG: 상의·하의·신발·점퍼 모양 에셋(옷장 28종 제안 기준 약 33~35개), CSS 변수 색 칠하기, 기준점·레이어 순서 — D-03
- [ ] 카탈로그 시드: 종류·카테고리·RGB·계절 태그·격식도(1~5)·author·license — FR-20
- [ ] 기준 데이터 시드: SITUATION(상황·격식도 범위), REGION(지역 좌표·평년값 지점), CLIMATE_NORMAL(기상청 일별 평년값 1991~2020)
- [ ] 날씨 FIXTURE: 계절별·비·눈·경계값 테스트용 저장 응답

**M1. 계정·세션·아바타·입력**
- [ ] 소유자 로그인, 내 세션 목록 — FR-26 (방식 D-06)
- [ ] 세션 생성·임시 저장·삭제(연쇄 삭제) — FR-01, FR-25, FR-24
- [ ] 입력 5단계: ① 아바타 만들기 → ② 보완하고 싶은 점 → ③ 옷장 만들기(건너뛰기) → ④ 상황·날짜·지역 → ⑤ 드레스 코드(건너뛰기)
- [ ] 얼굴형 직접 선택, 기본값(계란형·단발·검정·21호)과 ① 건너뛰기 — FR-04
- [ ] 피부톤(파운데이션 호수 병기)·퍼스널컬러 4분할 + 잘 모르겠어요 — FR-05
- [ ] 체형 정보 4종 선택 입력(키 140~210cm, 체격, 보완하고 싶은 특징, 골격) — FR-27
- [ ] 성별 선택(선택 입력, 제안) — FR-30
- [ ] 보유 의류 종류(그림 카드 복수 선택, 건너뛰기, 빈 분류 "옷장 밖") — FR-07
- [ ] 상황 하나 선택, 드레스 코드 여부·단답 입력 — FR-06, FR-08, FR-09
- [ ] 아바타 생성(선택값 저장, 키·상하체 비율 세로 배율) — FR-10

**M2. 날짜·지역·날씨·계절**
- [ ] 날짜 오늘 ~ +14일(KST, 양 끝 포함), +8일부터 예보 변동 안내, 광역·기초자치단체 — FR-11
- [ ] 백엔드에서 Open-Meteo 1회 호출(최고·최저기온, 강수 확률, 적설), 실패 시 기상청 일별 평년값(비·눈 규칙 미적용), 둘 다 없으면 추천 보류·재시도 — FR-12
- [ ] 일평균 기온 + 월로 계절 판정, 계절 태그 필터 — FR-13
- [ ] 챙길 것 안내(글, 최대 2개) — FR-31

**M3. 규칙 추천·렌더링·이유**
- [ ] 거르기(계절·보유 의류·격식도·비·눈 신발 F7·겨울 점퍼 F4 등) → 규칙 점수 → 서로 다른 핏 3개 — FR-14 (점수 규칙 D-01)
- [ ] 3개 미만·0개 처리, "옷장 밖 옷으로 채워 보기" — FR-15
- [ ] 최고 점수 핏을 아바타에 착장(동점 규칙), 나머지 목록 — FR-16, FR-17
- [ ] 브라우저 인라인 SVG 레이어 렌더링, 점퍼는 상의 위에 걸침, 의상 교체 0.5초 — FR-21, NFR-04
- [ ] 추천 이유 표시(Best 한 줄 요약, 입력 항목별 반영 여부, 말하는 아바타는 구현 순서 마지막) — FR-28

**M4. 공유·투표·사용자 추천 핏**
- [ ] 결과 페이지 공유 링크(share_token), 공유 중단 — FR-18
- [ ] 방문자·소유자의 사용자 추천 핏 게시(카탈로그 조합만), 소유자 삭제 — FR-19
- [ ] 친구 A/B 투표(이유 칩 0~2개, 투표 뒤 결과 공개, 브라우저당 1표) — FR-29 (제안, D-14)
- [ ] 역할·권한 표(PRD v2 3장) 서버 측 일원화

### 2.2 Out of Scope

- 얼굴 사진 동의·첨부·사진으로 얼굴형 판별(FR-02, FR-03, NFR-01) — Post-MVP
- 사진으로 닮은 얼굴 생성, 사용자 사진에 실사로 입혀 보기(FASHN Try-On 등) — Post-MVP 검토
- 댓글(FR-22, 다시 넣으면 처음엔 소유자만 열람), 게시자 정보 표시(FR-23) — Post-MVP
- 추천·점수에 LLM 사용(MVP 없음), 드레스 코드 LLM 해석·모델 서버 — Post-MVP(D-15)
- 선호 코디 스타일 입력, 나만의 패션 브랜딩, 악세서리·가방 추천, 레인부츠, 외출 날 기상특보 배너, 결과 화면 계절 배경 — Post-MVP
- 몸무게 입력, 체격·부위별 아바타 몸, 3D 아바타 — 제외
- 메이크업 추천, 실제 판매 상품 추천·구매, 보유 의류 사진 등록 — 제외
- 과거 날짜 추천(과거 기상 API·NASA POWER) — 제외

---

## 3. Requirements

### 3.1 Functional Requirements

우선순위: High = MVP 필수, Medium = MVP 선택 입력 또는 제안(팀 확정 필요), Low = 구현 순서 마지막·일정 부족 시 Post-MVP.

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-26 | 소유자 로그인, 내 세션 목록, 소유자 권한(삭제·공유 중단). 방문자는 로그인 없이 링크 이용 | High | Pending (방식 D-06) |
| FR-01 | 새 세션 생성, 입력 흐름 진입, 아바타 생성 전 일부 입력 비어 있어도 유지 | High | Pending |
| FR-04 | 얼굴형 그림 중 하나 선택(사진 입력 없음), 기본값 계란형, 건너뛰기 | High | Pending |
| FR-05 | 피부톤(호수 병기)·퍼스널컬러 4분할 + 잘 모르겠어요. 미선택 시 21호·잘 모르겠어요 | High | Pending |
| FR-27 | 체형 정보 4종 선택 입력. 키는 140~210cm만 저장, 키·상하체 비율은 아바타에, 나머지는 근거로 | Medium | Pending |
| FR-30 | 성별 선택(선택 입력, 기본 선택 안 함). 헤어 기본값·옷장 건너뜀 시 기본 종류에만 사용 | Medium | Proposed (D-16) |
| FR-07 | 보유 의류 종류 복수 선택, 건너뛰기 시 전체 후보, 빈 분류 "옷장 밖"(F1-2), 채워 보기(F1-3) | Medium | Pending |
| FR-06 | 상황 객관식 하나 선택 | High | Pending (목록 D-03) |
| FR-08 | 단체 드레스 코드 여부(예/아니요 분기) | High | Pending |
| FR-09 | 드레스 코드 단답 입력, 추천 반영은 키워드 사전 | High | Pending (D-04) |
| FR-10 | 얼굴형·헤어·피부톤·얼굴 꾸미기·키·상하체 비율로 2D 아바타 생성(선택값 저장) | High | Pending |
| FR-24 | 세션 삭제(확인), 연결 데이터 연쇄 삭제 | High | Pending |
| FR-25 | 아바타 생성 전 임시 저장·재개, 미입력 NULL | High | Pending |
| FR-11 | 날짜 오늘 ~ +14일(KST), +8일부터 예보 변동 안내, 지역 광역·기초 | High | Pending |
| FR-12 | 백엔드 Open-Meteo 조회(최고·최저·강수 확률·적설), 실패 시 기상청 일별 평년값, 출처 저장(OPEN_METEO_FORECAST / CLIMATE_NORMAL / FIXTURE) | High | Pending |
| FR-31 | 챙길 것 안내(목도리·장갑, 우산, 미끄럽지 않은 신발 등), 최대 2개, 순위에 영향 없음 | High | Pending |
| FR-13 | 일평균 = (최고+최저)/2. ≥20℃ 여름, <5℃ 겨울, 그 사이 1~6월 봄·7~12월 가을. 계절 태그 불일치 의상 제외 | High | Pending |
| FR-14 | 상의·하의·신발(+겨울 점퍼) 조합, 서로 다른 핏 3개(두 슬롯 이상 차이, 하나는 상의·하의) | High | Pending (D-01, 일부 제안) |
| FR-15 | 3개 미만이면 실제 수 안내·조건 완화 재요청, 필터 자동 위반 금지 | High | Pending |
| FR-16 | 핏 점수, 최고 점수 핏을 아바타에 착장, 동점 규칙 | High | Pending (D-01) |
| FR-28 | 추천 이유(Best 한 줄, 입력 항목별 반영 여부, 방문자 화면 체형 근거 숨김), 말하는 아바타 | High / Low(말하는 아바타) | Pending |
| FR-29 | 친구 A/B 투표: 소유자 열기·마감, 방문자 A·B·둘 다 아쉬워요 + 이유 칩, 투표 뒤 결과 공개 | Medium | Proposed (D-14) |
| FR-17 | 최고 점수 핏 외 나머지 목록 | High | Pending |
| FR-20 | 가상 의상 카탈로그: 종류, 카테고리(상의·하의·신발·점퍼), RGB, 계절 태그(복수) | High | Pending |
| FR-21 | 상의·하의·신발 기본 레이어, 점퍼는 상의 위, 추천 핏·사용자 핏 동일 규칙 | High | Pending |
| FR-18 | 결과 URL을 공유 링크로, 권한은 3장 표, 소유자 공유 중단 | High | Pending |
| FR-19 | 방문자·소유자가 카탈로그에서 상의·하의·신발(+점퍼)로 핏 게시, 소유자 삭제 | High | Pending (D-14에 따라 순서 조정) |
| FR-02, FR-03 | 얼굴 사진 동의·첨부 | — | Post-MVP |
| FR-22 | 댓글 | — | Post-MVP |
| FR-23 | 게시자 정보 표시 | — | Post-MVP |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Privacy (NFR-01) | MVP 입력 흐름 어디에서도 사진 업로드 요청이 없다. 사진 기능은 Post-MVP | 전체 흐름 네트워크 로그에 업로드 요청 0건 |
| Data lifecycle (NFR-02) | 세션 입력·임시 저장·아바타·추천 데이터는 세션 삭제 시까지 보존, 삭제 시 연쇄 삭제(CASCADE) | 삭제 후 연결 테이블 잔존 0건 테스트 |
| Share access (NFR-03) | 공유 URL은 해당 세션만, 권한은 PRD v2 3장 표, 방문자 삭제 불가 | 권한 매트릭스 자동 테스트(역할 × 동작 전 행) |
| Rendering (NFR-04) | 의상 적용·교체 후 0.5초 이내 화면 반영. 네트워크·날씨 응답은 별도 측정 | 브라우저 Performance 측정(서버 왕복 없음) |
| UX (NFR-05) | 아바타 뷰어 중심 + 추천 핏 목록 + 투표 결과 동시 배치, 지원 화면(D-08)에서 겹침 없음 | 반응형 뷰포트 수동/E2E 확인 |
| URL guessing (NFR-06) | 공유 식별자는 순번이 아닌 추측 불가 값(share_token, UUID) | 식별자 변조 접근 테스트 |
| API key (NFR-07) | 외부 API는 백엔드에서만 호출, 키·모델 서버 주소 브라우저 비노출 | 번들·네트워크 검사 |
| Visitor input (NFR-08) | 투표 선택값·이유 칩·사용자 핏 에셋 조합을 서버에서 검증, 목록 밖 값 거부 | 잘못된 칩·에셋 ID 요청 거부 테스트 |
| Attribution (NFR-09) | 날씨 화면에 Open-Meteo 출처(CC BY 4.0) 표기, 상업 이용 시 요금제 재검토(D-05) | 화면 확인 |
| Determinism (Plan 추가) | 같은 입력·같은 날씨·같은 카탈로그면 같은 추천 3개와 같은 이유 | FIXTURE 기반 회귀 테스트 |

### 3.3 Recommendation Pipeline (FR-12~FR-16, FR-28, `recommendation.md`, `architecture.md` 4-1)

| 단계 | 처리 | 근거 |
|------|------|------|
| 1. 날씨 | Open-Meteo 예보 1회 → 실패 시 CLIMATE_NORMAL → 둘 다 없으면 보류 | FR-12, weather.md |
| 2. 계절 판정 | 일평균 + 월 → 봄·여름·가을·겨울 | FR-13 |
| 3. 거르기 | 계절 태그, 보유 의류(F1, 빈 분류 옷장 밖), 상황 격식도 범위, 겨울 점퍼(F4), 여름 점퍼 없음(F6), 비·눈 신발(F7) 등 | recommendation.md 5장 |
| 4. 점수 | 퍼스널컬러·색 조합, 격식도, 체형 근거, 일교차(봄·가을), 비·눈 신발 가산 등 규칙 점수 | D-01, D-12, D-17 |
| 5. 선택 | 서로 다른 핏 3개(단계적 완화), 동점 처리 | FR-14, FR-16 |
| 6. 이유 | 적용된 규칙을 `OUTFIT.reasons`(jsonb)로 저장, 화면 문구 생성 | FR-28 |

- 추천 엔진은 백엔드 안의 모듈이며 LLM을 쓰지 않는다. 같은 입력에 같은 결과가 나와야 테스트와 이유 표시가 된다(llm.md).
- 결과 화면은 핏 3개와 의상 메타데이터를 한 번에 받고, 의상 교체는 브라우저에서만 처리한다.

### 3.4 Open Decisions (PRD v2 11장)

| ID | 항목 | 상태 |
|----|------|------|
| D-01 | 추천 점수 산정 기준(퍼스널컬러·RGB 매칭, 상황·드레스 코드 반영, 동점) | 미정 — Design 최우선 |
| D-02 | 얼굴형 수, 헤어·머리색, 얼굴 꾸미기, 피부톤 8개 색 값 | 일부 확정 |
| D-03 | 상황 목록(7개 제안), 옷장 종류(28종 제안) | 제안 |
| D-04 | 드레스 코드 반영 방식(키워드 사전) | 미정 |
| D-05 | Open-Meteo 상업 이용 여부 | API·날짜 범위 확정, 상업 이용 미정 |
| D-06 | 소유자 로그인 방식 | 미정 |
| D-07 | 2D 레이어 합성, 사진 MVP 제외 | 확정 |
| D-08 | 지원 브라우저·화면 크기 | 미정 |
| D-09 | 배포 기술·서버 사양, 에셋 정적 배포 | 미정 |
| D-10 | 방문자 입력 남용 방지(투표·핏 게시 요청 횟수 제한 등) | 미정 |
| D-11 | 성공 지표 목표값 | 미정 |
| D-12 | 체형 점수 규칙·의상 속성 값 | 입력 확정, 점수 미정 |
| D-13 | 상황을 격식도로 추천에 반영 | 제안 |
| D-14 | 투표 MVP 포함 여부, FR-19 순서 | 제안(권장: 투표 MVP) |
| D-15 | LLM 사용 범위(MVP 추천에는 미사용) | 제안 |
| D-16 | 성별 입력 여부와 기본 종류 | 제안 |
| D-17 | 겨울 보온 차이, 비·눈 신발 규칙 | 비·눈 채택, 보온 미정 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] MVP FR(3.1의 High) 구현, 제안 항목은 팀 확정 결과대로 구현 또는 Post-MVP 이동
- [ ] 추천 결과에 계절·보유 의류·격식도 필터 위반 0건(옷장 밖 채우기는 사용자가 누른 경우만)
- [ ] 계절 경계값 테스트 통과: 일평균 20.0℃ 여름, 5.0℃ 봄/가을, 4.9℃ 겨울
- [ ] 조건 충족 시 서로 다른 핏 3개, 부족·0개 시 실제 수 안내와 재요청
- [ ] FIXTURE로 같은 입력 → 같은 추천·이유(결정성)
- [ ] Open-Meteo 실패 시 평년값 추천과 안내, 평년값도 없으면 보류·재시도
- [ ] 의상 교체 ≤ 0.5초, 사진 업로드 요청 0건
- [ ] 권한 매트릭스(PRD v2 3장) 전 행 자동 테스트 통과, 공유 중단 후 방문자 접근 차단
- [ ] 목록 밖 이유 칩·카탈로그 밖 에셋 요청 거부, 날씨 출처 표기
- [ ] 세션 삭제 후 연결 데이터 잔존 0건

### 4.2 Quality Criteria

- [ ] 추천 엔진(거르기·점수·선택·계절 판정) 단위 테스트 커버리지 80% 이상
- [ ] 외부 API 없이 FIXTURE로 전체 추천 테스트 실행 가능
- [ ] Lint 오류 0, 빌드 성공
- [ ] 반응형(지원 화면 D-08)에서 아바타·핏 목록·투표 결과 겹침 없음

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| 2D 에셋 제작(아바타·의상 SVG 약 33~35 모양, 헤어·얼굴 꾸미기) 일정 지연 | High | High | 얼굴형 3종·헤어 5종으로 시작(D-02), asset-spec 규격 고정 후 병렬 제작, 상하체 비율 반영은 조건부 |
| 카탈로그 부족으로 3개 핏이 자주 안 나옴(FR-15 빈발) | High | Medium | 계절·카테고리·격식도별 최소 에셋 수 산정, 추천 3개 충족률 측정 |
| 점수 규칙(D-01·D-12) 미확정으로 FR-14·FR-16·FR-28 구현 지연 | High | High | Design 첫 작업으로 확정, recommendation.md 규칙 목록(5-6)을 기준안으로 |
| 제안 상태 기능(투표 FR-29, 성별 FR-30, 겨울 점퍼 F4, 옷장 28종, 얼굴 꾸미기) 확정 지연 | Medium | High | Design 착수 전 팀 확정 회의, 미확정 항목은 Post-MVP로 두고 진행 |
| Open-Meteo 단일 출처 장애·상업 이용 전환 | Medium | Medium | 기상청 평년값 폴백(FR-12), 결과 저장으로 재조회 최소화, D-05 결정 |
| 문제 정의가 사용자 조사로 검증되지 않음 | Medium | High | survey.md 인터뷰 진행, PRD v2 1-4 가설별 결과 반영 |
| 체형 입력을 비워 두는 사용자가 많아 체형 반영 효과가 작음 | Medium | Medium | 그림 선택지, 반영 여부 표시(FR-28), survey로 입력 의향 확인 |
| 방문자 투표·핏 게시 남용 | Medium | Medium | 자유 글 없음(댓글 Post-MVP), NFR-08 검증, 소유자 삭제, D-10 |
| 이전 문서와 혼선(PRD.html, ERD.drawio, flowchart.drawio, 이전 Plan) | Medium | High | 기준 문서 명시(이 Plan 머리말), ERD는 architecture.md mermaid 기준, 다음 PRD는 PRD_v3.md |

---

## 6. Impact Analysis

> 코드가 없는 그린필드 프로젝트다. 영향 대상은 문서다.

### 6.1 Changed Resources

| Resource | Type | Change Description |
|----------|------|--------------------|
| `docs/01-plan/features/fit-me-mvp.plan.md` | Plan (doc) | PRD.html 기준 v0.6 → PRD v2 기준 v1.0으로 전면 재작성 |
| `docs/PRD.html` | PRD (doc) | 기준 문서에서 제외. 대체됨 표시 또는 보관 여부 팀 결정 |
| `docs/ERD.drawio` | Schema (doc) | v1 이전 설계. 현재 모델은 architecture.md 3장 mermaid 기준, 수정 여부 팀 결정 |
| `docs/flowchart.drawio` | Flow (doc) | flowchart_v2.mermaid가 최신. 8-1 보완 사항 반영 필요 |

### 6.2 Current Consumers

| Resource | Operation | Code Path | Impact |
|----------|-----------|-----------|--------|
| PRD.html | READ | 이전 Plan(v0.1~v0.6), 이전 PR 설명 | 이 Plan으로 대체. 참조 문서 갱신 필요 |
| ERD.drawio / flowchart.drawio | READ | PRD v2 8-1, architecture.md 3-3 | 수정 목록이 이미 정리되어 있음 |

### 6.3 Verification

- [ ] Plan의 FR·NFR·D 목록이 PRD v2와 일치
- [ ] Design 문서가 이 Plan과 PRD v2를 기준으로 작성됨

---

## 7. Architecture Considerations

### 7.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure (`components/`, `lib/`, `types/`) | Static sites, portfolios, landing pages | ☐ |
| **Dynamic** | Feature-based modules, backend integration | Web apps with backend, SaaS MVPs, fullstack apps | ☑ |
| **Enterprise** | Strict layer separation, DI, microservices | High-traffic systems, complex architectures | ☐ |

로그인·DB·외부 날씨 API·공유 권한이 필요한 풀스택 웹앱이므로 Dynamic. 단, 백엔드는 BaaS가 아니라 Spring Boot 자체 서버다.

### 7.2 Key Architectural Decisions

| Decision | Options | Selected | Rationale |
|----------|---------|----------|-----------|
| Frontend | React / Vue / Svelte | **React (JavaScript · JSX)** | 입력 단계 폼과 레이어 아바타 뷰어를 컴포넌트로 분리, 인라인 SVG를 JSX로 다룸(팀 결정) |
| Avatar rendering | 2D SVG / 캔버스 / 3D / 실사 Try-On | **2D SVG 레이어, 브라우저 렌더링** | 색 칠하기·배율이 간단, 의상 교체 0.5초를 서버 왕복 없이 달성. Try-On은 Post-MVP 후보 |
| Backend | Spring Boot / Node / FastAPI / BaaS | **Spring Boot (Java)** | 권한 규칙·트랜잭션 삭제·입력 검증 계층화, JPA(팀 결정) |
| Database | PostgreSQL / MySQL / MongoDB | **PostgreSQL** | CASCADE 삭제, CHECK, 배열·jsonb, UUID(architecture.md 2-1) |
| Recommendation | 규칙 기반 / LLM | **규칙 기반(MVP LLM 없음)** | 결정성·테스트·근거 표시(llm.md, D-15) |
| Weather | Open-Meteo / OpenWeather+NASA | **Open-Meteo + 기상청 일별 평년값 폴백** | 16일 예보, 키 불필요(비상업), 연결 API 1개 |
| Assets | 파일 저장소 / 정적 파일 | **프론트엔드 정적 파일(제안)** | 공용 에셋, 사용자별 이미지 없음(D-09) |
| Auth | 자체 계정 / 소셜 | Design에서 결정(D-06) | — |
| Deployment | — | Design에서 결정(D-09) | — |
| Testing | JUnit + 프론트 단위 테스트 + Playwright, 날씨 FIXTURE | Design에서 확정 | 결정성·권한·경계값 자동 테스트 |

### 7.3 Module Boundaries

```
Selected Level: Dynamic (React SPA + Spring Boot API + PostgreSQL)

Frontend (React)
┌──────────────────────────────────────────────────────────┐
│ input-flow : 5단계 입력, 기본값·건너뛰기, 임시 저장         │
│ avatar     : SVG 레이어 합성, 색 칠하기, 세로 배율          │
│ result     : Best 핏·목록, 추천 이유, 챙길 것, 말풍선       │
│ share      : 공유 화면, 사용자 핏 편집기, 투표(이유 칩)     │
└──────────────────────────────────────────────────────────┘
Backend (Spring Boot)
┌──────────────────────────────────────────────────────────┐
│ auth       : 소유자 로그인, 소유자 확인                     │
│ session    : 세션 CRUD, 임시 저장, 연쇄 삭제               │
│ avatar     : 아바타·체형 선택값 저장                        │
│ weather    : Open-Meteo, 평년값 폴백, FIXTURE, 계절 판정    │
│ catalog    : 의상·상황·지역 조회                           │
│ recommend  : 거르기 → 규칙 점수 → 핏 3개 → reasons         │
│ share      : share_token, 공유 중단, 방문자 권한            │
│ poll       : 투표 열기·마감, 표·이유 칩 검증, 결과 공개      │
└──────────────────────────────────────────────────────────┘
```

---

## 8. Convention Prerequisites

### 8.1 Existing Project Conventions

- [ ] `CLAUDE.md` has coding conventions section — 없음
- [ ] `docs/01-plan/conventions.md` exists — 없음
- [x] 팀 협업 컨벤션 — `docs/conventions/team-conventions.md` (브랜치 `작업유형/작성자-기능`, 커밋 `유형: 내용`, PR·리뷰·Squash merge)
- [ ] ESLint / Prettier / Checkstyle 설정 — 코드 없음
- [ ] TypeScript — 미사용(JavaScript · JSX)

### 8.2 Conventions to Define/Verify

| Category | Current State | To Define | Priority |
|----------|---------------|-----------|:--------:|
| **Naming** | 용어집 있음(`glossary.md`) | 코드 식별자와 용어집 대응(세션·핏·사용자 추천 핏·방문자 등) | High |
| **Folder structure** | missing | React feature 폴더, Spring Boot 패키지(7.3 모듈 기준) | High |
| **API** | 초안(architecture.md 5장) | 경로·오류 응답 형식, 권한 404 규칙 | High |
| **Environment variables** | missing | 8.3 목록 | Medium |
| **Error handling** | missing | 날씨 실패·추천 부족·권한 오류 응답 형식 | Medium |
| **Assets** | asset-spec.md | SVG 파일 이름·레이어 ID·색 변수 규칙 | High |

### 8.3 Environment Variables Needed

| Variable | Purpose | Scope | To Be Created |
|----------|---------|-------|:-------------:|
| `VITE_API_BASE_URL` (또는 빌드 도구에 맞는 이름) | API 엔드포인트 | Client | ☐ |
| `SPRING_DATASOURCE_URL` / `USERNAME` / `PASSWORD` | PostgreSQL 연결 | Server | ☐ |
| `AUTH_SECRET` (세션/JWT 서명) | 소유자 로그인, D-06에 따라 확정 | Server | ☐ |
| `OPEN_METEO_BASE_URL` | 날씨 API(비상업은 키 없음, 상업 전환 시 `OPEN_METEO_API_KEY`) | Server | ☐ |
| `WEATHER_SOURCE_MODE` | `LIVE` / `FIXTURE` 전환(테스트·발표) | Server | ☐ |
| `CORS_ALLOWED_ORIGINS` | 프론트 출처 허용 | Server | ☐ |

### 8.4 Pipeline Integration

| Phase | Status | Document Location | Command |
|-------|:------:|-------------------|---------|
| Phase 1 (Schema) | ☐ | `docs/design/architecture.md` 3장, `docs/glossary.md`가 대체 | `/pipeline-next` |
| Phase 2 (Convention) | ☐ | `docs/conventions/team-conventions.md`(협업), 코드 컨벤션은 미작성 | `/pipeline-next` |

---

## 9. Next Steps

1. [ ] 제안 항목 팀 확정: FR-29 투표(D-14), FR-30 성별(D-16), 겨울 점퍼 F4·서로 다른 3개 기준, 옷장 28종(D-03), 얼굴 꾸미기(D-02)
2. [ ] 점수 규칙 확정(D-01, D-12, D-17)과 상황 격식도 반영(D-13)
3. [ ] 로그인 방식(D-06)·배포(D-09)·지원 화면(D-08) 결정
4. [ ] Design 문서 작성 (`/pdca design fit-me-mvp`) — PRD v2 + 이 Plan 기준
5. [ ] 이후 PRD 수정은 `docs/PRD_v3.md`로 작성, `PRD.html` 처리(대체 표시·보관) 결정
6. [ ] 모듈 순서대로 구현: M0(에셋·시드) → M1 → M2 → M3 → M4

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-12-05 | Initial draft (PRD 기준, ID/PW 로그인, 2D 레이어 아바타, 날짜별 날씨 라우팅, 규칙 기반 점수 초안) | CloudAndEngineer |
| 0.2 | 2026-12-05 | PRD 개정 반영: 사전 제작 실사 아바타 선택, 얼굴형 분석, 체형·스타일 입력, LLM 코디 추천, FLUX 사전 생성 의상 카탈로그, Virtual Try-On 착장(3개 모두), 친구의 카탈로그 선택 착장, NFR-08 추가. 2D 레이어·규칙 기반 점수·점퍼 제거 | CloudAndEngineer |
| 0.3 | 2026-12-05 | Try-On 결정 반영(GitHub 이슈): Fashn API 채택, 부위별 레이어 저장 → 색상 입히기 → 레이어 합성. OI-08을 합성 상세로 변경, 경계선·색상 품질 리스크 추가 | CloudAndEngineer |
| 0.4 | 2026-12-05 | Try-On 결정 수정(GitHub 이슈): 방법 II 순차 착장으로 변경. 상의 → 상의+하의 → 상의+하의+신발 레이어 캐시, 처음 캐시가 없는 단계부터 생성, 캐시는 색상 제외·핏 완성 후 색상 입히기. 리스크·OI-08·ERD 메모 갱신 | CloudAndEngineer |
| 0.5 | 2026-12-05 | 색상 입히기 규칙 추가: 의상 경계 기준, 겹침은 상위 레이어 우선(점퍼(있을 때) > 신발 > 하의 > 상의) | CloudAndEngineer |
| 0.6 | 2026-12-05 | 세션·비로그인 방문자별 이용 횟수 제한을 Post-MVP로 변경 | CloudAndEngineer |
| 1.0 | 2026-12-07 | PRD v2 기준으로 전면 재작성: 2D SVG 레이어 아바타, 규칙 기반 추천(MVP LLM 없음), Open-Meteo + 기상청 평년값 폴백, 날짜 오늘~+14일, 얼굴 사진·댓글 Post-MVP, FR-26~FR-31(로그인·체형·이유·투표·성별·챙길 것), NFR-01~09, 미결정 D-01~D-17, React·Spring Boot·PostgreSQL. v0.x의 Fashn Try-On·LLM·FLUX 내용은 폐기 | CloudAndEngineer |
