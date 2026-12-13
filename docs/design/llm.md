# AI(LLM·이미지 AI) 사용 설계

- **최종 수정:** 2026-12-12
- **기준:** PRD v5 · 설계 문서 기준 (2026-12-12). 요구사항은 [PRD v5](../PRD_v5.html). 구조는 [fit-me-mvp.design.md](../02-design/features/fit-me-mvp.design.md)(아직 PRD v4 기준, ERD 브랜치에서 v5로 다시 씀)를 따르지만, 설계 문서 2.1-2 · 2.3-4 · 4.2(`/api/interpretations/concerns`)는 아직 v4(LLM 사용) 기준이라 갱신 필요
- **관련 요구사항 (PRD v4 번호):** FR-28, FR-37, FR-38, FR-46, FR-52, NFR-01, NFR-07, NFR-15, D-07, D-15, Q-20, Q-25, Q-28
- **합친 이전 기록:** ADR-009, ADR-021 (원문은 커밋 `8d23c59`의 `docs/design/decisions/`)
- **이 문서가 다루는 것:** 무엇에 AI를 쓰고 쓰지 않는지와 그 이유. 사진 분석 입력 정의는 [avatar.md](avatar.md), 옷장 등록 흐름은 [wardrobe.md](wardrobe.md), 구조 이유는 [architecture.md](architecture.md)

## 1. 결정

| 항목 | 결정 | 상태 | 핵심 근거 |
|---|---|---|---|
| LLM | **MVP에 LLM을 연결하지 않는다.** 텍스트 LLM · 비전 LLM 모두 | 확정 (팀 결정, 2026-12) | 같은 입력에 같은 결과가 나와 테스트할 수 있다. 외부 전송 동의 · 국외 이전 고지 · 비용이 없다 |
| 외부 이미지 AI | **MVP에 없다.** 배경 제거 · 속성 분류를 외부 API나 서버 모델에 보내지 않는다 | 확정 (팀 결정) | 사진은 선택이고 저장하지 않는다. 분석은 기기 안에서 끝난다 |
| 사진 분석 | **브라우저 안(사용자 기기)에서 MediaPipe**(`@mediapipe/tasks-vision`)만. 얼굴: Face Landmarker. 전신: Pose Landmarker + Image Segmenter + 비율 규칙. 옷: Pose Landmarker + 멀티클래스 셀피 분할 | 확정 | 특징점 · 분할 모델이지 LLM이 아니다. 사진은 서버로 보내지 않는다. 화면 배지는 "AI 분석"이 아니라 "사진 분석" |
| 상황 입력 | 칩 6개(일상 · 데이트·소개팅 · 발표·면접 · 여행·축제 · 운동 · 하객·행사)를 표로 규칙에 잇는다. [기타] · 자유 입력 없음 | 확정 | 자유 입력은 해석 단계(키워드 사전이나 LLM)가 필요하다 |
| 보완 입력 | 칩만. 자유 텍스트(FR-46)는 MVP에서 뺀다 | 확정 | 자유 텍스트는 해석에 LLM이 필요하다 |
| 추천 · 점수 · 이유 | 규칙과 정해 둔 문구만([recommendation.md](recommendation.md)) | 확정 | 규칙에 없는 이유를 만들 위험이 없다 |
| 대표색 | 브라우저에서 마스크 안 픽셀 k-means → LAB 거리로 가장 가까운 칸 | 확정 | 픽셀 계산이 정확하고 같은 결과가 나온다 |
| 실패 처리 | 사진 분석이 늦거나 실패하면 [다시 시도] [사진 없이 계속]. 옷 속성은 사용자가 확인 · 수정한다 | 확정 | AI 없이도 끝까지 갈 수 있다. 시간 기준은 [avatar.md](avatar.md) |
| 나중에 LLM · 서버 분석을 넣을 때 | 별도 결정으로 다룬다. "기기 안에서 분석" 문구, 개인정보 수집 · 이용 동의(보관 기간 · 삭제 시점), 해외 LLM이면 국외 이전 고지, 시간 기준을 모두 다시 정한다 | 확정 (원칙) | 아티팩트 "아바타 생성 설계 근거" 5장 |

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
| 아바타 이미지 생성 · "AI로 더 닮게" | 없음(부품 조립) | 보류. 얼굴 사진 서버 전송 예외 · 동의 문구를 먼저 정해야 한다 |
| 실사 가상 피팅(VTON) · 3D | 없음 | 구현 검토(2026-12 교수님 피드백). 확인할 점은 [architecture.md](architecture.md) 1-1 |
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
| 얼굴 · 전신 사진을 외부 AI로 분석 | 동의 문구에 외부 전송 · 국외 이전 · 보관 기간이 늘고 원본 삭제 작업이 필요하다 |
| LLM으로 추천 · 점수 · 이유 문장 | 결과가 매번 달라 테스트할 수 없고 규칙에 없는 이유를 만들 수 있다 |
| MVP에서 모델 서버(GPU) 운영 | 서버 · 배포 부담이 학생 팀 규모에 맞지 않는다(설계 문서 2.0 B안) |
| 이미지 생성 모델로 아바타 만들기 | 같은 입력에 같은 그림이 나오지 않고 비용이 든다. 부품 조립으로 한다 |
| 모든 조합 Try-On 착장 | 코디마다 생성 비용 · 시간이 든다. 실사 가상 피팅 자체는 구현 검토 |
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
| 상용 API 요금 · 데이터 보관 조건 | 확인 필요 (다시 넣을 때) |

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
| 사진 원본 | 분석이 끝나면 버린다. 옷은 잘라 낸 PNG · 속성 · 대표색만 저장한다 | 확정 |
| 다른 사람 | 여러 명 사진은 탭한 옷만 남기고 나머지는 분석하지 않고 버린다 | 확정 |
| 체형 | 옷 사진 속 체형은 아바타에 쓰지 않는다. Pose 기준점은 옷을 나누는 데만 쓰고 저장하지 않는다 | 확정 |
| 속옷 · 수영복 | 등록 · 저장하지 않는다 | 확정 |
| 안내 문구 | "사진은 기기 안에서만 분석하고 저장하지 않아요", 옷장 "원본은 바로 지워요". 아티팩트의 "휴대폰 안"은 웹 기준으로 바꿔 쓴다 | 확정 · 문구 확인 필요 |

## 8. 미결정

| 항목 | 번호 |
|---|---|
| 브라우저 옷 속성 분류 모델(MobileCLIP 계열) 도입과 라이선스 | Q-25 |
| 분류 · 배경 정확도가 모자랄 때 서버 대안(SigLIP 2 · rembg, 얼굴 블러한 옷 이미지만 보내고 바로 삭제)을 MVP에 둘지 | D-07, D-15 |
| 구매 후보(쇼핑몰 스크린샷) 등록 처리. 구현 초안은 서버 작업(`/jobs`, 가짜 API)으로 태깅한다 | 확인 필요 |
| Post-MVP 보완 자유 입력 · 상황 자유 입력 재도입 | Q-20 |
| 실사 가상 피팅 · 3D | FR-52, Q-28, 구현 검토 |
