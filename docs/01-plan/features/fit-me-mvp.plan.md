# fit-me-mvp Planning Document

> **Summary**: 약속 날짜·지역 날씨, TPO, 보유 의류 종류, 퍼스널컬러를 반영한 코디 3개를 2D 아바타에 입혀 보여 주고, 공유 링크로 친구와 핏을 맞추는 Fit Me MVP
>
> **Project**: Fit Me (Team-Zero)
>
> **Version**: 0.1.0 (pre-implementation)
>
> **Author**: CloudAndEngineer
>
> **Date**: 2026-12-05
>
> **Status**: Draft

---

## Executive Summary

| Perspective | Content |
|-------------|---------|
| **Problem** | 약속을 앞둔 20대가 TPO·날씨·자기 컬러와 체형에 맞는 코디를 빨리 정하지 못하고, 단체 약속에서는 같이 가는 사람과 분위기를 맞추는 데 시간이 더 든다. 기존 추천 서비스는 사용자가 갖고 있지 않은 옷을 추천한다. |
| **Solution** | 보유 의류 종류와 날씨로 판정한 계절로 후보를 거른 뒤, 사전 제작한 가상 의상 카탈로그에서 규칙 기반 점수로 상의·하의·신발 조합 3개를 만들고 최고 점수 핏을 2D 레이어 아바타에 입힌다. |
| **Function/UX Effect** | 입력 한 번(프로필·날짜·지역·상황·보유 의류·드레스코드)으로 Best 핏과 대안 2개를 보고, 결과 URL을 공유하면 친구가 로그인 없이 댓글과 추천 핏을 남길 수 있다. 의상 교체는 0.5초 안에 화면에 반영된다. |
| **Core Value** | "내가 가진 종류의 옷으로, 그날 날씨와 자리에 맞게, 친구와 함께" 코디를 정하는 시간을 줄인다. |

---

## Context Anchor

> Auto-generated from Executive Summary. Propagated to Design/Do documents for context continuity.

| Key | Value |
|-----|-------|
| **WHY** | 20대가 약속 TPO·날씨·퍼스널컬러에 맞는 코디를 가진 옷 종류 안에서 빨리 정하지 못하고, 단체 약속에서는 서로 맞추기가 더 어렵다. |
| **WHO** | 약속(데이트·면접·발표·단체 모임)을 앞둔 20대 세션 소유자(로그인) + 공유 링크로 들어오는 친구(비로그인) |
| **RISK** | 날씨 API 날짜 커버리지 공백(과거 유료/최근 공백), 핏 점수 기준 미확정, 얼굴 사진 개인정보 처리, 가상 의상 에셋 제작량 |
| **SUCCESS** | 필터 위반 0건(보유 종류·계절), 조건 충족 시 서로 다른 핏 3개, 의상 교체 렌더링 ≤ 0.5초, 비로그인 방문자의 삭제·타 세션 접근 0건, 생성 성공 후 원본 사진 잔존 0건 |
| **SCOPE** | M1 세션·인증·아바타 프로필 → M2 날짜·지역·날씨·계절 → M3 카탈로그·추천·렌더링 → M4 공유 링크·댓글·사용자 추천 핏 |

---

## 1. Overview

### 1.1 Purpose

PRD(`docs/PRD.html`)에 정의된 Fit Me MVP(FR-01~FR-25 중 MVP 항목, NFR-01~NFR-07)를 구현 가능한 범위·요구사항·완료 기준으로 정리한다. 이 문서는 이후 Design 단계(아키텍처 3안 비교, 기술 스택 확정, ERD 개정)의 입력이다.

### 1.2 Background

- 자체 설문 18명 기준 어려움 응답: 체형에 맞는 옷 9, 색 조합 6, 날씨 6, 친구와 분위기 맞추기 5, 어울리는 색 3. 표본이 작고 질문이 유도형이라 재조사가 필요하다(`docs/survey.md`).
- 차별점은 "보유하지 않은 상품 추천"이 아니라 "보유 의류 **종류** 안에서의 가상 코디"와 "공유 링크 기반 친구 협업"이다.
- 저장소에는 아직 구현 코드가 없다(그린필드). 기존 산출물은 PRD, ERD.drawio, flowchart.drawio, 설문지, 이슈/PR 템플릿뿐이다.

