# fit-me-mvp Planning Document

> **Summary**: 약속 날짜·지역 날씨, TPO, 스타일, 보유 의류 종류, 퍼스널컬러를 바탕으로 LLM이 고른 코디 3개를 실사 아바타에 가상으로 입혀(Virtual Try-On) 보여 주고, 공유 링크로 친구와 핏을 맞추는 Fit Me MVP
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
| **Solution** | 서비스 전에 실사 아바타 이미지 세트와 FLUX로 만든 의상 카탈로그(상의·하의·신발)를 준비한다. 서비스 중에는 보유 의류 종류·계절로 거른 카탈로그 후보에서 LLM이 코디 3개를 고르고, Fashn Try-On API로 상의 → 하의 → 신발 순서로 앞 단계 결과에 이어 입히며 단계별 레이어 캐시를 재사용하고, 핏 완성 후 색상을 입혀 각 코디의 착장 이미지를 만든다. |
| **Function/UX Effect** | 키·체형·피부톤·얼굴형을 입력하면 아바타가 바로 뜨고, 날짜·지역·상황·스타일·드레스코드를 입력하면 Best 핏과 대안 2개를 실사 착장 이미지로 본다. 결과 URL을 공유하면 친구가 로그인 없이 댓글을 남기고 카탈로그에서 옷을 골라 착장 이미지를 만들어 올릴 수 있다. |
| **Core Value** | "내가 가진 종류의 옷으로, 그날 날씨와 자리에 맞게, 친구와 함께" 코디를 정하는 시간을 줄이고, 실제로 입은 모습에 가까운 이미지로 판단을 돕는다. |

---

## Context Anchor

> Auto-generated from Executive Summary. Propagated to Design/Do documents for context continuity.

| Key | Value |
|-----|-------|
| **WHY** | 20대가 약속 TPO·날씨·퍼스널컬러에 맞는 코디를 가진 옷 종류 안에서 빨리 정하지 못하고, 단체 약속에서는 서로 맞추기가 더 어렵다. |
| **WHO** | 약속(데이트·면접·발표·단체 모임)을 앞둔 20대 세션 소유자(로그인) + 공유 링크로 들어오는 친구(비로그인) |
| **RISK** | 순차 착장의 캐시 재사용률 저하에 따른 Try-On 비용·속도, 완성 이미지 색상 입히기 품질, 아바타 이미지 세트 조합 폭증, LLM 응답의 필터 위반·형식 오류, 날씨 API 날짜 커버리지 공백, 얼굴 사진 개인정보 처리 |
| **SUCCESS** | 필터 위반 0건(보유 종류·계절·카탈로그 외 의상), 조건 충족 시 서로 다른 핏 3개 모두 착장 이미지 생성, 아바타 표시 ≤ 0.5초(외부 API 0회), 사진의 LLM·Try-On 전송 0건, 비로그인 방문자의 삭제·타 세션 접근 0건 |
| **SCOPE** | M0 사전 준비(아바타 세트·의상 카탈로그) → M1 세션·인증·아바타 → M2 날짜·지역·날씨·계절 → M3 LLM 추천·가상 착장 → M4 공유 링크·댓글·친구 추천 핏 |

---

## 1. Overview

### 1.1 Purpose

PRD(`docs/PRD.html`)에 정의된 Fit Me MVP(FR-00~FR-25 중 MVP 항목, NFR-01~NFR-08)를 구현 가능한 범위·요구사항·완료 기준으로 정리한다. 이 문서는 이후 Design 단계(아키텍처 3안 비교, 기술 스택·외부 AI API 선정, ERD 개정)의 입력이다.

### 1.2 Background

- 자체 설문 18명 기준 어려움 응답: 체형에 맞는 옷 9, 색 조합 6, 날씨 6, 친구와 분위기 맞추기 5, 어울리는 색 3. 표본이 작고 질문이 유도형이라 재조사가 필요하다(`docs/survey.md`).
- 차별점은 "보유하지 않은 상품 추천"이 아니라 "보유 의류 **종류** 안에서의 가상 코디", "실사 착장 이미지", "공유 링크 기반 친구 협업"이다.
- 아바타·의상 이미지는 서비스 전에 만들어 두고, 서비스 중 외부 AI 호출은 코디 추천(LLM)과 가상 착장(Try-On) 두 단계로 한정해 비용과 대기 시간을 통제한다.
- 저장소에는 아직 구현 코드가 없다(그린필드). 기존 산출물은 PRD, ERD.drawio, flowchart.drawio, 설문지, 이슈/PR 템플릿뿐이다.

### 1.3 Related Documents

