# AI(LLM) 사용 설계

- **최종 수정:** 2026-12-06
- **관련 요구사항:** PRD FR-09, FR-14, FR-22, FR-28, NFR-07, NFR-08, D-04, D-10, D-15
- **합친 이전 기록:** ADR-009, ADR-021 (원문은 커밋 `8d23c59`의 `docs/design/decisions/`)

## 1. 결정

| 항목 | 결정 | 상태 | 핵심 근거 |
|---|---|---|---|
| MVP | **실행 중에 LLM을 쓰지 않는다. 모델 서버를 두지 않는다** | 제안 (D-15) | 필요했던 두 곳(드레스 코드 해석, 댓글 검사)을 사전·금칙어로 시작할 수 있게 됐다. GPU 서버 비용, 라이선스 표시, 지연, 실패 분기가 모두 사라진다 |
| 첫 도입 자리 | Post-MVP에 **드레스 코드 사전이 놓친 표현 해석** 하나 | 제안 | |
| 도입 조건 | 사전이 놓친 비율이 10%를 넘을 때만. 넘지 않으면 사전 보완 | 제안 | |
| 후보 | Kanana-2 3B Instruct(1순위), Qwen3 4B, gpt-oss-20b를 같은 시험으로 비교 | 제안 | 3장 |
| 무료 API | 개발·시험용으로만. 서비스 기본 경로로 쓰지 않는다 | 제안 | 한도·약관이 자주 바뀌고 사용자 입력이 외부로 나간다 |
| 호출 위치 | 백엔드에서만. 모델 서버(Ollama, vLLM 등 OpenAI 호환 API)를 Spring Boot가 호출 | 확정 | 키와 내부 주소를 브라우저에 노출하지 않는다(NFR-07) |
| 얼굴 사진 | LLM·VLM에 보내지 않는다. MVP는 사진 자체를 받지 않는다 | 확정 | 개인정보 위험만 커진다 |
| 실패 시 | 추천은 멈추지 않는다. 드레스 코드 → 키워드 사전, 이유 문장 → 템플릿, 댓글 → 금칙어 | 확정 | |

## 2. 쓰임별 판단

| 쓰임 | LLM 필요 | MVP | Post-MVP |
|---|---|---|---|
| 추천 핏 고르기·점수 | 아니요. 규칙 기반 | 규칙 | 규칙 |
| 얼굴형 판별 | 아니요 | 하지 않음(사진을 받지 않고 직접 선택) | 사진 판별을 넣으면 브라우저 얼굴 특징점 + 비율 계산 |
| 드레스 코드 해석 | 사전이 놓친 표현에만 | 키워드 사전 ([recommendation.md](recommendation.md) 4장) | 3장 후보 중 선택 |
| 추천 이유 문장 | 아니요 | 규칙별 문구 템플릿 | 문장이 딱딱하다는 피드백이 있을 때만 다듬기 |
| 나의 코디 키워드 카드 | 아니요 | — | 템플릿 |
| 방문자 댓글 검사 (댓글 자체가 Post-MVP, 2026-12-06) | 분류 모델이면 좋음 | 댓글을 다시 넣을 때: 금칙어 + 요청 횟수 제한 + 소유자 삭제 | Kanana Safeguard 8B / Siren 8B (GPU 필요) |
| 의상 속성 태깅 | 선택 (VLM) | 사람이 직접 입력 (약 30모양) | 의상이 많아지면 VLM 초안 + 사람 검수 |
| 닮은 얼굴 생성 | 이미지 생성 모델 | 제외 | [avatar.md](avatar.md) |

## 3. 후보 모델 (확인일 2026-12-06)

채택 전에 각 모델 카드의 LICENSE 파일을 다시 확인한다. "확인 필요"는 1차 출처로 확인하지 못한 항목이다.

### 3-1. 직접 띄우는 오픈 모델

| 모델 | 크기 | 라이선스 | 한국어 | 메모 |
|---|---|---|---|---|
| **Kanana-2 1.3B / 3B Instruct** (카카오) | 1.3B, 3B | Kanana Open License. 자체 서비스 상업 이용 가능, **"Powered by Kanana" 표시와 Notice 파일 필요**. API 재판매 등은 별도 | 한국어 특화 | CPU로도 돌릴 만큼 작다. 32K 문맥. 짧은 한국어 입력에 1순위 |
| Qwen3 소형 (알리바바) | 0.6B~8B 등 | 대부분 Apache 2.0 (모델별 확인) | 다국어. 한국어 직접 시험 필요 | 표시 의무 없음. JSON 출력·도구 호출 지원. 지금까지의 임시 선택 |
| gpt-oss-20b (OpenAI) | 약 21B MoE | Apache 2.0 | 다국어 | 품질 상한 기준선. 16GB 메모리급에서 돌릴 수 있다고 알려짐(확인 필요) |
| Kanana-2 30B-A3B Instruct | 30B(활성 3B) | Kanana License Agreement (월 활성 1천만 명 초과 시 별도) | 한국어 강함 | 메모리 부담이 커서 학생 팀 서버에 부적합 |
| EXAONE (LG AI연구원) | 여러 크기 | 자체 라이선스. 비상업(연구·개인) 용도로 알려짐 (확인 필요) | 한국어 강함 | 상업 이용 계획이 없을 때만 후보 |
| HyperCLOVA X SEED (네이버) | 소형~14B 등 | 자체 라이선스 (상업 조건 확인 필요) | 한국어 특화 | |
| Gemma 계열 (구글) | 소형 다수 | Gemma 이용 약관 | 다국어 | 약관이 Apache보다 복잡 |
| Kanana Safeguard 8B / Siren 8B / Prompt 2.1B | 8B, 8B, 2.1B | Hugging Face 표기 Apache 2.0 (LICENSE 파일 미확인) | 한국어 유해성·개인정보·프롬프트 공격 분류 | 댓글 검사 전용. `<SAFE>` / `<UNSAFE-…>` 한 토큰 출력 |
| Kanana-1.5-v 3B Instruct | 약 3.7B | 확인 필요 | 이미지+텍스트 | 의상 속성 태깅 후보. 품질은 시험 필요 |