### 1.3 Related Documents

- Requirements: `docs/PRD.html` (**source of truth**)
- Flow: `docs/flowchart.drawio`, `docs/flowchart.jpg`
- Data model (개정 필요): `docs/ERD.drawio`
- Survey: `docs/survey.md`
- Templates: `.github/ISSUE_TEMPLATE/04_system_architecture.md`, `05_tech_stack.md`

---

## 2. Scope

### 2.1 In Scope

**M1. 세션·인증·아바타 프로필**
- [ ] ID/PW 회원가입·로그인 (세션 소유자 확인용)
- [ ] 새 세션 생성, 임시 저장(미입력 필드 NULL), 재개, 세션 삭제(확인 후 연쇄 삭제) — FR-01, FR-24, FR-25
- [ ] 얼굴 사진 이용 동의/비동의 분기, 동의 상태 기록 — FR-02
- [ ] 얼굴 사진 첨부·교체·삭제, 생성 성공 시 원본 삭제 — FR-03
- [ ] 얼굴형 직접 선택(둥근형·긴형·계란형 등) — FR-04
- [ ] 피부톤·퍼스널컬러 선택, 키 입력(140~210cm) — FR-05
- [ ] 상황 객관식 선택, 보유 의류 종류 복수 선택(+안내 문구), 드레스코드 여부·단답 입력 — FR-06~FR-09
- [ ] 2D 레이어 합성 아바타 생성 — FR-10

**M2. 날짜·지역·날씨·계절**
- [ ] 날짜(1981-01-01 ~ KST 오늘+5일, 양 끝 포함)·광역/기초자치단체 입력, 범위 밖 거부 — FR-11
- [ ] 날짜별 날씨 소스 라우팅 + 폴백 + 실패 시 재시도 안내 — FR-12
- [ ] 일평균기온 기반 계절 판정 및 계절 태그 필터 — FR-13

**M3. 카탈로그·추천·렌더링**
- [ ] 가상 의상 카탈로그(종류·카테고리·RGB·계절 태그 복수) 관리·조회 — FR-20
- [ ] 필터(보유 종류·계절) → 조합 생성 → 규칙 기반 점수 → 서로 다른 핏 최대 3개 — FR-14
- [ ] 3개 미만 시 실제 수 안내 + 조건 완화 재요청(필터 자동 위반 금지) — FR-15
- [ ] 최고 점수 핏을 아바타에 적용, 나머지 목록 표시 — FR-16, FR-17
- [ ] 레이어 렌더링(상의·하의·신발 기본 레이어, 점퍼는 선택 시 상의 위) — FR-21

**M4. 공유·협업**
- [ ] 결과 페이지 URL = 공유 링크, 소유자의 공유 중단 — FR-18
- [ ] 비로그인 방문자: 열람 + 댓글·추천 핏 추가 / 소유자: 추가·삭제 — FR-19, FR-22
- [ ] 게시자 정보 비표시 — FR-23(MVP에서는 비표시만 구현)

### 2.2 Out of Scope

