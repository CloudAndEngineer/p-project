# fit-me-mvp Planning Document

> **아바타:** MVP 아바타는 실사 내 모델(FASHN)이다. 옷은 FASHN 입혀 보기로만 입히고, 빠르게 넣은 옷은 견본 옷 사진(색 바꾸기)을 입힌다. 사용자가 [입혀 보기]를 누를 때만 입힌다(PRD 5-1 · 5-2). 이 문서에는 지금 결정만 쓰고, 바뀐 과정은 Git 기록에서 본다.
>
> **Summary**: 20대 초중반 대학생이 사진 없이도(사진은 선택) 실사 "내 모델"(FASHN)을 만들고, 빠르게 넣기 · 사진으로 넣기로 채운 **내 옷장의 옷만으로** 상황 · 날씨 · 색 조합 · 몸 보완 규칙 점수로 고른 코디 3개 + BEST를 내 모델에 입혀 본다(빠르게 넣은 옷은 견본 옷 사진으로). 애매하면 로그인 없는 친구 투표로 넘긴다. MVP는 LLM을 쓰지 않는다.
>
> **Project**: FitMe (Team-Zero)
>
> **Version**: 3.0 (구현 진행 중: 프론트 가짜 API, 백엔드 초안)
>
> **Author**: CloudAndEngineer
>
> **Date**: 2026-12-18
>
> **Status**: Draft
>
> **Requirements baseline**: `docs/PRD_v5.html`. PRD v5가 프로젝트의 **단일 기준**이다(PRD 머리말 "우선순위"). 이 Plan이 PRD와 다르면 이 Plan을 고친다. 바꿀 결정은 PRD를 먼저 고친다. v4 FR 번호와의 대응은 [changes-v4-to-v5.md](../../archive/changes-v4-to-v5.md)에만 둔다.
>
> **Design**: [fit-me-mvp.design.md](../../02-design/features/fit-me-mvp.design.md)

---

## Executive Summary

| Perspective | Content |
|-------------|---------|
| **Problem** | 대학생 66명 설문에서 옷 고르기의 가장 큰 어려움은 시간이 아니라 **색 조합(45.5%) · 체형(43.9%)** 이다. 얼굴(15.2%) · 전신(13.6%) 사진은 잘 내지 않는다. 옷장 앱은 가진 옷 · 날씨는 보지만 색 조합 · 체형 규칙과 친구에게 묻는 흐름이 없고, 가상 피팅은 사진이 필요하고 파는 옷만 입힌다. 지금 추천은 실제 내 옷과 동떨어져 효용이 낮다(교수님 피드백). |
| **Solution** | 사진은 선택이다. 사진을 내면 기기 안(MediaPipe)에서 품질을 확인한 뒤 동의한 사진으로 닮은 아바타를 만들고, 없으면 값을 골라 만든다. 옷은 빠르게 넣기(목록 체크 · 한 벌씩)나 사진으로 넣고, 추천은 **내 옷만** 써서 규칙 87점(날씨 25 · 상황 25 · 색 17 · 몸 보완 20)으로 고른다. LLM은 쓰지 않는다. 외부 이미지 AI(FASHN)는 실사 내 모델 · 입혀 보기(PRD 5-1) 한 곳에만 쓴다. |
| **Function/UX Effect** | 상황 칩 · 날짜 · 지역 · ② "어떻게 보이고 싶나요" 칩은 모두 건너뛸 수 있다. C3에서 서로 2자리 이상 다른 코디 3개와 BEST를 보고, 탭 전환은 0.5초 안이다. 옷을 "이번엔 빼고" 다시 고르고(최대 2벌), 저장하거나 친구 투표 링크를 연다. 사진 있는 옷은 내 모델에 입힌 사진으로 본다(15~45초). |
| **Core Value** | "내 옷장을 아는 아바타 코디 추천". 사진 없이 만든 아바타 + 내 옷 + 색 조합 · 몸 보완 점수 + 친구 투표를 한곳에서 하고, 같은 입력에 같은 결과가 나와 테스트할 수 있다. 운영자는 이벤트 로그 · 관리자 화면으로 이탈을 보고 다음 판을 고친다. |

---

## Context Anchor

> Auto-generated from Executive Summary. Propagated to Design/Do documents for context continuity.

| Key | Value |
|-----|-------|
| **WHY** | 대학생은 색 조합 · 체형에서 막히고, 사진은 잘 내지 않으며, 지금 추천은 실제 내 옷과 동떨어져 있다(PRD 3장) |
| **WHO** | 주 사용자 20대 초중반 대학생(취업준비생 포함). 페르소나 서연(23세, 4학년, 첫 면접 준비). 역할은 소유자(로그인) · 방문자(공유 링크, 로그인 없음) · 운영자(관리자 화면)(PRD 4장) |
| **RISK** | 실사 입혀 보기의 사진 해외 전송 · 동의 · 초상권(본인 사진만), FASHN 크레딧 비용 · 키 관리, 15~45초 대기, FASHN 미리보기 모델 변경, 빠르게 넣은 옷은 사진이 없어 입혀 볼 수 없음, 옷장 최소 조건 미달로 추천 0개, 견본 옷 사진 제작 일정, 브라우저 분석 정확도 |
| **SUCCESS** | F-01~F-20 인수 조건(Given · When · Then) 통과, 추천 FIXTURE 100%, 코디 탭 전환 0.5초 이내, 동의 없는 사진 요청 0건, 방문자 권한 위반 0건, 제품 KPI 5개를 관리자 화면에서 첫 측정(PRD 11장) |
| **SCOPE** | M0 기술 검증 · 기준 데이터 → M1 계정 · 아바타 · 이벤트 로그 → M2 옷장 → M3 코디 준비 · 추천 · 결과 → M4 공유 · 투표 → M4-b 실사 내 모델 · 입혀 보기 → M5 구매 고민 · 관리자 · 마무리(PRD 10-2). 3D · LLM · 트렌드 · 캘린더 · 카카오는 부록 B |