- Requirements: `docs/PRD.html` (**source of truth**)
- Flow: `docs/flowchart.drawio`, `docs/flowchart.jpg` (개정 필요)
- Data model (개정 필요): `docs/ERD.drawio`
- Survey: `docs/survey.md`
- Templates: `.github/ISSUE_TEMPLATE/04_system_architecture.md`, `05_tech_stack.md`

---

## 2. Scope

### 2.1 In Scope

**M0. 사전 준비 (서비스 전)**
- [ ] 실사 아바타 이미지 세트 제작: 얼굴형 × 키 구간 × 체형 × 피부톤 조합 — FR-10
- [ ] 의상 카탈로그 생성: LLM이 의상 프롬프트 작성 → 이미지 생성 API(FLUX 등)로 상의·하의·신발 단독 제품 이미지 생성 → 메타데이터(종류·카테고리·RGB·계절·스타일·프롬프트) 등록 — FR-20

**M1. 세션·인증·아바타**
- [ ] ID/PW 회원가입·로그인 (세션 소유자 확인용) — FR-00
- [ ] 새 세션 생성, 임시 저장(미입력 필드 NULL), 재개, 세션 삭제(확인 후 연쇄 삭제) — FR-01, FR-24, FR-25
- [ ] 얼굴 사진 이용 동의/비동의 분기, 동의 상태 기록 — FR-02
- [ ] 얼굴 사진 첨부·교체·삭제, 사진에서 얼굴형 분석, 아바타 선택 성공 시 원본 삭제 — FR-03
- [ ] 얼굴형 직접 선택(둥근형·긴형·계란형 등) — FR-04
- [ ] 피부톤·퍼스널컬러·체형 선택, 키 입력(140~210cm) — FR-05
- [ ] 상황·스타일 선택, 보유 의류 종류 복수 선택(+안내 문구), 드레스코드 여부·단답 입력 — FR-06~FR-09
- [ ] 사전 제작 아바타 이미지 선택·즉시 표시(외부 API 호출 없음) — FR-10

**M2. 날짜·지역·날씨·계절**
- [ ] 날짜(1981-01-01 ~ KST 오늘+5일, 양 끝 포함)·광역/기초자치단체 입력, 범위 밖 거부 — FR-11
- [ ] 날짜별 날씨 소스 라우팅 + 폴백 + 실패 시 재시도 안내 — FR-12
- [ ] 일평균기온 기반 계절 판정 및 계절 태그 필터 — FR-13

**M3. LLM 추천·가상 착장**
- [ ] 필터(보유 종류·계절) → LLM에 후보 전달 → 상의·하의·신발 조합 3개(순위·사유) → 응답 검증·재요청 — FR-14
- [ ] 3개 미만 시 실제 수 안내 + 조건 완화 재요청(필터 자동 위반 금지) — FR-15
- [ ] LLM 1순위를 Best 핏으로 대표 표시, 나머지 목록 표시 — FR-16, FR-17
- [ ] Fashn Try-On 순차 착장(상의 → 하의 → 신발) + 단계별 레이어 캐시 저장, 처음 캐시가 없는 단계부터 생성 — FR-21
- [ ] 완성된 핏에 대표 색상 입히기로 핏마다 착장 이미지 1장(3개 모두). 의상 경계 기준, 겹침은 상위 레이어 우선(점퍼(있을 때) > 신발 > 하의 > 상의) — FR-21

**M4. 공유·협업**
- [ ] 결과 페이지 URL = 공유 링크, 소유자의 공유 중단 — FR-18
- [ ] 친구가 카탈로그 의상 이미지를 클릭해 상의·하의·신발을 고르고 레이어 캐시 방식으로 착장 이미지 생성 후 게시 — FR-19
- [ ] 비로그인 방문자: 열람 + 댓글·추천 핏 추가 / 소유자: 추가·삭제 — FR-19, FR-22
- [ ] 게시자 정보 비표시 — FR-23(MVP에서는 비표시만 구현)

### 2.2 Out of Scope

- 소셜 로그인(카카오/구글 OAuth) — Post-MVP
- 사용자 추천 핏·댓글의 게시자 정보 표시(FR-23) — Post-MVP
- 점퍼·아우터 착장 — Post-MVP
- 세션·비로그인 방문자별 이용 횟수 제한(Try-On 호출, 댓글·핏 추가 요청) — Post-MVP
- 서비스 이용 중 사용자 맞춤 의상 이미지 생성(의상은 사전 생성 카탈로그에서만 선택)
- 사용자 얼굴을 합성한 아바타 생성, 3D 아바타
- 몸무게, 메이크업 추천, 의상 두께 등 PRD에 정의되지 않은 항목(ERD 초안에만 존재)
- 실제 판매 상품 연동, 사용자의 실제 옷 사진 업로드
- 네이티브 모바일 앱(반응형 웹으로 대응)

