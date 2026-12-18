# 참고 출처

외부 API와 기준 규칙의 출처를 모은다. 요금·한도·제공 범위는 바뀔 수 있으므로 확인일을 적는다.

## 1. 외부 API (확인일 2026-12-05)

| 서비스 | 용도 | 공식 문서 | 메모 |
|---|---|---|---|
| OpenWeather | 사용 안 함 (weather.md에서 Open-Meteo로 대체) | https://openweathermap.org/forecast5 , 요금 https://openweathermap.org/price | 무료 플랜은 5일·3시간 예보. 과거 데이터는 유료. API 키 필요 |
| NASA POWER | 사용 안 함 (2026-12-06, 과거 날짜를 사용자 기능에서 빼며 폴백 삭제. weather.md) | 일별 API https://power.larc.nasa.gov/docs/services/api/temporal/daily/ , FAQ https://power.larc.nasa.gov/docs/faqs/data/ , 평년값 https://power.larc.nasa.gov/docs/services/api/temporal/climatology/ | 기상 데이터 지연 2~3일. 일 최고·최저 파라미터명(`T2M_MAX`, `T2M_MIN`)은 파라미터 사전에서 확인 필요. 예보 없음. 감사 문구 요청 여부 확인 필요 |
| FASHN API | **채택 (2026-12-15, PRD 5-1).** 실사 내 모델(`model-create`) · 입혀 보기(`tryon-v1.6` · `tryon-max`)에만. 엔진 배분은 제안 | 출처 · 실측은 `docs/research/virtual-fitting.md` 2장(확인일 2026-12-15) | 크레딧 선불. 사람 모델 1~4크레딧, 입혀 보기 1~2크레딧. 결과 주소는 3일 뒤 지워져 우리 저장소로 복사. 입력 사진은 처리 직후 지우고 학습에 쓰지 않는다(요청 기록은 남음, PRD 9장) |
| Open-Meteo | **채택.** 날씨 단일 출처 (weather.md) | 예보 https://open-meteo.com/en/docs , 과거 https://open-meteo.com/en/docs/historical-weather-api , 이용 조건 https://open-meteo.com/en/terms | 예보 최대 16일, 과거 1940년~. 비상업 무료, CC BY 4.0 출처 표기 필요. 날짜는 +1년까지 받고, D+15 이후는 과거 자료 API로 구한 직전 10년 일평균(평년값)을 쓴다(PRD v5, 2026-12-15) |

### AI 모델 (llm.md, 확인일 2026-12-05)

MVP는 LLM을 쓰지 않는다(PRD v5 5장). 아래는 구현 검토(PRD 부록 B) 때 볼 후보다.

| 모델 | 용도 후보 | 출처 | 라이선스 |
|---|---|---|---|
| Kanana-2 1.3B / 3B Instruct | 텍스트 해석(보완 특징) 자체 호스팅 후보. 드레스 코드 해석은 v4에서 범위 제외 | https://huggingface.co/kakaocorp , https://www.kakaocorp.com/page/detail/12102?lang=ENG | Kanana Open License. 자체 서비스 운영은 상업 이용 가능, "Powered by Kanana" 표시·Notice 파일 필요 |
| Kanana Safeguard 8B / Siren 8B / Prompt 2.1B | 댓글 검사 (댓글 Post-MVP) | https://huggingface.co/kakaocorp/kanana-safeguard-8b | Hugging Face 표기 Apache 2.0 (LICENSE 파일 미확인) |
| Kanana-1.5-v 3B Instruct | 옷 속성 태깅(FR-38) 자체 호스팅 후보 | https://huggingface.co/kakaocorp/kanana-1.5-v-3b-instruct | 확인 필요 |
| Qwen3 계열 | 텍스트 해석 비교 대상 | 각 모델 카드 | 대부분 Apache 2.0, 크기별 확인 필요 |

### 브라우저 라이브러리 (설계 문서 2.1-1, 제안 · 검증 후 확정)

| 라이브러리 | 용도 | 공식 문서 | 메모 |
|---|---|---|---|
| MediaPipe Tasks Vision (Face Landmarker, Pose Landmarker, Image Segmenter) | 얼굴·전신 사진이 쓸 수 있는지 브라우저에서 확인(값은 고르지 않음, 2026-12-18), 옷 사진에서 옷 찾기 | https://ai.google.dev/edge/mediapipe/solutions/guide | Apache 2.0(모델 카드 확인, PRD v5 9장). 모델 파일 크기·휴대폰 속도 확인 필요(PRD v5 10-2 M0) |
| PixiJS v8 (`MeshPlane`) | 부품 조립 아바타와 의상 템플릿 2D 메시 변형(FR-45, FR-53). 메시 렌더러 후보(PRD v5 8-1) | https://pixijs.com | 라이선스(MIT로 알려짐)와 메시 API 확인 필요(PRD v5 10-2 M0) |

## 2. 응답 시간 기준 (result-sharing.md)

| 내용 | 출처 |
|---|---|
| 응답 시간 한계 0.1초·1초·10초 | Nielsen Norman Group, Response Times: The 3 Important Limits — https://www.nngroup.com/articles/response-times-3-important-limits/ |
| 입력에 대한 응답 100ms 목표 (RAIL 모델) | web.dev — https://web.dev/articles/rail |
| INP 기준: 200ms 이하 좋음, 500ms 초과 나쁨 | web.dev — https://web.dev/articles/inp |

## 3. 기준 규칙