- 소셜 로그인(카카오/구글 OAuth) — Post-MVP
- 사용자 추천 핏·댓글의 게시자 정보 표시(FR-23) — Post-MVP
- ERD에만 있는 항목: 골격 체형(body_type), 선호 스타일(preferred_styles), 몸무게, 메이크업 추천(MAKEUP_*), 의상 두께(thickness), tuck 여부 — PRD 기준에 없으므로 제외
- 실제 판매 상품 연동, 사용자의 실제 옷 사진 업로드
- AI 이미지 생성 아바타, 3D 아바타
- 네이티브 모바일 앱(반응형 웹으로 대응)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-00 | ID/PW 회원가입·로그인·로그아웃. 세션 생성·임시 저장·삭제·공유 중단, 댓글/핏 삭제는 로그인 소유자만 가능 (PRD "소유자 권한은 로그인으로 확인" 구체화) | High | Pending |
| FR-01 | 새 세션 생성. 세션별 입력·결과 독립 저장, 아바타 생성 전 필수값이 비어도 세션 유지 | High | Pending |
| FR-02 | 얼굴 사진 이용 목적·처리 안내 + 동의/비동의 선택, 동의 상태 기록. 비동의 시 업로드 요청 자체가 발생하지 않음 | High | Pending |
| FR-03 | 동의 시 사진 첨부·교체·삭제. 생성 실패/이탈 시 세션·사진 유지, 생성 성공 시 원본 삭제. 업로드·생성 오류 시 안내와 재시도 | High | Pending |
| FR-04 | 사진 미사용 경로에서 얼굴형(둥근형·긴형·계란형 등) 선택 → 해당 얼굴형으로 아바타 생성 | High | Pending |
| FR-05 | 피부톤·퍼스널컬러 선택, 키 140~210cm 입력·검증. 값은 세션에 저장되어 아바타·추천에 전달 | High | Pending |
| FR-06 | 상황 객관식 단일 선택(산책·데이트·발표·면접 등), 추천 요청에 포함 | High | Pending |
| FR-07 | 보유 의류 종류 복수 선택. 미선택 종류는 후보에서 제외. 선택 칸 아래 "가상 코디이며 실제 보유 의상과 디자인이 다를 수 있음" 안내 | High | Pending |
| FR-08 | 단체 드레스코드 여부 예/아니요 분기 | High | Pending |
| FR-09 | 예 선택 시 드레스코드 단답 입력, 추천 요청에 전달. 아니요면 요구하지 않음 | High | Pending |
| FR-10 | 얼굴(사진 기반 특징 또는 선택 얼굴형)·피부톤·퍼스널컬러·키로 2D 아바타 생성. 필수값 누락 시 생성하지 않고 누락 항목 안내. 아바타는 세션 삭제 전까지 재로딩 가능 | High | Pending |
| FR-11 | 날짜(YYYY-MM-DD, 1981-01-01 ~ KST 오늘+5일)·광역/기초자치단체 선택. 달력에 범위 표시, 범위 밖은 선택 불가·직접 입력 거부, 미지원 지역은 조회 전 안내 | High | Pending |
| FR-12 | 날씨 조회: **오늘~+5일은 OpenWeather 예보, 과거는 NASA POWER 우선**, 1차 실패 시 다른 소스로 폴백. 둘 다 해당 날짜 데이터가 없으면 날씨 기반 추천을 보류하고 재시도 안내 (임의 날씨로 추천 금지) | High | Pending |
| FR-13 | 일평균기온 = (최고+최저)/2. ≥20℃ 여름, <5℃ 겨울, 5~20℃는 1~6월 봄·7~12월 가을. 판정 계절과 에셋 계절 태그가 하나도 겹치지 않으면 제외 | High | Pending |
| FR-14 | 조건을 만족하는 서로 다른 상의·하의·신발 조합이 3개 이상이면 핏 3개 생성, 각 핏은 점수 보유. 서로 다른 핏 = 에셋 조합이 다름 | High | Pending |
| FR-15 | 유효 조합 3개 미만이면 존재하는 것만 표시 + 실제 수 안내 + 조건 변경 재요청. 계절·보유 의류 필터는 자동 완화하지 않음 | High | Pending |
| FR-16 | 최고 점수 핏을 아바타에 적용. 점수는 규칙 기반 초안(§3.3) 사용 | High | Pending |
| FR-17 | 나머지 핏 목록 표시(3개면 2개, 부족 시 실제 나머지만) | High | Pending |
| FR-18 | 아바타 프로필 생성 후 결과 페이지 URL을 공유 링크로 복사. 비로그인 방문자는 Best 핏·AI 추천 핏·댓글·사용자 추천 핏 열람 가능, 프로필·세션 수정 불가, 다른 세션 접근 불가. 소유자가 공유 중단 시 비로그인 접속 차단(소유자 접근 유지) | High | Pending |
| FR-19 | 링크 방문자·소유자가 카탈로그에서 상의·하의·신발(+선택 점퍼)로 핏을 만들어 게시. 비로그인은 삭제 불가, 소유자는 삭제 가능. 게시자 정보 비표시 | High | Pending |
| FR-20 | 가상 의상 에셋: 종류(티셔츠·니트 등), 카테고리(상의·하의·신발·점퍼), RGB(각 0~255), 계절 태그 1개 이상. 각 속성으로 분류·조회 가능 | High | Pending |
| FR-21 | 상의·하의·신발은 동일 깊이의 기본 착장 레이어, 점퍼는 선택 시에만 상의 위에 걸치고 상의 노출 영역 유지. AI 추천 핏·사용자 추천 핏에 동일 규칙 | High | Pending |
| FR-22 | 결과 페이지 댓글창. 비로그인은 작성만, 소유자는 작성·삭제 | High | Pending |
| FR-23 | 게시자 정보 표시 — MVP에서는 **표시하지 않음** | Low | Deferred |
| FR-24 | 소유자 세션 삭제(실행 전 확인). 삭제 후 세션·사진·아바타·입력값·추천 핏·친구 핏·댓글·공유 URL 모두 접근 불가 | High | Pending |
| FR-25 | 아바타 생성 전 임시 저장 버튼으로 현재 입력 저장 후 이어서 진행. 미입력 필드 NULL, 생성 시 누락값 안내 | High | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Privacy (NFR-01) | 동의 전 사진 전송 0건. 원본 사진은 생성 중·실패·이탈 시 보존, 생성 성공 또는 세션 삭제 시 삭제 | 비동의 경로 네트워크 로그 확인, 생성 성공 후 스토리지 객체 존재 여부 검사 |
| Data lifecycle (NFR-02) | 세션·임시 저장·아바타·추천 데이터는 세션 삭제 시까지 보존, 삭제 시 연쇄 삭제 | 삭제 후 DB·스토리지 잔존 레코드 0건 확인 테스트 |
| Access control (NFR-03) | 공유 URL은 해당 세션에만 접근, 비로그인은 열람·추가만 | 권한 매트릭스(소유자/타 로그인 사용자/비로그인/공유 중단) API 테스트 |
| Security (NFR-04) | 비밀번호 해시 저장(bcrypt/argon2), 공유 토큰은 추측 불가능한 랜덤값(≥128bit), 댓글·드레스코드 입력 XSS 이스케이프, 업로드 MIME/크기 제한 | 코드 리뷰 + OWASP Top 10 체크리스트 |
| Performance (NFR-05) | 준비된 에셋 적용·교체 후 화면 갱신 ≤ 0.5초. 외부 API·아바타 생성 시간은 별도 기록 | 브라우저 Performance 측정(교체 클릭 → 페인트) |
| UX (NFR-06) | 아바타 뷰어 중심 + 추천 핏 목록 + 댓글창 동시 배치. 지원 데스크톱·모바일 폭에서 겹침 없음 | 반응형 뷰포트(375px, 768px, 1280px) 수동/E2E 확인 |
| Reliability (NFR-07) | 날씨 API 실패 시 원인 안내·재시도, 임의 정상 날씨 금지 | API 모킹으로 실패 시나리오 테스트 |