---

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-00 | ID/PW 회원가입·로그인·로그아웃. 세션 생성·임시 저장·삭제·공유 중단, 댓글/핏 삭제는 로그인 소유자만 가능 | High | Pending |
| FR-01 | 새 세션 생성. 세션별 입력·결과 독립 저장, 아바타 선택 전 필수값이 비어도 세션 유지 | High | Pending |
| FR-02 | 얼굴 사진 이용 목적(얼굴형 분석)·처리 안내 + 동의/비동의 선택, 동의 상태 기록. 비동의 시 업로드 요청 자체가 발생하지 않음 | High | Pending |
| FR-03 | 동의 시 사진 첨부·교체·삭제. 사진에서 얼굴형 분석. 분석 실패/이탈 시 세션·사진 유지, 아바타 선택 성공 시 원본 삭제. 사진은 LLM·Try-On에 전달하지 않음 | High | Pending |
| FR-04 | 사진 미사용 경로에서 얼굴형(둥근형·긴형·계란형 등) 선택 → 해당 얼굴형으로 아바타 결정 | High | Pending |
| FR-05 | 피부톤·퍼스널컬러·체형 선택, 키 140~210cm 입력·검증. 얼굴형·키·체형·피부톤은 아바타 선택에, 퍼스널컬러·체형·키는 추천에 사용 | High | Pending |
| FR-06 | 상황 객관식 단일 선택(산책·데이트·발표·면접 등) + 스타일 선택(캐주얼·미니멀 등), 추천 요청에 포함 | High | Pending |
| FR-07 | 보유 의류 종류 복수 선택. 미선택 종류는 후보에서 제외. 선택 칸 아래 "가상 코디이며 실제 보유 의상과 디자인이 다를 수 있음" 안내 | High | Pending |
| FR-08 | 단체 드레스코드 여부 예/아니요 분기 | High | Pending |
| FR-09 | 예 선택 시 드레스코드 단답 입력, 추천 요청에 전달. 아니요면 요구하지 않음 | High | Pending |
| FR-10 | 얼굴형·키·체형·피부톤 조합에 맞는 사전 제작 실사 아바타 이미지를 골라 즉시 표시. 외부 API 호출 없음. 필수값 누락 시 선택하지 않고 누락 항목 안내 | High | Pending |
| FR-11 | 날짜(YYYY-MM-DD, 1981-01-01 ~ KST 오늘+5일)·광역/기초자치단체 선택. 달력에 범위 표시, 범위 밖은 선택 불가·직접 입력 거부, 미지원 지역은 조회 전 안내 | High | Pending |
| FR-12 | 날씨 조회: **오늘~+5일은 OpenWeather 예보, 과거는 NASA POWER 우선**, 1차 실패 시 다른 소스로 폴백. 둘 다 해당 날짜 데이터가 없으면 날씨 기반 추천을 보류하고 재시도 안내 (임의 날씨로 추천 금지) | High | Pending |
| FR-13 | 일평균기온 = (최고+최저)/2. ≥20℃ 여름, <5℃ 겨울, 5~20℃는 1~6월 봄·7~12월 가을. 판정 계절과 의상 계절 태그가 하나도 겹치지 않으면 제외 | High | Pending |
| FR-14 | 보유 종류·계절 필터를 통과한 카탈로그 후보와 조건(프로필·상황·스타일·날씨·드레스코드)을 LLM에 전달 → 상의·하의·신발 조합 3개를 순위·사유와 함께 받음. 카탈로그 외 의상·필터 위반·중복 조합은 버리고 재요청 | High | Pending |
| FR-15 | 유효 조합 3개 미만이면 존재하는 것만 표시 + 실제 수 안내 + 조건 변경 재요청. 계절·보유 의류 필터는 자동 완화하지 않음 | High | Pending |
| FR-16 | LLM 순위 1위 핏을 Best 핏으로 선정, 착장 이미지를 대표 이미지로 추천 사유와 함께 표시 | High | Pending |
| FR-17 | 나머지 핏을 착장 이미지와 함께 목록 표시(3개면 2개, 부족 시 실제 나머지만) | High | Pending |
| FR-18 | 아바타 선택 후 결과 페이지 URL을 공유 링크로 복사. 비로그인 방문자는 Best 핏·AI 추천 핏·댓글·사용자 추천 핏 열람 가능, 프로필·세션 수정 불가, 다른 세션 접근 불가. 소유자가 공유 중단 시 비로그인 접속 차단(소유자 접근 유지) | High | Pending |
| FR-19 | 링크 방문자·소유자가 카탈로그 의상 이미지를 클릭해 상의·하의·신발을 고르고, 세션 아바타 착장 이미지를 레이어 캐시 방식으로 생성해 게시. 비로그인은 삭제 불가, 소유자는 삭제 가능. 게시자 정보 비표시 | High | Pending |
| FR-20 | 의상 카탈로그: 서비스 전 LLM 프롬프트 + 이미지 생성 API(FLUX 등)로 만든 상의·하의·신발 단독 제품 이미지. 종류·카테고리·RGB(0~255)·계절 태그 1개 이상·스타일 태그·생성 프롬프트. 서비스 중에는 의상 이미지 생성 API를 호출하지 않음 | High | Pending |
| FR-21 | Fashn Try-On으로 상의 → 하의 → 신발 순서로 앞 단계 결과를 다음 입력으로 써서 입히고, 단계별 결과를 레이어 캐시로 저장. 처음으로 일치하는 캐시가 없는 단계부터 생성. 캐시는 색상 없이 기본 의상으로 만들고, 핏 완성 후 대표 색상(RGB)을 입혀 착장 이미지 1장. 색상 영역은 의상 경계 기준, 겹치는 부분은 상위 레이어 우선(점퍼(있을 때) > 신발 > 하의 > 상의). AI 추천 핏 3개 모두 생성, 사용자 추천 핏에도 동일 적용. 실패 시 해당 핏 오류·재시도, 합성 결과는 세션에 저장 | High | Pending |
| FR-22 | 결과 페이지 댓글창. 비로그인은 작성만, 소유자는 작성·삭제 | High | Pending |
| FR-23 | 게시자 정보 표시 — MVP에서는 **표시하지 않음** | Low | Deferred |
| FR-24 | 소유자 세션 삭제(실행 전 확인). 삭제 후 세션·사진·아바타 선택 정보·입력값·추천 핏·착장 이미지·친구 핏·댓글·공유 URL 모두 접근 불가 | High | Pending |
| FR-25 | 아바타 선택 전 임시 저장 버튼으로 현재 입력 저장 후 이어서 진행. 미입력 필드 NULL, 아바타 선택 시 누락값 안내 | High | Pending |

