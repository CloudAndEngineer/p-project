# AI(LLM·이미지 AI) 사용 설계

- **최종 수정:** 2026-12-16
- **기준:** [PRD v5](../PRD_v5.html)가 단일 기준이다(2026-12-15). 이 문서가 PRD와 다르면 PRD를 따르고 이 문서를 고친다. 이번 판은 PRD 5장 원칙 · 5-1(실사 내 모델 · 입혀 보기, FASHN)을 반영했다. 구조는 [fit-me-mvp.design.md](../02-design/features/fit-me-mvp.design.md)(아직 PRD v4 기준, ERD 브랜치에서 v5로 다시 씀)를 따르지만, 설계 문서 2.1-2 · 2.3-4 · 4.2(`/api/interpretations/concerns`)는 아직 v4(LLM 사용) 기준이라 갱신 필요
- **관련 요구사항 (PRD v5):** F-02, F-18, F-19, N-01, N-13, PRD 5장 · 5-1 · 8-1(LLM · 외부 이미지 AI)
- **관련 요구사항 (PRD v4 번호):** FR-28, FR-37, FR-38, FR-46, FR-52, NFR-01, NFR-07, NFR-15, D-07, D-15, Q-20, Q-25, Q-28
- **합친 이전 기록:** ADR-009, ADR-021 (원문은 커밋 `8d23c59`의 `docs/design/decisions/`)
- **이 문서가 다루는 것:** 무엇에 AI를 쓰고 쓰지 않는지와 그 이유. 사진 분석 입력 정의는 [avatar.md](avatar.md), 옷장 등록 흐름은 [wardrobe.md](wardrobe.md), 구조 이유는 [architecture.md](architecture.md). 실사 내 모델 · 입혀 보기의 실측 · 세부는 [virtual-fitting.md](../research/virtual-fitting.md)(조사 자료, 기준은 PRD 5-1)

> **2026-12-16 확정:** MVP 아바타를 실사 내 모델(FASHN)로 바꾸고 2D 부품 조립 · 옷 템플릿 · 메시 렌더러를 뺀다. 옷은 FASHN 입혀 보기로만 입히고, 빠르게 넣은 옷은 견본 옷 사진(색 바꾸기)을 입힌다. C3는 BEST만 자동으로 입힌다(PRD 5-1 · 5-2). 이 문서에서 2D를 전제로 한 줄 중 결정에 걸리는 줄은 함께 고쳤고, 나머지(테이블 · API 세부 등)는 PRD 5-2가 정해지면 고친다.

## 1. 결정