### 3.3 Fit Scoring Draft (FR-14, FR-16)

규칙 기반 가중합 초안. 가중치·세부 규칙은 Design 단계에서 확정한다(미결 사항 OI-02).

| 요소 | 내용 | 초안 가중치 |
|------|------|:----------:|
| 퍼스널컬러 적합도 | 각 에셋 RGB와 퍼스널컬러 팔레트 간 색 거리(예: Lab ΔE) | 0.35 |
| 색 조합 조화 | 상의·하의·신발(·점퍼) 간 조화 규칙(톤온톤/보색/무채색 포인트 등) | 0.25 |
| 상황(TPO) 적합도 | 상황별 허용·선호 의류 종류 매핑 | 0.25 |
| 드레스코드 일치 | 드레스코드 단답에서 색·종류 키워드 매칭(없으면 0점 처리 없이 가중치 재분배) | 0.15 |

- 필터(보유 종류·계절)는 점수가 아니라 **하드 제약**이다.
- 3개 핏은 에셋 조합이 서로 달라야 하며, 다양성을 위해 같은 상의 반복을 줄이는 규칙을 Design에서 검토한다.

### 3.4 Open Items (Design에서 확정)

| ID | 항목 | 비고 |
|----|------|------|
| OI-01 | 퍼스널컬러 선택지(4계절 / 12톤 등)와 피부톤 단계 | PRD FR-05 비고 "선택지 확정 필요" |
| OI-02 | 핏 점수 가중치·조화 규칙 | §3.3 초안 기반 |
| OI-03 | 상황 목록 최종안과 상황→의류 종류 매핑 | 산책·데이트·발표·면접 외 |
| OI-04 | 의류 종류 목록과 카탈로그 최소 에셋 수 | 3개 핏 보장을 위한 종류×계절×색 커버리지 |
| OI-05 | 사진 기반 얼굴 처리 방식(얼굴형·특징 추출 → 프리셋 매핑 등) | 2D 레이어 합성 전제 |
| OI-06 | 지역 마스터 데이터 출처와 지역→위경도 변환 | 행정구역 코드 |
| OI-07 | 기술 스택(프론트·백엔드·DB·스토리지·배포) | Design 아키텍처 3안 비교 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] MVP 기능 요구사항 FR-00~FR-22, FR-24, FR-25 구현 및 PRD 4장 인수 기준 통과
- [ ] 추천 결과에 보유하지 않은 의류 종류·판정 계절 부적합 에셋 포함 0건
- [ ] 조건 충족 시 서로 다른 핏 3개 생성, 부족 시 실제 수 안내 + 재요청 가능
- [ ] 권한 매트릭스 테스트 통과: 비로그인 방문자의 삭제·수정·타 세션 접근 0건, 공유 중단 후 비로그인 접근 차단
- [ ] 아바타 생성 성공 후 원본 사진 잔존 0건, 세션 삭제 후 연결 데이터 잔존 0건
- [ ] 날씨: 오늘~+5일·과거·데이터 없음 3가지 경로 모두 테스트 통과
- [ ] 단위·통합 테스트 작성 및 통과, 코드 리뷰 완료
- [ ] ERD를 PRD 기준으로 개정, 시스템 아키텍처 문서 작성