### 3.2 Non-Functional Requirements

| Category | Criteria | Measurement Method |
|----------|----------|-------------------|
| Privacy (NFR-01) | 동의 전 사진 전송 0건. 사진은 얼굴형 분석에만 사용하고 LLM·Try-On 전송 0건. 원본은 분석 중·실패·이탈 시 보존, 아바타 선택 성공 또는 세션 삭제 시 삭제 | 비동의 경로 네트워크 로그 확인, LLM·Try-On 요청 페이로드 검사, 선택 성공 후 스토리지 객체 존재 여부 검사 |
| Data lifecycle (NFR-02) | 세션·임시 저장·아바타 선택 정보·추천 데이터·착장 이미지는 세션 삭제 시까지 보존, 삭제 시 연쇄 삭제 | 삭제 후 DB·스토리지 잔존 레코드 0건 확인 테스트 |
| Access control (NFR-03) | 공유 URL은 해당 세션에만 접근, 비로그인은 열람·추가만 | 권한 매트릭스(소유자/타 로그인 사용자/비로그인/공유 중단) API 테스트 |
| Security (NFR-04) | 비밀번호 해시 저장(bcrypt/argon2), 공유 토큰 ≥128bit 랜덤, 댓글·드레스코드 XSS 이스케이프, 업로드 MIME/크기 제한, 외부 AI API 키 서버 전용 | 코드 리뷰 + OWASP Top 10 체크리스트, 클라이언트 번들 키 노출 검사 |
| Performance (NFR-05) | 아바타 표시 ≤ 0.5초(외부 API 0회). 추천·착장 생성은 진행 상태 표시 + 완성된 핏부터 표시, 목표 시간은 Design에서 확정. 날씨·LLM·Try-On 응답 시간 단계별 기록 | 브라우저 Performance 측정, 서버 단계별 타이밍 로그 |
| UX (NFR-06) | Best 핏 착장 이미지 중심 + 추천 핏 목록 + 댓글창 동시 배치. 지원 데스크톱·모바일 폭에서 겹침 없음 | 반응형 뷰포트(375px, 768px, 1280px) 수동/E2E 확인 |
| Reliability (NFR-07) | 날씨 API 실패 시 원인 안내·재시도, 임의 정상 날씨 금지 | API 모킹으로 실패 시나리오 테스트 |
| AI API cost/reliability (NFR-08) | LLM·Try-On 실패·시간 초과 시 핏별 오류·재시도. 레이어 캐시·착장 이미지 재사용, 호출 수·단계별 캐시 적중률·비용 기록 | API 모킹 실패 테스트, 단계별 캐시 적중 확인, 호출·비용 로그 검사 |