| 규칙 | 사용 위치 | 출처 | 상태 |
|---|---|---|---|
| 일평균기온 20℃ 이상 여름, 5℃ 미만 겨울, 그 사이는 월로 봄·가을 구분 | FR-13 | 기상청 보도자료 「신(新)기후평년값이 보여준 기후변화」(2021-03-25, 국가기후데이터센터) 붙임 2 "계절 시작의 정의" — https://www.kma.go.kr/kma/flexer/html/press/2021/03/25/ATC202103250932093_863521e7-fd31-4f26-bfce-04a9e14ffb33.hwp.files/Sections1.html . 같은 정의가 보도자료 「봄꽃 빨리 피고, 매미 울음도 일찍 들려」(2021-09-14)에도 있음 — https://www.kma.go.kr/kma/flexer/html/press/2021/09/14/ATC202109141250291_c31c7967-f978-4b12-b9e1-c6cbd3f9f51c.hwp.files/Sections1.html | **링크 확인함 (2026-12-05).** 기상청 정의는 봄·여름은 일평균기온이 5℃·20℃ 이상으로 올라간 뒤 다시 떨어지지 않는 첫날, 가을·겨울은 20℃·5℃ 미만으로 떨어진 뒤 다시 올라가지 않는 첫날이다. 이는 여러 해 평년값으로 계산한 **기후학적 계절 시작일**이고, 하루를 분류하는 규칙이 아니다. FR-13은 같은 기준 온도(5℃·20℃)를 빌려 **하루 기온으로 판정하도록 단순화한 팀 규칙**이며, 5~20℃ 구간의 봄·가을 구분(1~6월/7~12월)은 기상청 기준에 없는 팀 정의다. 기상청 문서의 9일 이동평균 설명은 위 두 보도자료에서 확인되지 않았다(「계절관측지침」 PDF는 접속 실패로 미확인) |
| 일평균기온 = (최고기온 + 최저기온) ÷ 2 | FR-13 | 팀 정의 | 단순화 규칙임을 명시 |

## 4. 스타일링 참고 (PR #5 초안에서 사용, 미병합)

| 내용 | 출처 |
|---|---|
| 골격별 실루엣·소재 기준 (스트레이트) | https://onulfit.com/guide/straight-styling |
| 골격별 실루엣·소재 기준 (웨이브) | https://onulfit.com/guide/wave-styling |
| 골격별 실루엣·소재 기준 (내추럴) | https://onulfit.com/guide/natural-styling |
| 퍼스널컬러별 배색 | https://you-color.co.kr/guide-personal-color.html#all |

공식 기관 자료가 아닌 민간 스타일링 가이드다. 추천 규칙의 근거로 쓸 때는 이 점을 PRD와 발표 자료에 밝힌다.

## 5. 내부 자료

| 자료 | 위치 |
|---|---|
| 사용자 인터뷰 질문지 | `docs/survey.md` |
| 시스템·컴포넌트·배포 구성도 | `docs/02-design/features/fit-me-mvp.design.md` 2.2, PRD v5 8-2와 같은 그림 `docs/diagrams/system-component_v2.mermaid` |
| 가상 피팅 조사 · 실측 | `docs/research/virtual-fitting.md` |
| ERD | `docs/02-design/features/fit-me-mvp.design.md` 3.1 |

## 5. 법령 · 외부 약관 (확인일 2026-12-18)

사진 동의 문구와 처리방침의 법적 근거. 조문 본문은 국가법령정보센터 페이지에서 직접 읽었다(시행 2026. 9. 11., 법률 제21445호, 2026. 3. 10. 일부개정).

| 출처 | 확인한 내용 | 링크 |
|---|---|---|
| 개인정보 보호법 제15조 ①-1 · ② | 동의로 수집 · 이용할 때 목적 · 항목 · 보유 기간 · 거부 불이익을 미리 알린다 | https://www.law.go.kr/법령/개인정보보호법/제15조 |
| 개인정보 보호법 제22조 ① · ⑤ | 동의 사항은 구분해 각각 받는다. 선택 동의를 하지 않았다고 서비스 제공을 거부하지 못한다 | https://www.law.go.kr/법령/개인정보보호법/제22조 |
| 개인정보 보호법 제28조의8 ① · ② · ③ | 국외 이전은 별도 동의(①-1)나 계약 이행 위탁 공개(①-3)로 할 수 있다. 별도 동의 때는 이전 항목 · 국가 · 시기 · 방법, 받는 자, 목적 · 보유 기간, 거부 방법 · 효과를 미리 알린다. 항목이 바뀌면 다시 알리고 받는다 | https://www.law.go.kr/법령/개인정보보호법/제28조의8 |
| FASHN 개인정보 처리방침 | FASHN LTD가 통제자로 처리하는 정보(계정 · 결제 · 지원 등). 국제 이전은 영국 · EU · 미국 · 영국 기준 적정성 · 표준계약 조항으로 안내. 고객 콘텐츠는 DPA가 적용 | https://fashn.ai/legal/privacy-policy (확인 2026-12-18, 최종 갱신 2026-08-07) |
| FASHN DPA (데이터 처리 부속서) | 고객이 통제자, FASHN이 수탁자(1.2). 고객 지시에 따라서만 처리. 학습 사용 금지. 삭제 요청 절차. 하위 처리업체 15일 사전 고지 | https://fashn.ai/legal/dpa (확인 2026-12-18, 최종 갱신 2026-08-07) |
| FASHN 하위 처리업체 목록 | 처리 업체 9곳과 위치: 미국 · 영국 · EU · 싱가포르 · 말레이시아 · 인도네시아 · 글로벌 | https://fashn.ai/legal/subprocessors (확인 2026-12-18) |

확인하지 못한 것: FASHN 업로드 사진의 보관 기간(약관에 없음), 법무 검토 의견. 제26조(업무 위탁)는 이번에 읽지 않았다.
