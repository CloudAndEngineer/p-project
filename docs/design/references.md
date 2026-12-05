# 참고 출처

외부 API와 기준 규칙의 출처를 모은다. 요금·한도·제공 범위는 바뀔 수 있으므로 확인일을 적는다.

## 1. 외부 API (확인일 2026-12-05)

| 서비스 | 용도 | 공식 문서 | 메모 |
|---|---|---|---|
| OpenWeather | 사용 안 함 (ADR-002에서 Open-Meteo로 대체) | https://openweathermap.org/forecast5 , 요금 https://openweathermap.org/price | 무료 플랜은 5일·3시간 예보. 과거 데이터는 유료. API 키 필요 |
| NASA POWER | **폴백 전용.** Open-Meteo 실패 시 과거 날짜만 호출 (ADR-002 7장) | 일별 API https://power.larc.nasa.gov/docs/services/api/temporal/daily/ , FAQ https://power.larc.nasa.gov/docs/faqs/data/ , 평년값 https://power.larc.nasa.gov/docs/services/api/temporal/climatology/ | 기상 데이터 지연 2~3일. 일 최고·최저 파라미터명(`T2M_MAX`, `T2M_MIN`)은 파라미터 사전에서 확인 필요. 예보 없음. 감사 문구 요청 여부 확인 필요 |
| Open-Meteo | **채택.** 날씨 단일 출처 (ADR-002) | 예보 https://open-meteo.com/en/docs , 과거 https://open-meteo.com/en/docs/historical-weather-api , 이용 조건 https://open-meteo.com/en/terms | 예보 최대 16일, 과거 1940년~. 비상업 무료, CC BY 4.0 출처 표기 필요 |

## 2. 응답 시간 기준 (ADR-005)

| 내용 | 출처 |
|---|---|
| 응답 시간 한계 0.1초·1초·10초 | Nielsen Norman Group, Response Times: The 3 Important Limits — https://www.nngroup.com/articles/response-times-3-important-limits/ |
| 입력에 대한 응답 100ms 목표 (RAIL 모델) | web.dev — https://web.dev/articles/rail |
| INP 기준: 200ms 이하 좋음, 500ms 초과 나쁨 | web.dev — https://web.dev/articles/inp |

## 3. 기준 규칙

| 규칙 | 사용 위치 | 출처 | 상태 |
|---|---|---|---|
| 일평균기온 20℃ 이상 여름, 5℃ 미만 겨울, 그 사이는 월로 봄·가을 구분 | FR-13 | 기상청의 기후학적 계절 구분(일평균기온 5℃·20℃ 기준)을 참고한 것으로 보임. ERD.drawio의 SEASON_CLIMATE_RULE에도 "기상청 기후통계지침 기준" 메모가 있음 | 공식 문서 링크 확인 필요. 기상청 기준은 "5℃ 이상으로 올라간 뒤 다시 떨어지지 않는 첫날"처럼 기간으로 정의되므로, 하루 기온만 보는 FR-13 규칙은 이를 단순화한 것임을 명시해야 함 |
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
| 시스템 구성도 | `docs/diagrams/system-component.mermaid` |
| ERD (v1 이전 설계) | `docs/ERD.drawio` |
