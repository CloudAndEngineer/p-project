# 가상 피팅 시제품 (하루 실험)

> 작성: 팀원 A · 2026-12-14 · 상태: **[제안] 실험 중** · 브랜치: `feature/jihyeon-virtual-fitting` · 관련: 이슈 #36, 벤치마킹 근거 PR #28 `docs/research/competitors.md` 3-1 · 3-2
>
> 이 문서는 시제품으로 **"할 수 있는지"를 확인한 기록**이다. PRD를 바꾸지 않는다. PRD 5장 원칙 변경 등은 팀이 이 결과를 보고 정한다.

## 0. 왜 하나

교수님 피드백: 지금 아바타는 사람 같지 않고, 옷도 실제 옷이 아니다. 벤치마킹 서비스(Alta · 자라 · Google · 에이블리 · Doji)처럼 **사람 같은 모습에 실제 옷을 입혀 보는** 쪽으로 고도화하면 좋겠다.

팀은 구현 난이도를 걱정한다. 그래서 팀원 A가 하루 동안 이 브랜치에서 실제로 돌아가는 최소 흐름을 만들어, 팀원 B(프론트) · C(백엔드)가 이어받을 수 있는 코드와 실측값을 남긴다.

## 1. 범위

| 한다 | 하지 않는다 |
|---|---|
| **사람 모델 만들기**: 아바타 값(성별 · 키 · 체격 · 피부톤 · 헤어)으로 사실적인 사람 이미지 1장 | 3D 몸(Anny) · 3D 옷. FASHN에 3D 기능이 없고 별도 Python 모델이 필요하다(6장 다음 단계) |
| **입혀 보기**: 사람 이미지 + 내 옷 사진 → 입은 사진 | 기존 화면(C3 등) 수정. 별도 실험 페이지 `/lab/try-on`에만 붙인다 |
| 백엔드 `fitting` 모듈(Spring Boot): 외부 AI는 포트 뒤에, 작업 표 + 폴링 | 로그인 · DB · 저장소. 작업은 메모리에 둔다 |
| 키가 없어도 도는 **가짜 제공자**, 키가 있으면 **FASHN 제공자** | 결제 · 비용 상한 자동화 |

## 2. 성공 기준

- [x] 키 없이(가짜 제공자) 실험 페이지에서 사람 만들기 → 옷 고르기 → 입혀 보기가 끝까지 돈다 (2026-12-14 확인: 브라우저 가짜 API · 백엔드 가짜 제공자 둘 다)
- [ ] 키를 넣으면 같은 화면이 FASHN으로 실제 결과를 낸다 (코드는 있음, 키가 없어 **아직 실제 호출 안 해 봄**)
- [ ] 실측: 사람 만들기 · 입혀 보기 각각 걸린 시간, 쓴 크레딧 (키를 넣은 뒤 4-4에 적는다)
- [x] 팀원이 README만 보고 백엔드 · 프론트를 띄울 수 있다 (`backend/README.md`)

## 3. 쓰는 외부 서비스 (FASHN API, 2026-12-14 문서 기준)

| 단계 | 모델 | 요청 | 시간(문서) | 비용(문서) |
|---|---|---|---|---|
| 사람 모델 | `model-create` | `POST https://api.fashn.ai/v1/run`, `inputs.prompt` | 확인 필요(실측) | 생성 모드 · 해상도별 1~5크레딧 |
| 입혀 보기 | `tryon-v1.6` | `POST /v1/run`, `inputs.model_image` · `garment_image` · `category` | 약 5~12초 | 1크레딧 |
| 결과 | — | `GET /v1/status/{id}` → `starting · in_queue · processing · completed · failed` | — | 실패는 과금 없음 |

- 크레딧당 0.075달러, 최소 구매 7.50달러(100크레딧)
- 개인정보: base64 입력은 처리 직후 삭제(1일 안전장치), 결과 CDN은 3일 뒤 삭제, 학습에 쓰지 않음. 요청 기록(파라미터)은 자동 삭제되지 않음
- 출처: docs.fashn.ai(API fundamentals · Try-On v1.6 · Model Create · Data retention & privacy), fashn.ai/pricing