### 3.3 AI Pipeline (FR-10, FR-14, FR-20, FR-21)

| 단계 | 시점 | 입력 | 출력 | 외부 API |
|------|------|------|------|----------|
| 1. 아바타 이미지 세트 제작 | 서비스 전 | 얼굴형 × 키 구간 × 체형 × 피부톤 | 조합별 실사 아바타 이미지 | 제작 방식 OI-09 |
| 2. 의상 카탈로그 생성 | 서비스 전 | LLM이 작성한 의상 프롬프트 | 상의·하의·신발 단독 제품 이미지 + 메타데이터 | LLM, FLUX 등 |
| 3. 아바타 선택 | 서비스 중 | 얼굴형·키·체형·피부톤 | 아바타 이미지 | 없음 |
| 4. 코디 추천 | 서비스 중 | 조건 + 필터 통과 후보 목록 | 조합 3개(순위·사유) | LLM |
| 5. 순차 착장 | 서비스 중(캐시가 없는 단계부터) | 이전 단계 결과(첫 단계는 아바타) + 해당 단계 기본 의상 이미지 | 레이어 캐시: 상의 → 상의+하의 → 상의+하의+신발 | Fashn Try-On(단계당 1회) |
| 6. 색상 입히기 | 서비스 중 | 완성된 핏 이미지 + 의상별 대표 색상(RGB) | 핏마다 최종 착장 이미지 1장 | 없음(서버 이미지 처리) |

- 보유 종류·계절 필터는 LLM 호출 전 **하드 제약**이며, LLM 응답도 다시 검증한다.
- LLM 응답은 정해진 형식(의상 ID, 순위, 추천 사유)으로 받고 형식이 맞지 않으면 재요청한다(상한 OI-02).
- **Try-On 결정(GitHub 이슈)**: Fashn API를 채택하고 방법 II(이전 결과 이미지를 다음 단계의 model_image로 쓰는 순차 착장)를 쓴다. 경계가 자연스럽게 처리되는 대신, 앞 단계가 바뀌면 뒤 단계를 모두 다시 만들어야 해서(Dockerfile 레이어 캐시와 같은 구조) 부위별 크롭·합성(방법 I)보다 호출 수가 많다.
- 레이어 캐시는 상의 → 상의+하의 → 상의+하의+신발 순으로 만들고(점퍼 단계는 Post-MVP), 앞 단계부터 확인해 처음으로 일치하는 캐시가 없는 단계부터 새로 만든다. 캐시 키는 (아바타, 상의) / (아바타, 상의, 하의) / (아바타, 상의, 하의, 신발)이며 모든 세션이 공유한다.
- 캐시에는 색상 정보를 반영하지 않는다(기본 의상 이미지로 착장). 핏이 완성된 뒤 의상 영역별로 대표 색상을 입히므로, 색상만 다른 조합은 같은 캐시를 쓴다.
- 색상 영역은 각 의상의 경계를 기준으로 정하고, 겹치는 부분은 상위 레이어의 색상을 입힌다. 우선순위: 점퍼(있을 때) > 신발 > 하의 > 상의. 예: 하의 밑단이 신발과 겹치면 신발 색, 상의 밑단이 하의와 겹치면 하의 색.
- 핏 하나당 Try-On 0~3회, 추천 핏 3개는 동시에 진행하고 완성된 핏부터 표시한다.
- 한 세션 기준 서비스 중 외부 AI 호출은 LLM 1회(+재요청) + Try-On 0~9회(캐시가 없는 단계 수, +친구 핏)이다. 비용 추정은 Design에서 한다.

### 3.4 Open Items (Design에서 확정)

