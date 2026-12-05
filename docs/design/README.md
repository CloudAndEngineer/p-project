# 설계 문서 (docs/design)

PRD(`docs/PRD_v2.html`)는 **무엇을 만드는지**(요구사항, 인수 기준)를 적는다.
이 폴더는 **왜 그렇게 설계했는지, 어디에 근거했는지**를 적는다.

## 구성

| 경로 | 내용 | 갱신 시점 |
|---|---|---|
| `decisions/ADR-NNN-*.md` | 설계 결정 1건당 1파일. 배경, 검토한 대안, 결정, 영향. 형식은 `.github/ISSUE_TEMPLATE/05_tech_stack.md`의 ADR 양식을 따른다 | 결정을 새로 하거나 바꿀 때. 바꾼 결정은 지우지 않고 상태를 "대체됨"으로 바꾸고 새 ADR을 만든다 |
| `references.md` | 외부 API 공식 문서, 기준 규칙의 공식 출처, 스타일링 참고 자료 | 출처를 새로 쓰거나 API 조건이 바뀌었을 때 |

## 결정 목록

| ID | 제목 | 상태 |
|---|---|---|
| [ADR-001](decisions/ADR-001-weather-data-by-date.md) | 날짜 구간별 날씨 데이터 출처 (예보: OpenWeather, 과거: NASA POWER) | 대체됨 (ADR-002) |
| [ADR-002](decisions/ADR-002-weather-provider-comparison.md) | 날씨 API를 Open-Meteo로 선택 (OpenWeather와 비교), NASA POWER는 과거 날짜 폴백 | 채택 · 상업 이용 미정 |
| [ADR-003](decisions/ADR-003-database-postgresql.md) | 데이터 저장소로 PostgreSQL 선택 | 채택 (근거 사후 기록) |
| [ADR-004](decisions/ADR-004-avatar-2d-composition.md) | MVP 아바타를 2D 레이어 합성으로 구현, 얼굴 A안, 2D vs 3D 비교 | 임시 확정 (MVP) · A안 확정, B안 MVP 제외 |
| [ADR-005](decisions/ADR-005-render-response-target.md) | 의상 적용·교체 응답 목표 0.5초의 근거 | 채택 (근거 사후 기록) |
| [ADR-006](decisions/ADR-006-situation-to-recommendation.md) | 상황 입력을 추천에 연결하는 방법 | 제안 |
| [ADR-007](decisions/ADR-007-body-info-and-reason-display.md) | 체형 정보 4종 선택 입력과 추천 이유 표시 | 입력 채택 · 표시 방식 제안 |
| [ADR-008](decisions/ADR-008-friend-ab-vote.md) | 공유 링크로 친구에게 두 코디 중 하나를 투표받기 | 제안 (MVP 포함 권장) |
| [ADR-009](decisions/ADR-009-llm-usage-by-case.md) | AI(LLM) 호출 경우 구분과 경우별 모델 (Qwen, Kanana 비교) | 제안 |
| [ADR-010](decisions/ADR-010-fashn-tryon-review.md) | FASHN Try-On Max(사진 기반 가상 착용) 검토 | MVP 제외 · Post-MVP 후보 |

## 파일 관리 원칙

저장소의 기존 파일(main의 `docs/PRD.html`, `flowchart.drawio`, `ERD.drawio` 등)은 수정하지 않고, 새 판은 새 파일로 만든다(예: `PRD_v2.html`, `diagrams/flowchart_v2.mermaid`, `diagrams/system-component_v2.mermaid`). 여러 사람이 같은 파일을 고칠 때 생기는 git 충돌을 피하기 위해서다.

## 작성 규칙

- PRD의 요구사항 ID(FR-xx, NFR-xx)와 미결정 사항 ID(D-xx)로 서로 연결한다. PRD에는 근거를 길게 쓰지 않고 ADR 번호만 남긴다.
- 외부 서비스의 요금·한도·제공 범위는 바뀔 수 있으므로 **확인한 날짜**를 함께 적는다.
- 확인하지 못한 사실은 "확인 필요"로 표시하고 단정하지 않는다.