| 항목 | 결정 | 상태 | 핵심 근거 |
|---|---|---|---|
| LLM | **MVP에 LLM을 연결하지 않는다.** 텍스트 LLM · 비전 LLM 모두 | 확정 (팀 결정, 2026-12) | 같은 입력에 같은 결과가 나와 테스트할 수 있다. 외부 전송 동의 · 국외 이전 고지 · 비용이 없다 |
| 외부 이미지 AI | **실사 내 모델 · 입혀 보기(PRD 5-1, FASHN) 한 곳에만 쓴다.** 배경 제거 · 속성 분류 · 얼굴 · 전신 분석은 외부 API나 서버 모델에 보내지 않는다 (2026-12-15 변경. 이전 판은 "MVP에 없다") | 쓰는 곳 확정 (2026-12-15) · 엔진 제안 | 교수님 피드백 "실제 옷 형태로 입혀 보기"(PRD 부록 A). 사진 분석은 기기 안에서 끝나고, 사진이 기기 밖으로 나가는 곳은 5-1뿐이다. 자세한 것은 1-1 |
| 사진 분석 | **브라우저 안(사용자 기기)에서 MediaPipe**(`@mediapipe/tasks-vision`)만. 얼굴: Face Landmarker. 전신: Pose Landmarker + Image Segmenter + 비율 규칙. 옷: Pose Landmarker + 멀티클래스 셀피 분할 | 확정 | 특징점 · 분할 모델이지 LLM이 아니다. 분석하는 동안 사진은 서버로 보내지 않는다(F-02). 화면 배지는 "AI 분석"이 아니라 "사진 분석" |
| 상황 입력 | 칩 6개(일상 · 데이트·소개팅 · 발표·면접 · 여행·축제 · 운동 · 하객·행사)를 표로 규칙에 잇는다. [기타] · 자유 입력 없음 | 확정 | 자유 입력은 해석 단계(키워드 사전이나 LLM)가 필요하다 |
| 보완 입력 | 칩만. 자유 텍스트(FR-46)는 MVP에서 뺀다 | 확정 | 자유 텍스트는 해석에 LLM이 필요하다 |
| 추천 · 점수 · 이유 | 규칙과 정해 둔 문구만([recommendation.md](recommendation.md)) | 확정 | 규칙에 없는 이유를 만들 위험이 없다 |
| 대표색 | 브라우저에서 마스크 안 픽셀 k-means → LAB 거리로 가장 가까운 칸 | 확정 | 픽셀 계산이 정확하고 같은 결과가 나온다 |
| 실패 처리 | 사진 분석이 늦거나 실패하면 [다시 시도] [사진 없이 계속]. 옷 속성은 사용자가 확인 · 수정한다 | 확정 | AI 없이도 끝까지 갈 수 있다. 시간 기준은 [avatar.md](avatar.md) |
| 나중에 LLM · 서버 분석을 넣을 때 | 별도 결정으로 다룬다. "기기 안에서 분석" 문구, 개인정보 수집 · 이용 동의(보관 기간 · 삭제 시점), 해외 LLM이면 국외 이전 고지, 시간 기준을 모두 다시 정한다. 입혀 보기(FASHN)는 이 원칙대로 PRD 5-1에서 따로 정했다 | 확정 (원칙) | 아티팩트 "아바타 생성 설계 근거" 5장 |

### 1-1. 실사 내 모델 · 입혀 보기 (PRD 5-1)

추천은 그대로 브라우저에서 뽑은 값(칩)을 쓴다. 외부 AI(FASHN)는 사람 같은 "내 모델"을 만들고 옷을 입혀 보는 데만 쓴다. 확정 (2026-12-16): 이 내 모델이 MVP 아바타이고 2D 부품 조립 아바타는 만들지 않는다(이전: 2D 아바타와 따로 둔 내 모델). 결정과 상태는 PRD 5-1이 기준이고, 아래는 AI 사용 범위에 관한 요약이다.

| 동의한 사진 | FASHN에 보내는 것 | 사람 모델 |
|---|---|---|
| 없음(사진 없음 · 전송 미동의 · 분석 5회 실패) | 설명문만 | 만듦 |
| 얼굴 | 설명문 + 얼굴 참조(`face_reference`) | 만듦 |
| 전신 | 설명문 + 전신 참조(`image_reference`) | 만듦 |
| 둘 다 | 설명문 + 두 참조 | 만듦(조합 품질 · 요금 확인 필요) |