## 4. 결과

### 4-1. 실행 방법

| 보고 싶은 것 | 하는 법 |
|---|---|
| 화면 흐름만 (백엔드 없이) | 지금처럼 `npm run dev` → 로그인 → 주소창에 `/lab/try-on`. 브라우저 가짜 API가 답한다 |
| 실제 백엔드에 붙이기 | `cd backend && ./gradlew bootRun`, 그리고 `frontend/.env.local`에 `VITE_API_MOCK_EXCEPT=/fitting`을 넣고 프론트를 다시 켠다. 나머지 API는 계속 가짜 API를 쓴다 |
| 실제 AI | 위에 더해 `backend/.env`에 `FASHN_API_KEY` (`backend/README.md`) |

- `VITE_API_MOCK_EXCEPT`는 이번에 `client.js`에 더한 설정이다. 백엔드가 기능 하나씩 생길 때 그 경로만 실제 서버로 보낸다. 팀원 C가 다른 모듈을 만들 때도 같은 방법으로 붙여 볼 수 있다.
- 실험 페이지는 기존 화면 어디에도 연결하지 않았다. 주소로만 들어간다.

### 4-2. API 계약 [제안]

설계 문서 4장에 아직 없다. 오류는 설계 문서 6.2 형식, 작업은 `GET /api/jobs/{jobId}`와 같은 모양(작업 표 + 폴링)을 따랐다.

**`POST /api/fitting/person-models`** → `202`
```json
{ "gender": "FEMALE", "heightCm": 163, "buildLevel": "REGULAR", "skinTone": "SHADE_21", "hairLength": null, "hairColor": "DARK_BROWN" }
```
- 값의 코드는 아바타 만들기와 같다(`features/avatar/model/options.js`). 키 140~210.
- 서버가 이 값을 영어 설명문으로 바꾼다(`PersonPrompt`): 전신 · 정면 · 무지 배경 · 몸에 붙는 단색 기본 옷. 얼굴 · 신원 정보는 넣지 않는다.

**`POST /api/fitting/try-ons`** → `202`
```json
{ "personImage": "https://… 또는 data:image/jpeg;base64,…", "garmentImage": "data:image/jpeg;base64,…", "category": "TOP" }
```
- `category`: `TOP`(아우터 포함) · `BOTTOM` · `ONEPIECE` · `AUTO`. 신발은 대상이 아니다.
- 이미지는 https 주소 또는 jpeg · png · webp data URI. 프론트가 올리기 전에 긴 변 1600px jpeg로 다시 그려 EXIF(위치 등)를 지운다.

**`GET /api/fitting/jobs/{jobId}`**
```json
{ "jobId": "…", "kind": "TRY_ON", "status": "SUCCEEDED", "provider": "fashn", "imageUrl": "https://cdn.fashn.ai/…", "elapsedMs": 8120, "error": null }
```
- `status`: `RUNNING` · `SUCCEEDED` · `FAILED`. 실패는 `error.code`: `IMAGE_UNREADABLE` · `AI_REJECTED` · `AI_TIMEOUT`(2분) · `AI_FAILED`
- 화면은 1.5초마다 묻는다. 서버는 FASHN에 1.5초에 한 번만 묻는다.
- 제출 자체가 거절되면 작업이 아니라 오류 응답: 키 오류 · 크레딧 부족 `502 AI_UNAVAILABLE`, 요청 수 초과 `429 RATE_LIMITED`

**`GET /api/fitting/status`** → `{ "provider": "mock" | "fake" | "fashn" }` (화면의 "가짜 결과" 안내용)

### 4-3. 만든 파일

| 영역 | 파일 |
|---|---|
| 백엔드 | `backend/` 전체(Spring Boot 4.2, Java 21). `fitting` 모듈 + `common` 오류 처리. 테스트 5개 통과 |
| 프론트 | `features/fitting/`(실험 페이지 · API · 값 변환), `shared/api/mock/mockFitting.js`, `app/routes.jsx`에 `/lab/try-on` 한 줄, `shared/api/client.js`에 `VITE_API_MOCK_EXCEPT` |