---

## 1. Overview

### 1.1 Purpose

PRD v5(`docs/PRD_v5.html`)의 MVP 범위를 단계(M0~M5, M4-b) · 요구사항(F-01~F-20, N-01~N-14) · 완료 기준으로 정리한다. 요구사항의 내용과 인수 조건은 PRD 8-3 · 8-4가 기준이고, 이 문서는 단계에 나눠 담고 상태를 적는다. 구조 · ERD · API는 Design 문서(`docs/02-design/features/fit-me-mvp.design.md`)에 있다.

### 1.2 Background

- **MVP의 큰 틀**(판이 바뀐 기록은 `docs/PRD_history.md`):
  - 반응형 웹 하나(모바일 390px 우선)
  - 사진 품질 확인은 브라우저 MediaPipe, 동의한 사진만 아바타를 만들 때 FASHN에 보냄
  - 추천 재료는 **내 옷만**
  - 옷장은 빠르게 넣기(Q1 목록 · Q2 한 벌씩) 또는 사진으로 넣기, 스크린샷은 갖고 싶은 옷
  - 상황 칩 6개 확정, 기타 · 자유 입력 없음. 보완 특징은 ② 칩(8부위 · 11방향)
  - 날씨는 예보 D+0~14 + 평년값(Open-Meteo 과거 자료 10년 일평균), 비 = 확률 60% 그리고 1mm
  - 이벤트 로그 + 관리자 화면 한 장(F-13 · F-14)
  - LLM은 쓰지 않고, 외부 이미지 AI는 실사 내 모델 · 입혀 보기(PRD 5-1, F-18 · F-19 · M4-b) 한 곳에만 쓴다