| ID | 항목 | 비고 |
|----|------|------|
| OI-01 | 퍼스널컬러 선택지(4계절 / 12톤 등), 피부톤 단계, 체형 선택지 | FR-05 |
| OI-02 | 코디 추천 LLM 모델, 프롬프트, 응답 형식, 재요청 횟수 상한 | FR-14 |
| OI-03 | 상황·스타일 목록 최종안과 스타일 단일/복수 선택 여부 | FR-06 |
| OI-04 | 의류 종류 목록과 카탈로그 최소 의상 수 | 3개 핏 보장을 위한 종류×계절×색×스타일 커버리지 |
| OI-05 | 사진 기반 얼굴형 분석 방식(모델/API) | FR-03 |
| OI-06 | 지역 마스터 데이터 출처와 지역→위경도 변환 | 행정구역 코드 |
| OI-07 | 기술 스택(프론트·백엔드·DB·스토리지·배포) | Design 아키텍처 3안 비교 |
| OI-08 | 레이어 캐시·색상 입히기 상세(Try-On API는 Fashn, 순차 착장으로 결정) | 캐시 키·저장소, 완성 이미지의 의상 경계 추출(겹침 우선순위는 FR-21에서 결정), 명암 보존 색상 변환, 단계 누적 화질 저하 확인, 상의·하의 캐시 사전 생성 범위 |
| OI-09 | 아바타 이미지 세트 범위와 제작 방법 | 조합 수 폭증 → 구간 수 조정 |
| OI-10 | 의상 이미지 생성 API(FLUX 등) 선정과 카탈로그 생성 절차 | FR-20 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] MVP 기능 요구사항 FR-00~FR-22, FR-24, FR-25 구현 및 PRD 4장 인수 기준 통과
- [ ] 아바타 이미지 세트와 의상 카탈로그가 서비스 전에 준비되어 있음(OI-04, OI-09 기준 수량)
- [ ] 추천 결과에 보유하지 않은 의류 종류·판정 계절 부적합·카탈로그 외 의상 포함 0건
- [ ] 조건 충족 시 서로 다른 핏 3개 생성 + 3개 모두 착장 이미지 생성, 부족 시 실제 수 안내 + 재요청 가능
- [ ] 권한 매트릭스 테스트 통과: 비로그인 방문자의 삭제·수정·타 세션 접근 0건, 공유 중단 후 비로그인 접근 차단
- [ ] 사진의 LLM·Try-On 전송 0건, 아바타 선택 성공 후 원본 사진 잔존 0건, 세션 삭제 후 연결 데이터 잔존 0건
- [ ] 날씨: 오늘~+5일·과거·데이터 없음 3가지 경로 모두 테스트 통과
- [ ] LLM·Try-On 실패·시간 초과 시나리오 테스트 통과
- [ ] 단위·통합 테스트 작성 및 통과, 코드 리뷰 완료
- [ ] ERD·flowchart를 PRD 기준으로 개정, 시스템 아키텍처 문서 작성

### 4.2 Quality Criteria

- [ ] 핵심 도메인 로직(계절 판정, 필터, LLM 응답 검증, 권한) 테스트 커버리지 80% 이상
- [ ] 아바타 표시 ≤ 0.5초, 외부 API 호출 0회
- [ ] Lint 오류 0건, 빌드 성공
- [ ] 반응형(375/768/1280px)에서 착장 이미지·핏 목록·댓글창 겹침 없음

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| 순차 착장의 캐시 재사용률이 낮아 Try-On 비용·대기 시간 증가(상의가 바뀌면 하의·신발 단계까지 다시 생성) | High | High | 색상 제외 캐시 키로 적중률 확보, 자주 쓰는 (아바타, 상의)·(아바타, 상의, 하의) 캐시 사전 생성, 핏 3개 동시 진행 + 완성 순 표시, 단계별 적중률·비용 로깅(NFR-08) |
| 완성 이미지에 색상 입히기 품질(의상 영역 구분 오류, 명암·주름 손실, 무늬 의상 표현 불가) | Medium | Medium | 단계별 착장 결과 차이 또는 분할 모델로 의상 경계 마스크 확보, 겹침은 상위 레이어 우선 규칙으로 일관 처리, 명암 보존 색상 변환, 카탈로그 단색 위주 구성(OI-08) |
| 단계를 거듭할수록 화질 누적 저하(Chaining Degradation) | Medium | Medium | PoC에서 3단계 결과 화질 확인, 필요 시 단계 순서·해상도 조정 |
| 아바타 이미지 세트 조합 폭증(예: 4×5×3×5 = 300장) | High | High | 키 구간·피부톤 단계 축소, 우선 조합부터 제작(OI-09) |
| LLM이 카탈로그 외 의상·필터 위반 조합을 반환하거나 형식 오류 | Medium | Medium | 후보를 필터 후 전달, 응답 스키마 검증, 위반 조합 폐기 후 재요청(상한 있음) |
| 카탈로그 의상 부족으로 3개 핏을 자주 못 채움 | High | Medium | 종류×계절×색×스타일 커버리지 매트릭스로 최소 수량 산정(OI-04), FR-15 부족 안내 UX 우선 구현 |
| 날씨 API 날짜 커버리지 공백: OpenWeather 무료 플랜은 과거 날씨 미제공, NASA POWER는 최근 수일 공백 | High | High | 날짜별 라우팅, 상호 폴백, 데이터 없으면 추천 보류·재시도 안내 |
| 얼굴 사진 개인정보 처리 미흡 | High | Medium | 동의 전 업로드 차단, 얼굴형 분석 외 사용 금지, 비공개 스토리지, 아바타 선택 성공 시 즉시 삭제, 삭제·전송 금지 검증 테스트 |
| 공유 링크 권한 오류(삭제 권한 노출, 타 세션 접근) | High | Medium | 서버 측 권한 검사 일원화, 랜덤 공유 토큰, 권한 매트릭스 자동 테스트 |
| 비로그인 댓글·핏 스팸/악성 입력, 착장 생성 남용 | Medium | Medium | 입력 길이 제한, XSS 이스케이프. IP·세션 기반 이용 횟수 제한은 Post-MVP |
| ERD·flowchart와 PRD 불일치로 설계 혼선 | Medium | High | PRD를 기준으로 Design 단계에서 ERD·flowchart 개정(§6) |
| 설문 표본 작음(18명)·유도형 질문 | Low | High | MVP 이후 재조사, 가설 검증 지표 수집 |

