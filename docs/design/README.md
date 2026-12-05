# 설계 문서 (docs/design)

PRD(`docs/PRD_v2.html`)는 **무엇을 만드는지**(요구사항, 인수 기준)를 적는다.
이 폴더는 **왜 그렇게 설계했는지, 어디에 근거했는지**를 적는다.

## 구성

| 경로 | 내용 | 갱신 시점 |
|---|---|---|
| `decisions/ADR-NNN-*.md` | 설계 결정 1건당 1파일. 배경, 검토한 대안, 결정, 영향. 형식은 `.github/ISSUE_TEMPLATE/05_tech_stack.md`의 ADR 양식을 따른다 | 결정을 새로 하거나 바꿀 때. 바꾼 결정은 지우지 않고 상태를 "대체됨"으로 바꾸고 새 ADR을 만든다 |
| `references.md` | 외부 API 공식 문서, 기준 규칙의 공식 출처, 스타일링 참고 자료 | 출처를 새로 쓰거나 API 조건이 바뀌었을 때 |
| `architecture.md` | 시스템 구조, 기술 스택 선정 사유, ERD(mermaid)와 테이블 명세, 삭제 규칙, 추천 처리 흐름, API 초안 | 테이블·API·구성 요소가 바뀔 때. PRD 10장 대신 여기를 고친다 |
| `changes-v1-to-v2.md` | PRD v1 대비 v2 변경 사항(C-xx)과 이유, 근거 ADR | PRD 요구사항의 의미를 바꿀 때마다 한 줄 추가 |
| `asset-spec.md` | 아바타·의상 에셋 제작 규격: 캔버스, 색 칠하기 클래스, 기준점과 체형 배율, 레이어 순서, 의상 메타데이터, 검수 목록 | 에셋 시안으로 수치를 조정하거나 속성(D-01)이 바뀔 때 |
| `../glossary.md` | 용어집. 문서·코드·화면에서 같은 대상을 같은 말로 부르기 위한 기준 | 새 용어가 생기거나 화면 문구를 정할 때 |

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

## PRD에서 분리할 문서 — 반영 현황과 계획 (2026-12-05)

| 대상 | 현재 상태 | 계획 | 시점 |
|---|---|---|---|
| 설계 근거, 외부 API 출처 | **반영함.** `decisions/`, `references.md` | — | 완료 |
| 9장 시스템 구조, 10장 데이터 모델·ERD 정리 | **반영함 (2026-12-05).** [`architecture.md`](architecture.md). PRD 9·10장은 요약과 링크만 남김 (C-33) | 데이터 모델은 이제 architecture.md에서만 고친다. ERD.drawio를 고칠지 v1 기록으로 둘지는 팀 결정 | 완료 (제안 항목 팀 확인 필요) |
| 13장 v1 대비 변경 이유 (C-01~) | **반영함 (2026-12-05).** [`changes-v1-to-v2.md`](changes-v1-to-v2.md). 유형(문구·요구사항·결정·범위·문서 구조)과 근거 문서 열 추가. PRD 13장은 유형별 요약과 링크만 남김 (C-34) | 새 변경은 이 파일에 C 번호로 추가 | 완료 |
| 8-1 플로차트 보완 목록 | 미반영 | 대부분 `diagrams/flowchart_v2.mermaid`에 이미 그렸다. 항목별 이슈 대신 "flowchart.drawio를 v2 흐름으로 갱신" 이슈 1건을 만들고, PRD 8장은 v2 다이어그램을 가리키게 한다 | 이슈는 팀이 GitHub에서 생성 |
| 1-4 검증 계획 + survey.md | 미반영 | 1-4는 "문제가 실제로 있는가"의 근거라 PRD에 둔다. `survey.md`는 기존 파일이라 옮기지 않는다(파일 관리 원칙). 인터뷰 결과가 나오면 `docs/research/`에 결과 파일을 새로 만들고 1-4에서 링크한다 | 조사 결과가 나온 뒤 |
| 개인정보 동의 문구 | 미반영 | 실제 화면 문구라 별도 문서가 맞다. 다만 내용이 사진 서버 보관 여부(D-07), LLM 사용 범위(D-15), 실사 착용(ADR-010)에 달려 있어 지금 쓰면 다시 써야 한다 | D-07 사진 보관 결정 후 |
| 의상 에셋 제작 규격 | **반영함 (2026-12-05).** [`asset-spec.md`](asset-spec.md) | 첫 에셋 시안 2~3개로 기준점·배율 수치를 조정. 키 반영은 ADR-004의 "전체 세로 배율" 대신 "목 아래만, 0.92~1.08"로 보완 | 완료 (제안 상태) |
| 용어집 | **반영함 (2026-12-05).** [`../glossary.md`](../glossary.md) | 새 용어가 생기면 함께 갱신. 의상 속성 "품"(fit)은 팀 확인 필요 | 완료 |

**권장 순서:** ~~용어집~~ → ~~에셋 제작 규격~~ → ~~architecture.md(9·10장)~~ → ~~changes-v1-to-v2.md(13장)~~ → 이슈 정리 → 동의 문구 → research.