### 4-4. 실측

| 항목 | 가짜 제공자 | FASHN |
|---|---|---|
| 사람 모델 만들기 | 3.0초(가짜 지연 2초 + 폴링 간격) | 키를 넣은 뒤 측정 |
| 입혀 보기 | 3.0초 | 키를 넣은 뒤 측정(문서상 balanced 약 8초) |
| 비용 | 0 | 사람 모델 1크레딧(fast · 1k) + 입혀 보기 1크레딧 = 약 0.15달러 / 1회 (문서 기준, 실측 전) |

### 4-5. 한계 (시제품이라 일부러 뺀 것)

- **로그인 · 소유자 확인 없음**: 누구나 `/api/fitting`을 부를 수 있다. 본 구현에서는 `auth` 모듈의 현재 사용자로 막고, 요청 수 제한(비용!)을 둔다.
- **작업은 메모리에만**: 서버를 다시 켜면 사라진다. 결과 이미지는 FASHN CDN 주소 그대로라 **3일 뒤 지워진다**. 저장하려면 우리 저장소(S3 호환)로 복사해야 한다.
- **사람 모델을 저장하지 않는다**: 페이지를 새로 열면 다시 만들어야 한다(돈이 든다). 본 구현에서는 아바타마다 한 장 저장해 재사용한다.
- **옷 사진 품질에 크게 좌우된다**: 옷장 기본 12벌은 사진이 없어 입혀 볼 수 없다. 사진으로 등록한 옷만 고를 수 있다.
- **3D 아님**: 2D 사진 합성이다. 돌려 보기 · 다른 자세는 안 된다.
- 사람 모델의 생김새는 매번 조금 달라진다(같은 값이어도 다른 사람처럼 보일 수 있다).

## 5. 팀이 정할 것

| # | 정할 것 | 왜 | 선택지 |
|---|---|---|---|
| 1 | **PRD 5장 "외부 이미지 AI 없음" 원칙** | 입혀 보기는 사람 이미지 · 옷 사진을 외부(FASHN)로 보낸다 | 원칙 유지(가상 피팅은 Post-MVP) / 가상 피팅만 예외로 허용 |
| 2 | 내 전신 사진도 입혀 보기에 쓸지 | 가장 "실제 같은" 결과지만 PRD 8-2 "사진 원본은 서버로 보내지 않는다"와 부딪힌다 | 생성한 사람 모델만(지금) / 동의하면 내 사진도 |
| 3 | 비용을 누가 어떻게 막을지 | 1회 약 0.15달러, 로그인 없이 열려 있으면 무한히 쓸 수 있다 | 사용자당 하루 n회 / 데모 계정만 |
| 4 | 어느 화면에 붙일지 | 지금은 실험 페이지뿐 | C3 코디 결과에 [실제처럼 보기] / 옷장 옷 상세 |
| 5 | 설문(PR #35)에 반영할지 | Q3 · Q4가 "사진 위에 입혀 보기 · 외부 전송"을 묻는다 | 이 시제품 화면을 보여 주고 묻기 |

## 6. 다음 단계

1. FASHN 키로 실제 결과 3~5장 만들기 → 4-4 실측 채우기, 결과 사진을 팀 · 교수님께 보여 주기
2. 팀이 5장을 정하면: 팀원 C가 `fitting` 모듈에 인증 · 작업 표(DB) · 결과 복사를 붙이고, 팀원 B가 정한 화면에 연결
3. **3D(교수님 피드백의 나머지 절반)**: Anny(NAVER LABS, Apache 2.0)로 키 · 체형 값 → 3D 몸을 만들어 브라우저(three.js)에서 돌려 보는 시제품. Python 모델이 필요해 이번 하루 범위에서 뺐다. 3D 몸에 실제 옷을 입히는 것은 그다음이다(`competitors.md` 3-2의 B).