---

## 6. Impact Analysis

> 그린필드 프로젝트로 기존 코드 소비자는 없다. 변경 대상은 기존 문서 산출물이다.

### 6.1 Changed Resources

| Resource | Type | Change Description |
|----------|------|--------------------|
| `docs/ERD.drawio` | Schema (doc) | PRD 기준으로 개정: USER, SESSION(임시 저장·동의 상태·공유 토큰/공유 여부), SESSION 입력값(상황·스타일·보유 의류 종류·드레스코드·날짜·지역), AVATAR_IMAGE(얼굴형·키 구간·체형·피부톤), WEATHER 결과, CLOTHING_ITEM(기본 의상 이미지·종류·카테고리·RGB·계절·스타일·프롬프트), TRYON_LAYER_CACHE(아바타·상의·하의·신발 단계 키, 색상 제외), RECOMMENDATION(순위·사유), TRYON_IMAGE(색상 입힌 최종 결과), COMMENT, USER_FIT 추가. MAKEUP_*, thickness, layer_z_index 등 범위 외 컬럼 제거 또는 Post-MVP 표기 |
| `docs/flowchart.drawio` | Flow (doc) | 로그인, 얼굴형 분석, 아바타 선택, LLM 추천·Try-On, 친구의 카탈로그 선택·착장 생성, 날씨 실패·핏 부족 분기 반영 |

### 6.2 Current Consumers

| Resource | Operation | Code Path | Impact |
|----------|-----------|-----------|--------|
| ERD.drawio | READ | 구현 코드 없음(문서 참조만) | None |
| flowchart.drawio / PRD.html | READ | 구현 코드 없음 | None |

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

인증·DB·파일 스토리지·외부 API(날씨·LLM·Try-On)·공유 권한이 필요한 풀스택 웹앱이므로 Dynamic.

### 7.2 Key Architectural Decisions

기술 스택은 **Design 단계에서 아키텍처 3안 비교 후 확정**한다(OI-07). 아래는 후보와 판단 기준이다.

| Decision | Options | Selected | Rationale / 판단 기준 |
|----------|---------|----------|-----------|
| Frontend | Next.js / React(Vite) | Design에서 결정 | 공유 링크 미리보기(SSR/OG 태그) 필요 여부, 팀 숙련도 |
| Backend | 자체 서버(Spring Boot / FastAPI / Node) / BaaS | Design에서 결정 | ID/PW 인증·권한 매트릭스·외부 API 프록시·키 보관·비동기 착장 생성·사진 삭제를 서버에서 통제할 수 있어야 함 |
| Async processing | 동기 대기 / 작업 큐 + 폴링·SSE | Design에서 결정 | 캐시가 없는 단계는 Try-On을 최대 3회 순차 호출해야 해서 진행 표시 필요 |
| Database | PostgreSQL / MySQL | Design에서 결정 | 계절·스타일 태그·보유 종류 등 배열/JSON 필드 처리 |
| Object Storage | S3 호환 스토리지 / 로컬 | Design에서 결정 | 원본 사진 비공개 저장·즉시 삭제, 아바타·의상·착장 이미지 서빙 |
| Avatar | **사전 제작 실사 이미지 세트 (확정)** | 조합 선택, 외부 API 없음 | 즉시 표시·비용 0. 사진은 얼굴형 분석에만 사용 |
| Clothing images | **서비스 전 LLM 프롬프트 + 이미지 생성 API (확정)**, API는 OI-10 | FLUX 등 | 서비스 중 생성 비용 제거 |
| Recommendation | **LLM (확정)**, 모델은 OI-02 | 필터된 후보에서 선택 | 상황·스타일·드레스코드 자유 텍스트 해석, 추천 사유 생성 |
| Try-On | **Fashn Try-On API + 순차 착장·단계별 레이어 캐시 (확정)** | 상의 → 상의+하의 → 상의+하의+신발 캐시, 핏 완성 후 색상 입히기 | 단일 엔드포인트, 이전 결과를 model_image로 재입력 가능, 경계 자연스러움. 대안 YouCam(다중 엔드포인트·순차 합성 열화), Google Cloud(환경 제약) 제외 |
| Image processing | 서버 이미지 처리 라이브러리(Pillow / sharp / OpenCV 등) | Design에서 결정 | 의상 영역 마스크·명암 보존 색상 변환 |
| Auth | **ID/PW (확정)**, 세션/JWT 방식은 Design | ID/PW | MVP는 단순 ID/PW, 소셜 로그인은 Post-MVP |
| Weather | **OpenWeather + NASA POWER 날짜별 라우팅 (확정)** | §5 참조 | 무료 플랜 커버리지 제약 |
| Testing | Jest/Vitest + Playwright, 백엔드 단위 테스트, 외부 API 모킹 | Design에서 결정 | 권한·필터·LLM 응답 검증·실패 시나리오 자동 테스트 필수 |