### 4.2 Quality Criteria

- [ ] 핵심 도메인 로직(계절 판정, 필터, 점수, 권한) 테스트 커버리지 80% 이상
- [ ] 의상 교체 렌더링 ≤ 0.5초(지원 브라우저 기준)
- [ ] Lint 오류 0건, 빌드 성공
- [ ] 반응형(375/768/1280px)에서 아바타·핏 목록·댓글창 겹침 없음

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| 날씨 API 날짜 커버리지 공백: OpenWeather 무료 플랜은 과거 날씨 미제공, NASA POWER는 최근 수일 데이터 공백 | High | High | 날짜별 라우팅(미래·오늘 → OpenWeather 예보, 과거 → NASA POWER), 상호 폴백, 데이터 없으면 추천 보류·재시도 안내. **PRD FR-12 문구를 이 방식으로 개정 제안** |
| 카탈로그 에셋 부족으로 3개 핏을 자주 못 채움 | High | Medium | 종류×계절×색 커버리지 매트릭스로 최소 에셋 수 산정(OI-04), FR-15 부족 안내 UX 우선 구현 |
| 핏 점수 기준 미확정으로 구현·검증 지연 | Medium | High | 규칙 기반 초안(§3.3)으로 먼저 구현하고 가중치는 설정값으로 분리 |
| 얼굴 사진 개인정보 처리 미흡 | High | Medium | 동의 전 업로드 차단, 비공개 스토리지 + 만료 URL, 생성 성공 시 즉시 삭제 잡, 삭제 검증 테스트 |
| 공유 링크 권한 오류(삭제 권한 노출, 타 세션 접근) | High | Medium | 서버 측 권한 검사 일원화, 랜덤 공유 토큰, 권한 매트릭스 자동 테스트 |
| 비로그인 댓글·핏 스팸/악성 입력 | Medium | Medium | 입력 길이 제한, XSS 이스케이프, IP 기반 rate limit |
| 2D 레이어 정합(점퍼 착장 시 상의 노출, 체형·키 반영) | Medium | Medium | 600x1000 공통 캔버스·앵커 규격 먼저 정의, 키는 스케일 단계로 단순화 |
| ERD와 PRD 불일치로 설계 혼선 | Medium | High | PRD를 기준으로 Design 단계에서 ERD 개정(§6) |
| 설문 표본 작음(18명)·유도형 질문 | Low | High | MVP 이후 재조사, 가설 검증 지표 수집 |

