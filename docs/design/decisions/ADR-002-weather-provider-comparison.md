# ADR-002: 기본 날씨 API 비교 — OpenWeather vs Open-Meteo

- **상태:** 채택 (2026-12-05). 상업적 이용 여부는 미정. NASA POWER 폴백 추가(7장)
- **작성일:** 2026-12-05
- **관련 요구사항:** FR-11, FR-12, FR-13, NFR-07, PRD D-05, ADR-001

## 1. 배경

OpenWeather를 기본 날씨 API로 정했지만, 다른 선택지와 비교한 기록이 없다. 무료로 과거와 예보를 함께 주는 Open-Meteo와 비교한다. 이 서비스가 날씨에서 필요한 값은 **날짜·지역별 일 최고·최저기온**뿐이다(FR-13 계절 판정).

## 2. 비교 (확인일 2026-12-05)

| 기준 | OpenWeather (무료 플랜) | Open-Meteo (무료, 비상업) |
|---|---|---|
| API 키 | 필요 | 비상업 무료 이용은 불필요 |
| 예보 범위 | 5일, 3시간 간격 | 최대 16일 (`forecast_days` 0~16) |
| 과거 데이터 | 무료 플랜에 없음 (유료 상품) | 예보 API의 `past_days` 최대 92일, 과거 API는 1940년~ (ERA5, 약 5일 지연. ECMWF IFS 기반은 2017년~, 지연 없음) |
| 일 최고·최저기온 | 5일 예보는 3시간 값에서 직접 계산 | `temperature_2m_max`, `temperature_2m_min` 일별 값 제공 |
| 호출 한도 | 분당 60회, 월 1,000,000회 | 일 10,000회 미만, 시간당 5,000회, 분당 600회 |
| 상업적 이용 | 무료 플랜 조건 확인 필요 | 무료 API는 비상업만. 상업용은 유료 |
| 라이선스·표기 | 확인 필요 | CC BY 4.0, 출처 표기 필요 |
| 이 서비스에 필요한 출처 수 | 과거용으로 NASA POWER가 추가로 필요 | 하나로 과거~16일 후까지 처리 가능 |

## 3. 검토

### Open-Meteo가 유리한 점
- 과거와 예보를 한 API로 받는다. ADR-001의 날짜별 분기, NASA POWER 연동, 최근 2~3일 공백 문제가 줄어든다.
- 예보가 16일이라 "2주 뒤 약속"을 지원할 수 있다(현재 FR-11은 +5일까지).
- 일 최고·최저를 직접 주므로 3시간 값에서 계산하는 오차가 없다.
- API 키가 없어 키 관리(NFR-07) 부담이 줄어든다.

### Open-Meteo의 위험
- 무료 API는 **비상업 용도**만 허용한다. 졸업·수업 프로젝트로는 문제없지만, 서비스화하면 유료 전환이 필요하다.
- 출처 하나에 의존하면 장애 시 대체 출처가 없다. 필요하면 NASA POWER(과거)를 대체용으로 남길 수 있다.
- CC BY 4.0이라 화면에 출처 표기를 넣어야 한다.

### OpenWeather를 유지할 이유
- 이미 정한 선택이라 변경 비용이 없다(아직 구현 전이라면 비용은 작다).
- 날씨 상태(맑음·비 등)·체감온도 등 추가 정보가 필요해지면 활용 범위가 넓다. 다만 현재 요구사항은 기온만 쓴다.

## 4. 결정 방법 (제안)

1. 서울·부산·강릉 등 3개 지역, 과거 날짜 3개와 미래 날짜 3개로 두 API를 호출해 본다.
2. 일 최고·최저기온과 계절 판정 결과를 비교하고, 연동 코드 양과 실패 처리 분기를 비교한다.
3. 결과를 이 문서에 적고 상태를 "채택" 또는 "기각"으로 바꾼다.

**현재 의견:** 요구사항이 기온뿐이고 과거·미래를 모두 다뤄야 하므로 Open-Meteo를 기본으로 두는 쪽이 단순하다. 단, 위 비교 실험 전까지는 확정하지 않는다.

## 5. 영향

- Open-Meteo 채택 시: FR-12를 단일 출처 + 재시도로 단순화하고, FR-11 날짜 상한을 늘릴지 결정한다. 9장 시스템 구조도의 외부 API를 바꾸고 ADR-001을 "대체됨"으로 바꾼다. 화면에 출처 표기를 추가한다.
- OpenWeather 유지 시: ADR-001의 검토 사항(분기 구조, 최근 공백)을 PRD에 반영한다.