### 7.3 Clean Architecture Approach

```
Selected Level: Dynamic

Module boundaries (stack-independent):
┌──────────────────────────────────────────────────────────┐
│ auth       : 회원가입·로그인·소유자 확인                    │
│ session    : 세션 CRUD, 임시 저장, 동의, 사진, 삭제 연쇄      │
│ avatar     : 얼굴형 분석, 아바타 이미지 세트 조회·선택         │
│ weather    : 날짜별 소스 라우팅, 폴백, 계절 판정               │
│ catalog    : 의상 이미지·메타데이터 조회, 필터 (사전 생성 도구 포함) │
│ recommend  : 후보 필터 → LLM 호출 → 응답 검증·재요청          │
│ tryon      : 순차 착장, 단계별 레이어 캐시 조회·저장, 색상 입히기 │
│ share      : 공유 토큰, 공유 중단, 권한 검사                   │
│ social     : 댓글, 친구 추천 핏                               │
└──────────────────────────────────────────────────────────┘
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
| **Naming** | missing | 코드/DB 네이밍(enum 값: SPRING/SUMMER/AUTUMN/WINTER, TOP/BOTTOM/SHOES) | High |
| **Folder structure** | missing | 모노레포 여부, 모듈별 폴더(§7.3), 카탈로그 사전 생성 스크립트 위치 | High |
| **Branch strategy** | partial (`docs/*` 브랜치 사용) | `feat/*`, `fix/*`, `docs/*` → main PR | High |
| **Environment variables** | missing | §8.3 | Medium |
| **Error handling** | missing | API 오류 응답 포맷(code, message, fieldErrors), 외부 API 오류 코드 매핑 | Medium |

### 8.3 Environment Variables Needed

| Variable | Purpose | Scope | To Be Created |
|----------|---------|-------|:-------------:|
| `DATABASE_URL` | DB 연결 | Server | ☐ |
| `AUTH_SECRET` | 세션/JWT 서명 키 | Server | ☐ |
| `OPENWEATHER_API_KEY` | 날씨 예보 조회 | Server | ☐ |
| `NASA_POWER_BASE_URL` | 과거 날씨 조회(키 불필요) | Server | ☐ |
| `LLM_API_KEY` | 코디 추천·의상 프롬프트 작성 | Server | ☐ |
| `IMAGE_GEN_API_KEY` | 의상 이미지 사전 생성(FLUX 등) | Server(도구) | ☐ |
| `TRYON_API_KEY` | Fashn Try-On API(순차 착장) | Server | ☐ |
| `STORAGE_BUCKET` / 접근 키 | 사진·아바타·의상·착장 이미지 스토리지 | Server | ☐ |
| `PUBLIC_APP_URL` | 공유 링크 생성 기준 URL | Client/Server | ☐ |

### 8.4 Pipeline Integration

| Phase | Status | Document Location | Command |
|-------|:------:|-------------------|---------|
| Phase 1 (Schema) | ☐ | `docs/01-plan/schema.md` (ERD 개정과 함께) | `/pipeline-next` |
| Phase 2 (Convention) | ☐ | `docs/01-plan/conventions.md` | `/pipeline-next` |

---

## 9. Next Steps

1. [ ] 순차 착장 PoC(OI-08) — Fashn으로 상의 → 하의 → 신발 순차 착장, 단계별 화질 저하와 완성 이미지 색상 입히기 품질 확인. 이미지 생성·LLM API 비교(OI-10, OI-02)
2. [ ] Design 문서 작성 (`/pdca design fit-me-mvp`) — 아키텍처 3안 비교, 기술 스택 확정(OI-07), 미결 사항 확정
3. [ ] ERD·flowchart를 PRD 기준으로 개정
4. [ ] 팀 리뷰 및 승인
5. [ ] 모듈 순서대로 구현 시작 (M0 → M1 → M2 → M3 → M4)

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