---

## 6. Impact Analysis

> 그린필드 프로젝트로 기존 코드 소비자는 없다. 변경 대상은 기존 문서 산출물이다.

### 6.1 Changed Resources

| Resource | Type | Change Description |
|----------|------|--------------------|
| `docs/ERD.drawio` | Schema (doc) | PRD 기준으로 개정: USER, SESSION(임시 저장·동의 상태·공유 토큰/공유 여부), SESSION 입력값(상황·보유 의류 종류·드레스코드·날짜·지역), WEATHER 결과, COMMENT, USER_FIT(사용자 추천 핏) 추가. CLOTHING_ITEM에 종류·RGB·계절 태그(복수) 반영. MAKEUP_*, body_type, preferred_styles, thickness 등 범위 외 컬럼 제거 또는 Post-MVP 표기 |
| `docs/PRD.html` | Requirements (doc) | FR-12 날씨 조회 순서를 날짜별 라우팅으로 보완, FR-00(ID/PW 로그인) 명시 제안 |
| `docs/flowchart.drawio` | Flow (doc) | 로그인 단계, 임시 저장, 날씨 실패·핏 부족 분기 반영 검토 |

### 6.2 Current Consumers

| Resource | Operation | Code Path | Impact |
|----------|-----------|-----------|--------|
| ERD.drawio | READ | 구현 코드 없음(문서 참조만) | None |
| PRD.html | READ | 구현 코드 없음 | None |

### 6.3 Verification

- [ ] ERD 개정본이 PRD FR/NFR의 모든 저장 항목을 포함하는지 대조
- [ ] 권한 모델(소유자/비로그인/공유 중단)이 ERD와 API 설계에 일관되게 반영

---

## 7. Architecture Considerations

### 7.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure (`components/`, `lib/`, `types/`) | Static sites, portfolios, landing pages | ☐ |
| **Dynamic** | Feature-based modules, BaaS integration | Web apps with backend, SaaS MVPs, fullstack apps | ☑ |
| **Enterprise** | Strict layer separation, DI, microservices | High-traffic systems, complex architectures | ☐ |

인증·DB·파일 스토리지·외부 API·공유 권한이 필요한 풀스택 웹앱이므로 Dynamic.

### 7.2 Key Architectural Decisions

기술 스택은 **Design 단계에서 아키텍처 3안 비교 후 확정**한다(OI-07). 아래는 후보와 판단 기준이다.

| Decision | Options | Selected | Rationale / 판단 기준 |
|----------|---------|----------|-----------|
| Frontend | Next.js / React(Vite) | Design에서 결정 | 공유 링크 미리보기(SSR/OG 태그) 필요 여부, 팀 숙련도 |
| Backend | 자체 서버(Spring Boot / FastAPI / Node) / BaaS | Design에서 결정 | ID/PW 인증·권한 매트릭스·날씨 프록시·사진 삭제 잡을 서버에서 통제할 수 있어야 함 |
| Database | PostgreSQL / MySQL | Design에서 결정 | 계절 태그·보유 종류 등 배열/JSON 필드 처리 |
| Object Storage | S3 호환 스토리지 / 로컬 | Design에서 결정 | 원본 사진 비공개 저장·즉시 삭제, 의상 PNG 정적 서빙 |
| Avatar Rendering | **2D 레이어 합성 (확정)** | 2D layered PNG (600x1000 공통 캔버스) | 0.5초 교체 목표 달성이 쉽고 에셋 제작 비용이 낮음. AI 생성·3D는 범위 외 |
| Auth | **ID/PW 세션 또는 JWT (방식 확정은 Design)** | ID/PW | 사용자 결정: MVP는 단순 ID/PW, 소셜 로그인은 Post-MVP |
| Weather | **OpenWeather + NASA POWER 날짜별 라우팅 (확정)** | §5 참조 | 무료 플랜 커버리지 제약 |
| Scoring | **규칙 기반 (확정)**, 가중치는 설정값 | §3.3 | 설명 가능성, 빠른 구현 |
| Testing | Jest/Vitest + Playwright, 백엔드 단위 테스트 | Design에서 결정 | 권한·필터·계절 판정 자동 테스트 필수 |