### 3-2. 무료 API (개발·시험용)

| 제공처 | 무료 조건 (보고된 값, 확인 필요) | 주의 |
|---|---|---|
| Google Gemini API 무료 등급 | 프로젝트별 한도(AI Studio에서 확인) | 무료 등급 입력이 제품 개선에 쓰일 수 있다고 보고됨. 댓글처럼 사용자가 쓴 글은 보내지 않는다 |
| Groq 무료 등급 | 모델별 한도. 예: gpt-oss-120b 분당 30회·일 1,000회 | 서버 없이 3-1의 오픈 모델을 빠르게 시험할 수 있다 |
| OpenRouter `:free` 모델 | 분당 20회·일 50회 수준 | 여러 모델을 한 키로 비교. 서비스용으로는 부족 |

## 4. Post-MVP 선택 방법

1. **시험 자료:** 운영 중 `SESSION.dress_code_parsed`에 쌓인 "반영하지 못한 표현" 30개 이상.
2. **후보:** Kanana-2 3B, Qwen3 4B, gpt-oss-20b. 무료 API로 먼저 시험하고 남은 후보만 직접 띄운다.
3. **기준:** JSON 형식 지킴 비율, 격식·색 추출 정확도, 부정 표현 처리, 응답 시간(CPU 서버 2초 이내 목표), 메모리.
4. **선택 규칙:** 정확도 차이 5%p 이내면 작은 모델. 표시 의무(Kanana)는 감점하지 않는다(화면 한 줄).
5. JSON 형식을 강제(스키마 지정 출력)하고, 실패하면 키워드 사전 결과를 쓴다.
6. 모델 이름·버전·라이선스 확인일을 [references.md](references.md)에 적는다.

## 5. 기각한 안

| 안 | 버린 이유 |
|---|---|
| Qwen 하나로 모든 곳에 | 추천·얼굴형 판별은 LLM이 필요 없고, 댓글 검사는 범용 생성 모델보다 분류 전용 모델이 맞다 |
| MVP부터 LLM으로 드레스 코드 해석 | 입력이 짧고 뽑을 것이 격식·색 두 가지라 사전으로 충분하다. 사전은 같은 결과를 내고 입력 즉시 미리보기가 된다 |
| MVP부터 Kanana Safeguard로 댓글 검사 | 8B 모델 두 개는 GPU가 필요하다. 친구끼리 쓰는 규모에서는 금칙어 + 소유자 삭제로 시작한다 |
| 외부 상용 API를 기본 경로로 | 사용자 입력이 외부로 나가고 호출당 비용이 생긴다. 자체 호스팅이 기본 |
| LLM으로 추천 이유 문장 생성 | 규칙에 없는 이유를 만들 위험(환각). 템플릿이면 비용·지연이 없다 |

## 6. 출처 (확인일)

| 출처 | 확인일 |
|---|---|
| 카카오, Kanana-2 경량 모델 4종 공개 https://www.kakaocorp.com/page/detail/12102?lang=ENG , Kanana-2 공개 https://www.kakaocorp.com/page/detail/11918?lang=ENG | 2026-12-05 |
| Hugging Face kakaocorp 모델 목록 https://huggingface.co/kakaocorp , Kanana-2 1.3B 라이선스 https://huggingface.co/kakaocorp/kanana-2-1.3b-instruct/blob/main/LICENSE , 30B-A3B 라이선스 https://huggingface.co/kakaocorp/kanana-2-30b-a3b-instruct-2601/blob/main/LICENSE | 2026-12-05 |
| Kanana Safeguard https://huggingface.co/kakaocorp/kanana-safeguard-8b , Siren https://huggingface.co/kakaocorp/kanana-safeguard-siren-8b , Prompt https://huggingface.co/kakaocorp/kanana-safeguard-prompt-2.1b | 2026-12-05 |
| Kanana-1.5-v 3B https://huggingface.co/kakaocorp/kanana-1.5-v-3b-instruct | 2026-12-05 |
| 오픈 모델 라이선스 정리 (2차 출처) https://intuitionlabs.ai/articles/open-weight-ai-model-licenses | 2026-12-06 |
| 한국어 로컬 모델 정리 (2차 출처, EXAONE·HyperCLOVA X SEED) https://www.promptquorum.com/prompt-bites/best-korean-language-models-local | 2026-12-06 |
| 무료 LLM API 비교 (2차 출처) https://openrouter.ai/blog/tutorials/free-llm-apis-compared/ , https://wetheflywheel.com/en/ai-model-access/free-llm-api-tiers/ | 2026-12-06 |