## 6. 결정 (2026-12-05)

Open-Meteo를 날씨 데이터의 단일 출처로 쓴다. NASA POWER와 OpenWeather는 쓰지 않는다. 4장의 비교 실험은 하지 않고 결정했으며, 구현 초기에 같은 방법으로 값을 확인한다.

| 날짜 구간 | 사용 API | 받는 값 |
|---|---|---|
| 오늘 −92일 ~ 오늘 +16일 | 예보 API (`past_days` 최대 92, `forecast_days` 최대 16) | `temperature_2m_max`, `temperature_2m_min` (일별) |
| 그보다 이전 (1940년~) | 과거 기상 API (ERA5) | 같은 변수 |
| 조회 실패·값 없음 | 추천 보류, 재시도 안내 | — |

- 최근 날짜를 예보 API로 받으므로, ERA5의 약 5일 지연과 ADR-001의 "최근 2~3일 공백" 문제가 생기지 않는다.
- **상업적 이용은 미정이다.** 지금은 비상업 무료 조건으로 쓴다. 상업 이용으로 결정되면 유료 요금제(API 키 발급)로 바꾸고, 그때 NFR-07(키 보호)이 실제로 적용된다.
- CC BY 4.0에 따라 날씨를 보여 주는 화면에 출처를 표기한다(PRD NFR-09).
- ~~대체 출처가 없으므로, 장애가 잦으면 과거 날짜용으로 NASA POWER를 다시 검토한다.~~ → 7장에서 NASA POWER를 과거 날짜 폴백으로 추가했다.
- FR-11의 날짜 상한을 +5일에서 +16일로 늘릴지는 PRD D-05에서 정한다.

## 출처 (확인일 2026-12-05)

- OpenWeather 요금: https://openweathermap.org/price
- OpenWeather 5일 예보: https://openweathermap.org/forecast5
- Open-Meteo 예보 API: https://open-meteo.com/en/docs
- Open-Meteo 과거 API: https://open-meteo.com/en/docs/historical-weather-api
- Open-Meteo 이용 조건: https://open-meteo.com/en/terms
- NASA POWER 일별 API: https://power.larc.nasa.gov/docs/services/api/temporal/daily/

## 7. 변경: NASA POWER를 폴백으로 추가 (2026-12-05)

6장의 "NASA POWER는 쓰지 않는다"를 바꾼다. Open-Meteo는 계속 기본 출처이고, NASA POWER는 **Open-Meteo 조회가 실패했을 때만** 호출한다.

| 상황 | 동작 |
|---|---|
| Open-Meteo 정상 응답 | NASA POWER를 호출하지 않는다 |
| Open-Meteo 실패·값 없음, 날짜가 오늘 이전 | NASA POWER 일별 API를 한 번 호출 (`T2M_MAX`, `T2M_MIN`) |
| Open-Meteo 실패·값 없음, 날짜가 오늘 또는 미래 | NASA POWER는 예보가 없으므로 호출하지 않고 재시도 안내 |
| NASA POWER도 실패·값 없음 | 추천 보류, 재시도 안내 |

### 검토
- **폴백이 덮는 범위는 과거 날짜뿐이다.** "약속을 앞둔 날"처럼 미래 날짜가 주 사용 사례라면, 폴백이 있어도 장애 때 추천이 멈추는 경우가 대부분이다. 폴백의 실익은 크지 않다는 점을 알고 둔다.
- NASA POWER는 1981년부터 제공하고 2~3일 지연이 있다. FR-11 하한(1981-01-01)과 맞는다. 최근 2~3일은 NASA POWER에도 값이 없을 수 있으며, 그때는 "값 없음"으로 재시도 안내한다.
- 격자 해상도가 달라(NASA POWER 약 0.5°×0.625°) 같은 날짜라도 값이 조금 다를 수 있다. 어느 출처 값으로 판정했는지 `WEATHER_RESULT.source`에 `NASA_POWER`로 남긴다.
- NASA POWER는 API 키가 필요 없다. 데이터 사용 시 감사 문구(acknowledgement)를 요청하는지는 확인 필요(references.md).
- 폴백 코드 경로는 평소 실행되지 않으므로, 테스트에서 Open-Meteo 실패를 흉내 내 폴백을 확인해야 한다.

### 영향
PRD FR-12와 인수 기준, 9-1 외부 API, 10장 `WEATHER_RESULT.source`, 12장 리스크, `diagrams/system-component_v2.mermaid`, `diagrams/flowchart_v2.mermaid`.