### 7.3 Clean Architecture Approach

```
Selected Level: Dynamic

Module boundaries (stack-independent):
┌──────────────────────────────────────────────────────┐
│ auth       : 회원가입·로그인·소유자 확인                │
│ session    : 세션 CRUD, 임시 저장, 동의, 사진, 삭제 연쇄  │
│ avatar     : 2D 레이어 합성, 얼굴형/피부톤 프리셋          │
│ weather    : 날짜별 소스 라우팅, 폴백, 계절 판정            │
│ catalog    : 가상 의상 에셋·메타데이터 조회                 │
│ recommend  : 필터 → 조합 → 점수 → 상위 3개                 │
│ share      : 공유 토큰, 공유 중단, 권한 검사                 │
│ social     : 댓글, 사용자 추천 핏                           │
└──────────────────────────────────────────────────────┘
```

---

## 8. Convention Prerequisites

### 8.1 Existing Project Conventions

- [ ] `CLAUDE.md` has coding conventions section — 없음
- [ ] `docs/01-plan/conventions.md` exists — 없음
- [ ] `CONVENTIONS.md` exists — 없음
- [ ] ESLint / Prettier / TypeScript 설정 — 없음(코드 없음)
- [x] 커밋 메시지 규칙: `Type : Message` (예: `Docs : ...`, `Chore : ...`) — git 로그 기준
- [x] 이슈/PR 템플릿 — `.github/` 존재

### 8.2 Conventions to Define/Verify

| Category | Current State | To Define | Priority |
|----------|---------------|-----------|:--------:|
| **Naming** | missing | 코드/DB 네이밍(enum 값: SPRING/SUMMER/AUTUMN/WINTER, TOP/BOTTOM/SHOES/OUTER) | High |
| **Folder structure** | missing | 모노레포 여부, 모듈별 폴더(§7.3) | High |
| **Branch strategy** | partial (`docs/*` 브랜치 사용) | `feat/*`, `fix/*`, `docs/*` → main PR | High |
| **Environment variables** | missing | §8.3 | Medium |
| **Error handling** | missing | API 오류 응답 포맷(code, message, fieldErrors) | Medium |

### 8.3 Environment Variables Needed

| Variable | Purpose | Scope | To Be Created |
|----------|---------|-------|:-------------:|
| `DATABASE_URL` | DB 연결 | Server | ☐ |
| `AUTH_SECRET` | 세션/JWT 서명 키 | Server | ☐ |
| `OPENWEATHER_API_KEY` | 날씨 예보 조회 | Server | ☐ |
| `NASA_POWER_BASE_URL` | 과거 날씨 조회(키 불필요) | Server | ☐ |
| `STORAGE_BUCKET` / 접근 키 | 사진·에셋 스토리지 | Server | ☐ |
| `PUBLIC_APP_URL` | 공유 링크 생성 기준 URL | Client/Server | ☐ |

### 8.4 Pipeline Integration

| Phase | Status | Document Location | Command |
|-------|:------:|-------------------|---------|
| Phase 1 (Schema) | ☐ | `docs/01-plan/schema.md` (ERD 개정과 함께) | `/pipeline-next` |
| Phase 2 (Convention) | ☐ | `docs/01-plan/conventions.md` | `/pipeline-next` |

---

## 9. Next Steps

1. [ ] Design 문서 작성 (`/pdca design fit-me-mvp`) — 아키텍처 3안 비교, 기술 스택 확정(OI-07), 미결 사항 OI-01~06 확정
2. [ ] ERD를 PRD 기준으로 개정, PRD FR-12·FR-00 보완 반영
3. [ ] 팀 리뷰 및 승인
4. [ ] 모듈 순서대로 구현 시작 (M1 → M2 → M3 → M4)

---

## Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 0.1 | 2026-12-05 | Initial draft (PRD 기준, ID/PW 로그인, 2D 레이어 아바타, 날짜별 날씨 라우팅, 규칙 기반 점수 초안) | CloudAndEngineer |