- **구현 상태:**
  - 프론트엔드: 전체 화면 흐름을 가짜 API(`VITE_API_MOCK`)로 구현(PR #23 이후)
  - 백엔드: 이 브랜치에 Spring Boot 4 · JdbcClient · Flyway · PostgreSQL 초안. 로그인은 이메일만(`V2__email_login_only.sql`). fitting 모듈(PR #42, `V3__fitting.sql`)

### 1.3 Related Documents

- Requirements: `docs/PRD_v5.html` (단일 기준). 이전 판 `docs/archive/PRD_v4.html`
- 변경 기록: `docs/archive/changes-v4-to-v5.md` (FR → F 대응)
- Design: `docs/02-design/features/fit-me-mvp.design.md` (Architecture · Data Model · API · UI/UX · Error Handling · Security · Test Plan · Implementation Guide). v5로 갱신 중
- Design rationale: `docs/design/*.md` (avatar, wardrobe, recommendation, weather, result-sharing, llm, architecture, asset-spec)
- Research · 설계 기준: `docs/research/virtual-fitting.md`(5-1 실측) · `competitors.md` · `docs/design/kpi-benchmark.md` · `feature-vote-survey.md`
- ERD: `docs/ERD.drawio`
- Glossary: `docs/glossary.md`
- Team conventions: `docs/conventions/team-conventions.md`
- Survey: `docs/survey.md` (66명, 2026-11-30~12-07)
- UI: 팀 UI 설계 문서(아티팩트 "FitMe UI", 2026-12-10~12). 화면 ID는 이 문서 기준

---

## 2. Scope

### 2.1 In Scope

단계와 끝났다는 기준은 PRD 10-2와 같다. 단계별 날짜(주차)는 **확인 필요**(PRD 10-2).

**M0. 기술 검증 · 기준 데이터**
- [ ] 견본 옷 사진 시범(색 바꾸기 → 입혀 보기)
- [ ] 휴대폰 브라우저 MediaPipe 속도 측정
- [ ] 추천 규칙 FIXTURE(날씨 경계값 포함)
- [ ] 기준 데이터: 상황 칩 6개, 지역(광역 → 시·군), 빠르게 넣기 25개 품목 · 기본색
- 끝 기준: 1개당 제작 시간 · fps 측정값

**M1. 계정 · 아바타 · 이벤트 로그**
- [ ] 로그인(이메일), 소유자만 아바타 · 옷장 · 세션 만들기 — F-01
- [ ] 회원가입 동의 항목: 필수(이용약관 · 개인정보 수집 · 이용). 사진 동의(분석 · 해외 전송, 각각 필수)는 가입 때 받지 않고 첫 사진을 올릴 때 받는다. 동의 시각 · 문구 판 저장 — F-20, N-01
- [ ] 사진(선택) 품질 확인, 사진 동의(첫 사진을 올릴 때 한 번), 사진 경우마다 묻는 값 바꾸기 — F-02, N-01
- [ ] 사진 없이 값을 골라 1-10까지, 성별은 1-1에서 필수 — F-03
- [ ] 아바타 이어 만들기(이 기기 저장) — F-16
- [ ] 이벤트 로그(로그인 전 첫 화면부터) — F-13
- 끝 기준: F-01~F-03 · F-13 · F-16

**M2. 옷장**
- [ ] 빠르게 넣기(Q1 목록 · Q2 한 벌씩) · 사진으로 넣기(R1~R5) · 옷장 R6 — F-04
- [ ] 스크린샷은 갖고 싶은 옷, [샀어요]로 내 옷으로 옮김 — F-05
- [ ] 옷 사진 등록 이어 하기(이 기기 저장) — F-17
- [ ] 잘라 낸 PNG만 받고 크기 상한 · 메타데이터 제거 — N-04, N-07
- 끝 기준: F-04 · F-05 · F-17

**M3. 코디 준비 · 추천 · 결과**
- [ ] 2-1 상황 · 날짜 · 지역, ② 칩, 모두 건너뛰기 — F-06
- [ ] 날씨 연동(Open-Meteo 예보 + 과거 자료 10년 일평균 평년값), 출처 표기 — F-08, N-06
- [ ] 추천 엔진(백엔드): 코디 최대 3개 + BEST — F-07
- [ ] C3 카드 · 사진 카드 · 챙기세요 · 피하는 게 좋아요, [왜 이 코디예요?]
- [ ] 이번엔 빼고 다시 고르기(최대 2벌) — F-09
- [ ] 코디 저장 · 저장한 코디 탭 — F-15
- 끝 기준: F-06~F-09 · F-15, N-02

**M4. 공유 · 투표**
- [ ] 공유 토큰, 투표 만들기 · 진행 중 · 방문자 투표 · 마감 결과, 한마디 — F-10
- [ ] 방문자는 투표 후보 코디에 쓰인 옷만 봄 — N-03
- 끝 기준: F-10, N-03

**M4-b. 실사 내 모델 · 입혀 보기 (PRD 5-1)**
- [ ] 백엔드 fitting 모듈(PR #42)을 화면에 연결
- [ ] 사진 동의(분석 · 해외 전송 둘 다)에 따라 FASHN에 보내는 것 결정, 내 모델 1장 저장 — F-18
- [ ] 사진 외부 전송 동의(첫 사진을 올릴 때) — F-20, N-01
- [ ] 1-10 · H2 내 모델, C3 입혀 본 사진(제안) — F-19
- 끝 기준: F-18 · F-19, N-01

**M5. 구매 고민 · 관리자 · 마무리**
- [ ] 계정 삭제(옷 · 내 모델 · 입혀 본 사진 포함) — F-12
- [ ] 관리자 화면 A-1(운영자만) — F-14
- [ ] 사용성 테스트 → KPI 첫 측정
- [ ] 구매 고민 API(맨 마지막 · 조건부) — F-11
- 끝 기준: F-11 · F-12 · F-14, N-09~N-12

**실사 내 모델 사진 경우 (PRD 5-1, 확정)**

| 동의한 사진 | FASHN에 보내는 것 | 내 모델 |
|---|---|---|
| 없음(사진 없음 · 전송 미동의 · 분석 5회 실패) | 설명문만 | 만듦 |
| 얼굴 | 설명문 + 얼굴 참조 | 만듦 |
| 전신 | 설명문 + 전신 참조 | 만듦 |
| 둘 다 | 설명문 + 두 참조(조합 품질 · 요금 확인 필요) | 만듦 |

- 표에서 바로 따라 나오는 것: 아바타가 없으면 만들지 않는다(서버가 거절). 설명문에 얼굴 생김새 · 이름 같은 신원 정보를 넣지 않는다. 내 모델은 한 장이고 사진 · 아바타 값을 바꾸면 다시 만든다. 입혀 볼 수 있는 옷은 사진이 있는 내 옷 · 갖고 싶은 옷만이다.
- **채택**(이슈 #56): 코디 한 장을 Max로 한 번에 입힘, 입혀 보기 하루 20회 · 아바타 만들기 하루 3회를 따로 센다, 쓴 크레딧 기록. **결정 대기**: [더 정확하게], BEST 자동 입히기. 1-10 · H2는 구현(팀 확인 필요).

### 2.2 Out of Scope

PRD 부록 B와 같다. 본문(1~12장)에는 만들 것만 쓴다.

- **구현 검토** (문서에만 두고 UI · 구현에 넣지 않음):
  - 3D 아바타 · 3D 옷 · 직접 운영하는 가상 피팅 모델
  - 빠르게 넣은 옷 입혀 보기(우리가 만든 견본 사진)
  - 움직이는 아바타 · 그림체 선택
  - 트렌드 분석 · 브랜드 무드 추천
  - LLM(자유 입력 해석 · 장소 분위기 코디)
  - 캘린더 · 지도 연동
  - 카카오 로그인 · 공유, 플랫폼 부가 모듈
- **Post-MVP:**
  - 코디 세션 목록 · 세션 하나 삭제
  - 저장한 코디 확장(날씨 다시 확인 · 옷 바꾸기 · 폴더 · 입은 날 · 여기서 투표 열기)
  - 투표 결과 숨기기 · 공유 중단(링크 끄기)
  - 다른 기기에서 이어 하기
  - 직접 코디 만들기
  - 관리자 화면 확장(기간 비교 · 그룹별 · 실시간)
  - 수익 모델(게임화 · 광고)
- **하지 않는 것:** 크롤링, 몸무게 입력, 키 입력, 사진으로 체격 · 체형 · 피부톤 · 머리카락 고르기, 가입 건너뛰기 · 샘플 옷장으로 추천

---

## 3. Requirements

### 3.1 Functional Requirements

인수 조건(Given · When · Then)은 PRD 8-3이 기준이고, 그 문장이 테스트 이름이 된다. 상태는 PRD 표기(확정 · 제안 · 구현 검토 · Post-MVP)를 따른다. 표기가 없는 행은 PRD 8-3에 MVP 요구사항으로 올라 있다는 뜻이다.

**우선순위:**
- **High:** MVP 필수
- **Medium:** 제안 · 조건부. 팀 승인 또는 검증 뒤 확정
- **Low:** 맨 마지막, 수요가 낮으면 Post-MVP

| ID | Requirement | Priority | 단계 | Status |
|----|-------------|----------|------|--------|
| F-01 | 로그인한 사용자만 아바타 · 옷장 · 세션을 만든다 | High | M1 | MVP. 백엔드 이메일 로그인 초안 |
| F-02 | 올린 사진(선택)이 쓸 수 있는지 브라우저 안에서 확인하고 아바타를 만드는 참조로 쓴다(20초 안, 확인하는 동안 서버 요청에 안 실림) | High | M1 | 채택 |
| F-03 | 사진 없이도 기본값과 편집기로 아바타를 완성한다 | High | M1 | MVP. 프론트 구현 |
| F-04 | 옷장에 빠르게 넣기(목록 · 한 벌씩)와 사진으로 넣기를 둔다. 사진 없이 최소 조건(상의 · 하의 · 신발)을 채운다 | High | M2 | MVP. 빠르게 넣기 구현 전(PRD 10-2) |
| F-05 | 쇼핑몰 스크린샷은 갖고 싶은 옷으로 넣고 코디에 쓰지 않는다. [샀어요]로 옮긴다 | High | M2 | MVP |
| F-06 | 상황 · 날짜 · 지역 · ② 칩은 모두 건너뛸 수 있다(일상 · 오늘 · 최근 지역, 없으면 계절) | High | M3 | MVP |
| F-07 | 내 옷으로 서로 2자리 이상 다른 코디 최대 3개와 BEST. 같은 입력이면 같은 결과, 만들 수 없으면 [옷 넣기] | High | M3 | 방식 확정 · 가중치 제안 |
| F-08 | 비 · 눈은 확률 60% 이상 그리고 1mm 이상일 때 흰 신발을 뺀다. 우산 카드는 둘 중 하나만 넘어도 | High | M3 | MVP (FIXTURE 경계값) |
| F-09 | 코디 속 옷을 이번 추천에서만 빼고 다시 고른다(최대 2벌) | High | M3 | 확정 · 구현 전 |
| F-10 | 후보 2~3개로 투표를 열고, 방문자는 로그인 없이 브라우저당 한 표. 득표는 자기 투표 뒤 · 마감 뒤 | High | M4 | 확정 · 구현 초안 |
| F-11 | 구매 후보 1벌을 내 옷과 함께 입혀 보고 판단을 기록한다. [샀어요]면 내 옷으로 | Low | M5 | MVP 조건부 제안 · 구현(PR #27). 수요가 낮으면 Post-MVP |
| F-12 | 계정을 지우면 아바타 · 옷장 · 세션 · 이미지(내 모델 · 입혀 본 사진 포함)가 모두 지워진다 | High | M5 | MVP |
| F-13 | 화면 열기와 핵심 동작을 이벤트 로그로 남긴다(로그인 전 포함, 사진 · 한마디 · 정확한 위치 제외) | High | M1 | 확정 |
| F-14 | 운영자가 관리자 화면에서 KPI · 퍼널 · 화면별 이탈을 본다 | High | M5 | 확정 |
| F-15 | 저장한 코디를 옷장 [저장한 코디] 탭에서 저장 당시 그대로 보고 저장을 해제한다 | High | M3 | MVP. C3 버튼 배치는 제안 |
| F-16 | 아바타를 만들다 나가도 이 기기에서 이어서 만든다(사진은 남지 않음) | High | M1 | MVP (UI 채택) |
| F-17 | 옷 사진을 넣다 나가도 이 기기에서 이어서 넣는다(원본 사진은 남지 않음, 7일 뒤 지움) | High | M2 | MVP (UI 채택) |
| F-18 | 사진 동의(분석 · 해외 전송, 5-1 표)에 따라 FASHN에 보내는 것을 정하고 실사 내 모델을 만든다. 아바타가 없으면 거절 | High | M4-b | 보내는 것 확정 · 화면 연결 제안 · 백엔드 초안(PR #42) |
| F-19 | 사진이 있는 옷을 내 모델에 입혀 본다(3분 안 결과 또는 실패 안내, 보통 1분 안팎, 하루 20회) | Medium | M4-b | 채택 |
| F-20 | 사진 확인 동의와 해외 전송 동의를 각각 체크하는 필수 항목으로 나누고, 첫 사진을 올릴 때 한 번 받는다(이전의 가입 화면 · 1-10 사진별 동의를 바꿈). 내 아바타 탭에서 철회한다. 서버가 동의 시각을 기록한다(항목별 기록은 이슈 #56 A3) | High | M1 | 확정 · 전송 동의 기록은 이슈 #56 A3 |

- F2 친구 꾸미기(PRD 7-5)는 저장 · 게시 · 권한이 **미정**이라 요구사항 번호가 없다.
- v4의 FR-01~FR-53은 이 표에 쓰지 않는다. 대응은 `docs/archive/changes-v4-to-v5.md` 2장.

### 3.2 Non-Functional Requirements

| ID | Category | Criteria | Measurement Method | Status |
|----|----------|----------|-------------------|--------|
| N-01 | 개인정보 | 사진은 브라우저 안에서만 분석하고 분석용 원본은 저장하지 않는다. 동의는 계정당 한 번(회원가입 때, 안 했으면 처음 사진을 고를 때), 철회 가능. 입혀 보기에는 외부 전송에 동의한 사진만 5-1 표대로 보낸다| 네트워크 기록에 동의 없는 사진 요청 0건(잘라 낸 옷 PNG 제외) | MVP. 사진 종류마다 동의(F-20) |
| N-02 | 응답성 | 코디 탭 전환 0.5초 이내(권장 0.2초), 서버를 다시 부르지 않음 | 모바일 390×844, CPU 4배 감속, Playwright + Performance API | MVP |
| N-03 | 공유 범위 | 방문자는 투표 후보 코디에 쓰인 옷만 본다. 공유 토큰은 추측할 수 없는 값 | 권한 테스트 | MVP |
| N-04 | 이미지 접근 | 옷 이미지는 비공개 저장, 권한 확인 뒤 서버 API로만 | 권한 없는 요청 거부 · 마감 뒤 투표 사진 차단(만료 주소는 Post-MVP) | MVP |
| N-05 | 접근성 | 동작 줄이기면 등장 효과 없음. 칩 · 버튼에 글자 라벨 | 점검표 | MVP |
| N-06 | 출처 표기 | 날씨 화면에 Open-Meteo 출처, 평년값이면 "평년" | 화면 점검 | MVP |
| N-07 | 입력 검증 | 방문자 입력은 서버에서 형식 · 목록 검증. 옷 이미지는 PNG만, 크기 상한(제안 2MB), 다시 저장해 메타데이터 제거 | 목록 밖 값 · PNG 아닌 파일 · 상한 초과 거절 테스트 | MVP · 상한 제안 |
| N-08 | 브라우저 | Chrome · Edge · Safari(iOS 포함) 최신. 390px 우선 | 브라우저별 핵심 흐름 수동 점검 | 제안 |
| N-09 | 테스트 | 추천 규칙 FIXTURE 100% 통과, 백엔드 커버리지 70% 이상 | CI에서 매 PR | 제안 |
| N-10 | 서버 응답 | 추천 API 2초 이내(요청의 95%) | 서버 로그 | 제안 |
| N-11 | 동시 사용자 | 동시 접속 30명에서 N-02 · N-10 유지 | 부하 테스트 | 제안 |
| N-12 | 배포 | main 머지 뒤 10분 안에 자동 배포 | GitHub Actions 기록 | 제안 |
| N-13 | 비용 · 라이선스 | 유료 API는 FASHN 하나(크레딧 선불), 서버 1대. 하루 횟수 제한(입혀 보기 20회 · 아바타 만들기 3회). API 키는 용도(개발 · 데모 · 운영) · 사람마다 나누고 서버 환경 변수에만 | 의존성 라이선스 목록 · 쓴 크레딧 기록 | MVP |
| N-14 | 로그 보관 | 이벤트 로그에 이름 · 이메일 · 사진 · 글 내용 없음. 90일 뒤 원본 지우고 집계만 | 점검표 | 제안 |

### 3.3 Recommendation Pipeline (F-06~F-09, `recommendation.md` 2장 · `weather.md`)

| 단계 | 처리 | 근거 |
|------|------|------|
| 1. 후보 | 내 옷(갖고 싶은 옷 · 이번에 뺀 옷 제외) | F-05, F-09 |
| 2. 날씨 | 예보(D+0~14) · 평년값(D+15~1년) · 계절(지역 없음) 중 하나로 겹 수 · 겉옷 두께 · 비 · 눈을 정함 | F-06, F-08 |
| 3. 상황 | 격식 · 활동성으로 피할 옷을 빼고 가중치를 줌(칩 6개, 안 고르면 일상) | F-06, PRD 4-3 |
| 4. ② 보완 칩 | 남은 후보 안에서 핏 · 기장 · 색 점수 | F-06 |
| 5. 점수 | 87점: 날씨 25 · 상황 25 · 색 17 · 몸 보완 20 | F-07 (가중치 제안) |
| 6. 선택 | 서로 2자리 이상 다른 3개, 1등 BEST. 0개면 [옷 넣기] | F-07 |
| 7. 카드 | 챙기세요(우산 · 장화 · 목도리 · 장갑) · 피하는 게 좋아요, 묶음마다 최대 3개 | F-08, PRD 7-4 |

- 추천 엔진은 백엔드 안의 순수 계산 모듈이다. LLM은 어느 단계에도 쓰지 않는다(PRD 5장).
- C3는 코디 3개와 옷 값을 한 번에 받고, 탭 전환은 브라우저가 다시 그린다(N-02).
- 화면 근거는 고른 입력과 결과만 보인다. 점수 · 체형 이름 · 몸 평가 말은 숨긴다.

### 3.4 Open Decisions and Questions

PRD v5에서 **제안** 또는 **확인 필요**로 남은 것만 적는다. v4의 D-xx · Q-xx는 v5에서 정리됐다.

| 항목 | PRD 위치 | 상태 |
|------|----------|------|
| 사진 외부 전송 동의를 첫 사진을 올릴 때 받기, "본인 사진만" 안내, EXIF 제거 | 5-1 · F-20 | 확정 |
| 입혀 보기 엔진(v1.6 · Max), [더 정확하게] | 5-1 | 제안 |
| 입혀 보기 하루 20회 · 아바타 만들기 하루 3회를 따로 센다, 로그인 필수 | 5-1, N-13 | 채택 (이슈 #56) |
| 내 모델 · 입혀 본 사진 화면 배치(1-10 · H2 · C3), 화면 ID는 UI 설계 문서를 다시 그린 뒤 | 5-1, 7-0, 7-4 | 제안 |
| 내 모델 · 입혀 본 사진 보관 방식 | 9장 | 보내는 것 확정 · 보관 제안 |
| 추천 점수 가중치 | 5장 | 방식 확정 · 가중치 제안 |
| 옷 속성 분류 모델 | 5장 | 확인 필요 |
| 구매 고민 MVP 포함(설문 PR #35 · 파일럿 완료율로 검증) | 7-6 | MVP 조건부 제안 |
| F2 친구 꾸미기 저장 · 게시 · 권한 | 7-5 | 미정 |
| 처음 한 바퀴 카드, 코디 탭 동작, 데스크톱 위쪽 메뉴, 첫 화면 사진 문구 | 7-0 | 제안 |
| 인증(세션 쿠키 + CSRF), 배포(Vercel + EC2 + RDS), 저장소(EC2 로컬 디스크, S3 안 씀) | 8-1 | 제안 · 배포 구현 · 저장소 확정 |
| 코디 기록 · 투표 데이터(ERD 갱신 예정) | 9장 | 제안 |
| KPI 목표값 · 관리자 화면 범위 | 11-4, 11-5 | 제안 |
| 단계별 날짜(주차) | 10-2 | 확인 필요 |
| 역할 분담 확정 | 1장, 12장 | 확인 필요 (임시) |
| 경쟁사 "?" 칸(앱을 깔아 확인) | 3-0 | 확인 필요 |

---

## 4. Success Criteria

### 4.1 Definition of Done

- [ ] F-01~F-20의 인수 조건(PRD 8-3)을 테스트로 통과. 제안 항목(F-19, F-11)은 팀 결정대로 구현하거나 부록 B로 옮김
- [ ] 같은 옷장 · 같은 입력이면 같은 3개 + BEST, 3개는 서로 2자리 이상 다름(F-07)
- [ ] 비 60% · 1mm 경계값 FIXTURE 통과(F-08)
- [ ] 상황 · 날짜 · 지역 · ② 칩을 모두 건너뛰어도 C3까지 간다(F-06)
- [ ] 사진 없이 1-10 완성, 빠르게 넣기만으로 옷장 최소 조건 충족(F-03, F-04)
- [ ] 분석용 사진 서버 요청 0건, 외부 전송 동의 없는 사진 요청 0건(N-01)
- [ ] 동의한 사진(없음 · 얼굴 · 전신 · 둘 다)마다 FASHN 요청 내용이 5-1 표와 같다. 아바타가 없으면 거절(F-18)
- [ ] 방문자 권한(PRD 4-4) 전 행 테스트 통과, 방문자는 후보 코디의 옷만 봄(N-03)
- [ ] 계정 삭제 뒤 옷 · 내 모델 · 입혀 본 사진 주소가 열리지 않음(F-12)
- [ ] 이벤트 로그 집계와 관리자 화면 숫자가 같음, 일반 사용자는 /admin 불가(F-13, F-14)
- [ ] 날씨 출처 표기(N-06)

### 4.2 Quality Criteria

- [ ] 추천 규칙 FIXTURE 100% 통과, 백엔드 테스트 커버리지 70% 이상(N-09, 제안)
- [ ] 코디 탭 전환 0.5초 이내(N-02), 추천 API 2초 이내 95%(N-10, 제안)
- [ ] 외부 API(날씨 · FASHN) 없이 FIXTURE · 가짜 제공자로 전체 흐름 테스트 가능(fitting은 키가 없으면 가짜 제공자)
- [ ] Lint 오류 0(oxlint), 빌드 성공
- [ ] 제품 KPI 5개를 관리자 화면에서 첫 측정(PRD 11-4: 첫 화면 이탈률 50% 이하 · 아바타 완성률 70% 이상 · 옷장 최소 조건 달성률 70% 이상 · 코디 준비 진입률 60% 이상 · 7일 재사용률 30% 이상). 목표값은 모두 제안이고 M5 사용성 테스트 뒤 다시 정한다

---

## 5. Risks and Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| 사진을 해외 회사(FASHN)로 보내는 동의 · 국외 이전 고지 누락, 남의 사진 · 연예인 사진으로 초상권 침해 | High | Medium | 외부 전송 동의(첫 사진을 올릴 때, F-20), 동의 안 한 사진은 보내지 않음, "본인 사진만" 안내, 보내기 전 EXIF 제거(N-01). 설명문에 신원 정보 없음 |
| FASHN 크레딧 비용 초과 · API 키 유출 | High | Medium | 로그인 필수, 입혀 보기 20회 · 아바타 3회, 실패 작업은 비과금, 쓴 크레딧 기록, 키는 용도 · 사람마다 나눠 서버 환경 변수(`FASHN_API_KEY`)에만(N-13) |
| 내 모델 · 입혀 보기 15~45초 대기로 이탈 | Medium | High | 진행 표시, 누를 때만 입히고 입힌 사진은 저장해 재사용, 기다리는 동안 옷 사진 카드 먼저(PRD 5-2 #1) |
| FASHN 미리보기 모델(엔진) 변경 · 종료 · 약관 변경 | Medium | Medium | fitting 모듈 포트 · 어댑터 뒤에서 부르고 제공자를 바꿔도 어댑터만 바꿈, 키가 없으면 가짜 제공자, 결과 이미지는 우리 저장소로 복사(FASHN 결과 주소는 3일 뒤 지워짐) |
| 빠르게 넣은 옷은 사진이 없어 입혀 볼 수 없음 | Medium | High | 견본 옷 사진(색 바꾸기)으로 입히고 "견본" 표시 |
| 견본 옷 사진을 내 옷으로 착각 | Medium | Medium | 옷장 · 코디 결과 · 입혀 본 사진 · 투표에 "견본" 표시, [사진 추가] 안내 |
| 실사 내 모델이 유일한 아바타라 FASHN 장애 · 비용이 핵심 흐름을 막음 | High | Medium | 실패해도 칩 값 저장 · 추천은 동작, C3는 옷 사진 카드로 대신, 하루 횟수를 입혀 보기 · 아바타로 나눔(PRD 5-2 #5 · #7) |
| 옷장 최소 조건 미달로 추천 0개 · "내 옷 코디" 가치 약함 | High | Medium | 빠르게 넣기(Q1 25개 체크), 최소 조건 진행 표시, 0개면 [옷 넣기], 옷장 최소 조건 달성률 KPI |
| 휴대폰에서 사진 확인이 느림 | Medium | Medium | 20초 중단 → [사진 없이 계속], M0 속도 측정. 사진으로 값을 고르는 것은 정확도가 낮아 뺐다 |
| 실제 사진으로 만든 아바타가 닮지 않음 | Medium | 낮음 | AI 가상 인물 시험에서는 사진만으로 반영됐다(avatar.md 1-2-3). 구현 뒤 실제 사진으로 한 번 더 확인하고, "똑같이"라고 쓰지 않는다 |
| 추천 가중치(제안) 미확정 | Medium | Medium | recommendation.md 규칙으로 구현 시작, FIXTURE로 회귀 확인, 이번엔 빼기 사용 비율로 점검 |
| 문서(Design · ERD)와 구현이 PRD v5와 어긋남 | Medium | High | PRD > 설계 문서 > UI 설계 · 구현 순서로 고침, 다른 곳은 GitHub 이슈 |
| 방문자 투표 · 한마디 남용 | Medium | Medium | 브라우저당 1표, 서버 입력 검증(N-07), 한마디는 소유자만 읽음 |
| Open-Meteo 비상업 조건 · 장애 | Medium | Low | 평년값으로 대신, 1시간 캐시, 출처 표기. 상업화하면 유료 요금제 |
| 편의 표본 설문(66명) · 페르소나 가정이 틀림 | Medium | Medium | 사용성 테스트에서 가정 확인, 틀리면 페르소나와 그에 기대는 결정을 다시 봄(PRD 4-1) |

---

## 6. Impact Analysis

> 프론트엔드(가짜 API)와 백엔드 초안이 있다. 영향 대상은 문서와 이미 만든 코드다.

### 6.1 Changed Resources

| Resource | Type | Change Description |
|----------|------|--------------------|
| `docs/01-plan/features/fit-me-mvp.plan.md` | Plan | PRD v4 기준 v2.1 → PRD v5 기준 v3.0 |
| `docs/02-design/features/fit-me-mvp.design.md` | Design | v5로 갱신 중(이벤트 로그 · 관리자 API · fitting 포함). 이 Plan과 함께 읽는다 |
| `docs/ERD.drawio` | ERD | v5 기준. architecture.md 3장과 함께 맞춘다 |
| `docs/design/*.md` | Design rationale | v5 기준. PRD와 다르면 설계 문서를 고친다 |
| `frontend/` | Code | 화면 흐름 구현(가짜 API). 빠르게 넣기 · 이번엔 빼기 · 내 모델 화면은 단계에 따라 추가 |
| `backend/` | Code | 모듈 초안, 이메일 로그인, fitting 모듈(PR #42). 요구사항과 다른 곳은 이슈로 |

### 6.2 Verification

- [ ] Plan의 F · N 목록과 상태가 PRD v5 8-3 · 8-4와 일치
- [ ] Plan의 단계가 PRD 10-2(M0~M5, M4-b)와 일치
- [ ] Design 문서가 이 Plan과 PRD v5를 기준으로 작성됨
- [ ] 구현과 문서가 다른 곳은 GitHub 이슈로 등록

---

## 7. Architecture Considerations

### 7.1 Project Level Selection

| Level | Characteristics | Recommended For | Selected |
|-------|-----------------|-----------------|:--------:|
| **Starter** | Simple structure (`components/`, `lib/`, `types/`) | Static sites, portfolios, landing pages | ☐ |
| **Dynamic** | Feature-based modules, backend integration | Web apps with backend, SaaS MVPs, fullstack apps | ☑ |
| **Enterprise** | Strict layer separation, DI, microservices | High-traffic systems, complex architectures | ☐ |

로그인 · DB · 외부 API(날씨 · FASHN) · 이미지 저장 · 공유 권한 · 이벤트 로그가 필요한 풀스택 웹앱이라 Dynamic이다. 백엔드는 BaaS가 아니라 Spring Boot 자체 서버다.

### 7.2 Key Architectural Decisions

PRD 8-1이 기준이다. 비교와 이유는 Design 2장 · `docs/design/architecture.md`.

| Decision | Selected | Status |
|----------|----------|--------|
| 앱 형태 | 반응형 웹 하나(모바일 390px 우선) | 확정 |
| Frontend | React 19 · Vite 8 · React Router 7 · TanStack Query 5 · CSS Modules · oxlint, 가짜 API(`VITE_API_MOCK`) | 확정 (구현) |
| 사진 확인 · 옷 찾기 | 브라우저 MediaPipe(`@mediapipe/tasks-vision`). 아바타 사진은 품질만 확인 | 확정 |
| Backend | Spring Boot 모듈형 모놀리스(이 브랜치: Spring Boot 4 · JdbcClient · Flyway) | 채택(설계) |
| Database · 저장소 | PostgreSQL(AWS RDS) · 이미지는 EC2 로컬 디스크(S3 안 씀) | 확정 |
| Recommendation | 규칙 기반 순수 계산, LLM 없음 | 확정 (MVP) |
| Weather | Open-Meteo 예보(D+0~14) + 평년값(D+15~1년, Open-Meteo 과거 자료 직전 10년 일평균) | 확정 |
| 외부 이미지 AI | FASHN(`model-create` · `tryon-v1.6` · `tryon-max`), fitting 모듈 포트 뒤. 키가 없으면 가짜 제공자 | 쓰는 곳 확정 · 엔진 제안 |
| Auth | 세션 쿠키(HttpOnly) + CSRF, SPA와 API 같은 도메인. 구현은 이메일 로그인 | 제안 |
| Deployment | 프론트 Vercel · 백엔드 AWS EC2(Nginx → jar, systemd) · DB AWS RDS. 자동 배포는 아직 없음(설계 문서 2.2-3) | 구현 (PR #60) |
| 이벤트 로그 | 같은 PostgreSQL(`event_log`), 외부 분석 도구로 안 보냄 | 확정 |
| Testing | JUnit · Testcontainers, Vitest, Playwright, 날씨 · 추천 FIXTURE | 제안 |

### 7.3 Module Boundaries

```
Frontend (React, frontend/src/features)
┌──────────────────────────────────────────────────────────┐
│ auth      : 가입 · 로그인                                  │
│ home      : 홈(H1), 처음 한 바퀴 카드                       │
│ avatar    : 1-1~1-10 사진 확인(브라우저) · 편집기 · 이어 하기 │
│             내 아바타(H2), 내 모델(5-1, 제안)               │
│ wardrobe  : R0 · Q1 · Q2 · R1~R6, 갖고 싶은 옷 · 저장한 코디 │
│ session   : 코디 준비 2-1 · ②                              │
│ result    : C3 코디 3개 + BEST, 이번엔 빼기, 입혀 본 사진    │
│ share     : 투표 만들기 · 진행 중 · 방문자 투표 · 마감 결과   │
│ purchase  : 구매 고민                                      │
│ admin     : A-1 관리자                                     │
│ shared    : 아바타 자리(사진), API 클라이언트 · 가짜 API     │
└──────────────────────────────────────────────────────────┘
Backend (Spring Boot, org.fitme.backend)
┌──────────────────────────────────────────────────────────┐
│ auth · account(계정 삭제) · avatar · wardrobe              │
│ session · recommend(순수 계산) · weather                    │
│ share(공유 · 투표 · 한마디) · event(이벤트 로그)             │
│ admin(집계) · fitting(내 모델 · 입혀 보기, FASHN 어댑터)     │
│ common · config                                           │
└──────────────────────────────────────────────────────────┘
```

---

## 8. Convention Prerequisites

### 8.1 Existing Project Conventions

- [ ] `CLAUDE.md` has coding conventions section — 없음
- [ ] `docs/01-plan/conventions.md` exists — 없음. 코드 컨벤션은 Design 10장
- [x] 팀 협업 컨벤션 — `docs/conventions/team-conventions.md`:
  - 브랜치: `작업유형/작성자-기능`
  - 커밋: `유형: 내용`
  - PR · 리뷰: 작성자를 뺀 팀원 모두 리뷰, 최소 1명 승인, Squash merge
- [x] 프론트 lint — oxlint
- [x] DB 마이그레이션 — Flyway(`backend/src/main/resources/db/migration`)

### 8.2 Conventions to Define/Verify

| Category | Current State | To Define | Priority |
|----------|---------------|-----------|:--------:|
| **Naming** | 용어집(`glossary.md`), Design 10장 | 용어집에 v5 용어 추가(빠르게 넣기, 이번엔 빼기, 저장한 코디, 내 모델, 입혀 보기, 사진 경우) | High |
| **Event names** | PRD 11-2 이벤트 이름 규칙(`대상_동작`, 과거형 snake_case) | 화면별 세부 이벤트를 규칙대로 맞춤 | High |
| **Folder structure** | `frontend/src/features`, `org.fitme.backend` 모듈 | Design 11장에 반영 | Medium |
| **API** | Design 4장 | v5 · 구현에 맞춰 갱신(이벤트 · 관리자 · fitting) | High |
| **Environment variables** | `backend/src/main/resources/application.yaml` | `.env.example` 정리 | Medium |
| **Error handling** | Design 6장 | FASHN 실패 · 하루 횟수 초과 응답 포함 | Medium |
| **Assets** | `docs/design/asset-spec.md` | 1장 견본 옷 사진 규격 | High |

### 8.3 Environment Variables Needed

`application.yaml` 기준:
- DB 연결(Spring datasource)
- 메일(`SPRING_MAIL_*`, `FITME_MAIL_FROM`) — 이메일 로그인
- 프론트 주소(`FITME_FRONTEND_URL`)
- 이미지 저장(`FITME_STORAGE_DIR`, 로컬 폴더. 배포도 EC2 로컬 디스크, S3는 쓰지 않음)
- 운영자 계정(`FITME_ADMIN_EMAIL`, `FITME_ADMIN_PASSWORD`), 데모 시드(`FITME_SEED_DEMO`)
- 입혀 보기(`FITTING_PROVIDER`, `FASHN_API_KEY`, `FITTING_DAILY_LIMIT`) — 키는 용도 · 사람마다 나눔(N-13)
- 프론트 가짜 API(`VITE_API_MOCK`)

---

## 9. Next Steps

1. [ ] Design 문서를 PRD v5 · 이 Plan 기준으로 갱신(진행 중): 이벤트 로그 · 관리자 API · fitting
2. [x] 5-1 제안 항목 팀 승인: 엔진, 하루 횟수, 실패 처리(이슈 #56). [더 정확하게] · BEST 자동 입히기는 결정 대기
3. [ ] 단계별 날짜(주차) · 역할 분담 확정(PRD 10-2 · 12장)
4. [ ] M0 기술 검증(견본 옷 사진 시범 · MediaPipe 속도)과 결과 기록
5. [ ] 단계마다 구현을 시작할 때 5~15분 단위 Phase(할 일 · 완료 조건)로 나눠 `docs/01-plan/`에 쓴다
6. [ ] 문서와 구현이 다른 곳은 GitHub 이슈로 관리