- 위 표는 **확정** (2026-12-16, PRD 5-1). 이전(2026-12-15)에는 전신 사진이 있으면 모델을 만들지 않고 전신 사진을 그대로 썼다.
- **설명문:** 서버가 아바타 값(성별 · 키 · 체격 · 피부톤 · 머리 길이 · 색 · 앞머리 · 골격 · 안경)으로 만든다. 정해 둔 표로 만들고 LLM은 쓰지 않는다(5장 원칙). 사용자는 영어를 보지 않고 칩만 고른다. 얼굴 생김새 · 이름 같은 신원 정보는 넣지 않는다. 아바타가 없으면 만들지 않고 서버가 거절한다. 사진이 채운 값과 직접 입력할 값은 [avatar.md](avatar.md) 1-2-2.
- **사진 외부 전송 동의 (F-20):** 브라우저 분석 동의와 별도 항목으로, 첫 사진을 올릴 때 한 번 받는다. 둘 다 필수다(2026-12-18). 1-10에서는 다시 고르지 않는다. 동의하지 않은 사진은 보내지 않고, 서버가 동의 표시를 확인 · 기록한다(이슈 #56 A3). 보내기 전 위치 정보(EXIF)를 지운다.
- **엔진:** 코디의 옷을 한 장으로 모아 `tryon-max`로 한 번에 입힌다(이슈 #56 C1). 사람 모델은 `model-create` fast · 1k.
- **비용 막기:** 로그인 필수, 입혀 보기 하루 20회 · 아바타 만들기 하루 3회를 따로 센다. 실패한 작업은 과금되지 않아 세지 않는다. 작업마다 쓴 크레딧 예상값을 남긴다(N-13, 이슈 #56 A4 · A5 · C3).
- **입혀 볼 수 있는 옷:** 확정 (2026-12-16): 모든 내 옷 · 갖고 싶은 옷. 빠르게 넣은 옷은 팀이 이미지 생성 AI로 미리 만든 견본 옷 사진의 색을 바꿔 입힌다("견본" 표시, [asset-spec.md](asset-spec.md) 0장). 견본은 사용자 요청마다 생성하지 않고 앱에 넣어 둔 정적 이미지라 AI 사용 범위가 늘지 않는다. 이전: 사진 있는 옷만, 빠르게 넣은 옷은 2D 아바타로만.
- 백엔드는 `fitting` 모듈이 포트 뒤에서 FASHN을 부른다(키가 없으면 가짜 제공자, PR #42 초안). 제공자를 바꿔도 어댑터만 바꾼다(PRD 8-1).

## 2. 쓰임별 판단

| 쓰임 | MVP | Post-MVP 후보 |
|---|---|---|
| 추천 고르기 · 점수 · 이유 문장 | 규칙 · 문구 템플릿 | 규칙 유지 |
| 상황 입력 | 칩 6개 | 자유 입력 재검토(키워드 사전 또는 LLM) |
| 보완 특징 자유 입력 (FR-46) | 없음(칩만) | 텍스트 LLM 해석, 3장 후보 |
| 얼굴 · 전신 사진 분석 | 브라우저 MediaPipe | — |
| 옷 영역 찾기 · 자르기 | 브라우저 MediaPipe(Pose + 셀피 분할), 옷만 있는 사진은 가장자리 색 기준 | — |
| 옷 속성 분류(종류 · 넥라인 · 핏 등) | 브라우저. 아티팩트 계획은 MobileCLIP 계열 제로샷 분류, 구현 초안은 몸 구간 · 맨살 비율로만 짐작(확신 낮음) + 사용자 확인 | 서버 분류(SigLIP 2) 대안, 8장 |
| 대표색 | 브라우저 픽셀 계산 | — |
| 2D 아바타 이미지 생성 · "AI로 더 닮게" | 없음 | 보류. 확정 (2026-12-16): 2D 아바타 자체를 만들지 않고 실사 내 모델(1-1)이 아바타다 |
| 실사 내 모델 · 입혀 보기 | 외부 AI FASHN(1-1, PRD 5-1). 보내는 것 확정 · 엔진 · 화면 제안 | 제공자 교체는 어댑터만 |
| 3D 아바타 · 3D 옷 · 직접 운영하는 가상 피팅 모델(IDM-VTON 등) | 없음 | 구현 검토(PRD 부록 B). 비상업 라이선스 · GPU 서버 비용. 확인할 점은 [architecture.md](architecture.md) 1-1, [virtual-fitting.md](../research/virtual-fitting.md) 6장 |
| 립싱크 · 실사 얼굴 영상 | 하지 않음 | — (Wav2Lip 상업 금지, LivePortrait 검출 모델 비상업) |
| 친구 한마디 검사 | 길이 검증 · 요청 수 제한 · 출력 무력화(모델 없음) | 분류 모델(예: Kanana Safeguard) |

## 3. 후보 모델 (Post-MVP 참고, 확인일 2026-12-06)

MVP에서 쓰지 않는다. LLM을 다시 넣을 때 시작점으로만 남긴다. 채택 전에 모델 카드의 LICENSE와 요금 · 데이터 보관 조건을 다시 확인한다.

| 쓰임 | 후보 | 메모 | 상태 |
|---|---|---|---|
| 텍스트 해석 · 비전 태깅 (상용 API) | Claude Haiku 계열, Gemini, GPT 계열 등 JSON 스키마 출력 지원 API | 요금 · 데이터 보관 · 국외 이전 조건 확인 필요 | Post-MVP 참고 |
| 텍스트 해석 (오픈 모델) | **Kanana-2 1.3B / 3B Instruct**(카카오) | Kanana Open License, 자체 서비스 상업 이용 가능, "Powered by Kanana" 표시와 Notice 파일 필요. 한국어 특화, 32K 문맥 | Post-MVP 참고 |
| 텍스트 해석 (오픈 모델) | Qwen3 소형(0.6B~8B) | 대부분 Apache 2.0(모델별 확인). 한국어 직접 시험 필요 | Post-MVP 참고 |
| 옷 속성 태깅 (오픈 모델) | Kanana-1.5-v 3B Instruct | 라이선스 확인 필요 | Post-MVP 참고 |
| 상업 조건이 맞지 않음 | EXAONE(비상업으로 알려짐, 확인 필요), HyperCLOVA X SEED(상업 조건 확인 필요), Kanana-2 30B-A3B(메모리 부담) | | 후보 아님 |
| 유해 글 분류 | Kanana Safeguard 8B / Siren 8B / Prompt 2.1B | Hugging Face 표기 Apache 2.0(LICENSE 파일 미확인) | Post-MVP 참고 |
| 무료 API (시험용) | Gemini 무료 등급, Groq 무료 등급, OpenRouter `:free` | 한도는 보고된 값(확인 필요). 무료 등급 입력이 학습에 쓰일 수 있어 실제 사용자 데이터는 보내지 않는다 | 시험용만 |

## 4. 다시 넣을 때 시험 방법 (Post-MVP)

1. 시험 자료: 보완 특징 문장 50개 이상(여러 부위 · 칩 밖 표현 포함), 옷 사진 30장 이상(옷 10벌 × 3장, 배경 · 조명을 바꿔서).
2. 기준: JSON 형식 준수율, 칩 정답률, 칩 밖 표현을 버리는 비율, 응답 시간(3초 이내), 호출당 비용, 데이터 보관 조건.
3. 선택: 정답률 차이가 5%p 이내면 싸고 빠른 쪽. 결과(모델 이름 · 버전 · 확인일)는 [references.md](references.md)에 적는다.

## 5. 기각한 안

| 안 | 버린 이유 |
|---|---|
| MVP에서 보완 특징 자유 입력을 LLM으로 해석 (PRD v4 임시 확정, Q-20) | 팀이 LLM 미연결로 정했다. 보완은 칩만 받는다(2026-12) |
| 상황 [기타] 직접 입력 · 7개 칩 안 | 해석 단계가 필요하다. 주된 용도였던 "결혼식 하객"은 [하객·행사] 칩으로 대신한다(2026-12) |
| 비전 LLM API로 옷 속성 태깅 | 옷 사진이 외부로 나간다. 브라우저 분류 + 사용자 확인으로 한다(2026-12) |
| 외부 배경 제거 API | 위와 같다. 영역 찾기는 브라우저 MediaPipe로 한다(2026-12) |
| 대표색을 서버에서 계산 | 사진을 서버로 보내지 않는다. 같은 계산을 브라우저에서 한다(2026-12) |
| 얼굴 · 전신 사진을 외부 AI로 분석 | 동의 문구에 외부 전송 · 국외 이전 · 보관 기간이 늘고 원본 삭제 작업이 필요하다. 분석은 브라우저에서 한다(입혀 보기로 보내는 것은 분석이 아니며 PRD 5-1에서 따로 정했다) |
| LLM으로 추천 · 점수 · 이유 문장 | 결과가 매번 달라 테스트할 수 없고 규칙에 없는 이유를 만들 수 있다 |
| MVP에서 모델 서버(GPU) 운영 | 서버 · 배포 부담이 학생 팀 규모에 맞지 않는다(설계 문서 2.0 B안) |
| 이미지 생성 모델로 2D 아바타 만들기 | 같은 입력에 같은 그림이 나오지 않고 비용이 든다. 2D 아바타는 부품 조립으로 한다. 실사 내 모델은 2D 아바타와 따로 둔다(PRD 5-1). 2026-12-16 확정에서는 2D 아바타를 빼고 실사 내 모델을 아바타로 쓴다. "같은 입력에 같은 그림이 아니다"는 한계는 내 모델 한 장을 저장해 계속 쓰는 것으로 줄인다 |
| 모든 조합 Try-On 착장 | 코디마다 생성 비용 · 시간이 든다. 입혀 보기는 C3에서 고른 코디만 한다(PRD 5-1, 제안) |
| 드레스 코드 사전 · LLM 해석 | 드레스 코드 기능을 뺐다(2026-12-08) |

## 6. 출처 (확인일)

| 출처 | 확인일 |
|---|---|
| 카카오, Kanana-2 경량 모델 4종 공개 https://www.kakaocorp.com/page/detail/12102?lang=ENG , Kanana-2 공개 https://www.kakaocorp.com/page/detail/11918?lang=ENG | 2026-12-05 |
| Hugging Face kakaocorp 모델 목록 https://huggingface.co/kakaocorp , Kanana-2 1.3B 라이선스 https://huggingface.co/kakaocorp/kanana-2-1.3b-instruct/blob/main/LICENSE , 30B-A3B 라이선스 https://huggingface.co/kakaocorp/kanana-2-30b-a3b-instruct-2601/blob/main/LICENSE | 2026-12-05 |
| Kanana Safeguard https://huggingface.co/kakaocorp/kanana-safeguard-8b , Siren https://huggingface.co/kakaocorp/kanana-safeguard-siren-8b , Prompt https://huggingface.co/kakaocorp/kanana-safeguard-prompt-2.1b | 2026-12-05 |
| Kanana-1.5-v 3B https://huggingface.co/kakaocorp/kanana-1.5-v-3b-instruct | 2026-12-05 |
| 오픈 모델 라이선스 정리 (2차 출처) https://intuitionlabs.ai/articles/open-weight-ai-model-licenses | 2026-12-06 |
| 한국어 로컬 모델 정리 (2차 출처, EXAONE · HyperCLOVA X SEED) https://www.promptquorum.com/prompt-bites/best-korean-language-models-local | 2026-12-06 |
| 무료 LLM API 비교 (2차 출처) https://openrouter.ai/blog/tutorials/free-llm-apis-compared/ , https://wetheflywheel.com/en/ai-model-access/free-llm-api-tiers/ | 2026-12-06 |
| MediaPipe Image Segmenter(멀티클래스 셀피, Apache 2.0) https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter , Pose Landmarker https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker , Interactive Segmenter https://developers.google.com/edge/mediapipe/solutions/vision/interactive_segmenter | 2026-12 (아티팩트 "옷장 등록 설계 규칙") |
| Apple MobileCLIP https://github.com/apple/ml-mobileclip (모델별 라이선스 확인 필요), SigLIP 2 https://arxiv.org/abs/2502.14786 | 2026-12 (같은 문서) |
| Wav2Lip https://github.com/Rudrabha/Wav2Lip , LivePortrait https://github.com/KwaiVGI/LivePortrait | 2026-12 (아티팩트 "아바타 · 옷 부품 구현 방식") |
| 상용 LLM API 요금 · 데이터 보관 조건 | 확인 필요 (다시 넣을 때) |
| FASHN API(`model-create` · `tryon-v1.6` · `tryon-max`) 요금 · 데이터 보관(입력 사진은 처리 직후 삭제 · 학습에 안 씀, 결과 주소는 3일 뒤 삭제). 실측은 [virtual-fitting.md](../research/virtual-fitting.md) 2 · 3장 | 2026-12-15 (같은 문서) |

## 7. 이미지 처리 (브라우저 안)

### 7-1. 쓰임

| 작업 | 쓰는 것 | 위치 | 상태 |
|---|---|---|---|
| 얼굴형 · 피부톤 · 퍼스널컬러(참고) · 헤어 · 안경 | MediaPipe Face Landmarker | 브라우저 | 확정 · 구현 초안(안경 판정은 아직 없음) |
| 어깨/골반 비율 · 체격 · 체형 | Pose Landmarker + Image Segmenter + 비율 규칙. 키 · 성별은 추정하지 않는다 | 브라우저 | 확정 · 구현 초안 |
| 사람 수 · 몸 구간(옷 사진) | Pose Landmarker(최대 3명) | 브라우저 | 확정 · 구현 초안 |
| 입은 옷 영역 | 멀티클래스 셀피 분할(배경 · 머리 · 피부 · 옷 · 기타) | 브라우저 | 확정 · 구현 초안 |
| 옷만 있는 사진 배경 | 구현 초안은 가장자리 색을 배경으로 보는 간단한 방법 | 브라우저 | 채택 · 품질 확인 필요 |
| 탭해서 추가 · 직접 자르기 | MediaPipe Interactive Segmenter(Web 가이드 있음) | 브라우저 | 제안 |
| 종류 · 넥라인 · 카라 · 여밈 · 무늬 · 핏 · 소재 | MobileCLIP 계열 제로샷 분류(계획). 지금은 짐작 + 사용자 확인 | 브라우저 | 확인 필요 |
| 대표색 | k-means → LAB 거리, CIEDE2000 | 브라우저 | 확정 |

- 모델 파일은 처음 분석할 때 Google 저장소에서 한 번 받는다. 받기 실패만 자동 재시도 1회.

### 7-2. 데이터 원칙

| 항목 | 결정 | 상태 |
|---|---|---|
| 사진 원본 | 분석이 끝나면 버린다. 옷은 잘라 낸 PNG · 속성 · 대표색만 저장한다. 외부 전송에 동의한 참조 사진도 FASHN에 넘긴 뒤 버린다 | 확정 |
| 입혀 보기 전송 | 외부 전송에 동의한 사진만 5-1 표대로 보낸다. 서버는 FASHN 결과 이미지를 우리 저장소로 복사해 저장한다(내 모델 1장 · 입혀 본 사진). 계정 삭제 · 내 모델 지우기 때 함께 지운다 | 보내는 것 확정 · 보관 제안 (N-01, PRD 9장) |
| 다른 사람 | 여러 명 사진은 탭한 옷만 남기고 나머지는 분석하지 않고 버린다 | 확정 |
| 체형 | 옷 사진 속 체형은 아바타에 쓰지 않는다. Pose 기준점은 옷을 나누는 데만 쓰고 저장하지 않는다 | 확정 |
| 속옷 · 수영복 | 등록 · 저장하지 않는다 | 확정 |
| 안내 문구 | "분석은 이 기기에서만 해요. 만들 때 동의한 사진만 외부 AI에 보내요"(PRD 1-1, 2026-12-18), 옷장 "원본은 바로 지워요". 아티팩트의 "휴대폰 안"은 웹 기준으로 바꿔 쓴다. 입혀 보기에 쓰려면 사진 외부 전송 동의를 따로 받는다. 첫 화면 문구는 "내 사진은 아바타를 만들 때와 입혀 볼 때만 외부 AI로 보내요. 옷 사진은 내 서버에만 저장해요."(2026-12-18 확정) | 확정 · 첫 화면 문구 확정 |

## 8. 미결정

| 항목 | 번호 |
|---|---|
| 브라우저 옷 속성 분류 모델(MobileCLIP 계열) 도입과 라이선스 | Q-25 |
| 분류 · 배경 정확도가 모자랄 때 서버 대안(SigLIP 2 · rembg, 얼굴 블러한 옷 이미지만 보내고 바로 삭제)을 MVP에 둘지 | D-07, D-15 |
| 구매 후보(쇼핑몰 스크린샷) 등록 처리. 구현 초안은 서버 작업(`/jobs`, 가짜 API)으로 태깅한다 | 확인 필요 |
| Post-MVP 보완 자유 입력 · 상황 자유 입력 재도입 | Q-20 |
| 입혀 보기의 남은 항목([더 정확하게], BEST 자동 입히기) | 이슈 #56 C2 · C4 결정 대기 |
| 빠르게 넣은 옷 입혀 보기(우리가 만든 견본 사진) | PRD 부록 B, 구현 검토 |
| 3D 아바타 · 3D 옷 · 직접 운영하는 가상 피팅 모델 | PRD 부록 B, 구현 검토 (v4 FR-52, Q-28) |
