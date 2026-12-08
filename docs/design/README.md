# 설계 문서 (docs/design)

PRD(`docs/PRD_v2.html`, 작성 중인 v3는 `docs/PRD_v3.html`)는 **무엇을 만드는지**(요구사항, 인수 기준)를 적는다.
이 폴더는 **무엇으로 정했고 왜 그런지**를 주제별로 적는다.

## 구성

| 파일 | 내용 |
|---|---|
| [weather.md](weather.md) | 날씨 출처(Open-Meteo 예보 API 하나), 날짜 범위(오늘 ~ +14일), 폴백(기상청 일별 평년값), 테스트 고정값, 옷차림 계절 판정 |
| [avatar.md](avatar.md) | (v3: 0장 실사형 기본 착장 아바타 + Try-On) 2D 아바타, 얼굴 입력(사진은 MVP 제외), 아바타 구성 수, 피부톤, 퍼스널컬러, 체형 입력 |
| [recommendation.md](recommendation.md) | (v3: 9장 옷장 + 기본 제공 의상, 추천 범위, 구매 고민) 추천 계산 순서, 격식도·상황, 드레스 코드 사전, 점수표, 동점, 기준 출처 |
| [result-sharing.md](result-sharing.md) | (v3: 9장 착장 이미지, 공유 시 얼굴 노출) 결과 화면, 추천 이유 표시, 의상 바꿔 보기, 투표·댓글·사용자 추천 핏, 공유 권한, 삭제 규칙, 렌더링 속도 |
| [llm.md](llm.md) | (v3: 7장 외부 이미지 AI) AI(LLM) 사용 범위, 후보 모델, 무료 API |
| [architecture.md](architecture.md) | (v3: 7장 이미지 저장소, 비동기 작업, 옷장·착장 엔터티) 시스템 구조, 기술 스택과 DB 선정 이유, ERD와 테이블 명세, API 초안 |
| [asset-spec.md](asset-spec.md) | 아바타·의상 에셋 제작 규격. (v3: 12장 옷 사진·기본 제공 의상 이미지 규격, 기본 착장) |
| [references.md](references.md) | 외부 API와 기준 규칙의 출처 |
| [changes-v1-to-v2.md](changes-v1-to-v2.md) | PRD v1 → v2 변경 기록 (PRD 13장에서 이동). 새 변경은 C 번호를 이어 덧붙인다 |
| [../glossary.md](../glossary.md) | 용어집 |

## 주제별 문서의 형식

1. **결정** — 항목 / 결정 / 상태(확정·채택·제안·미정) / 핵심 근거 1~2줄
2. **미결정** — 팀이 정할 것
3. **하지 않는 것·기각한 안** — 안 / 버린 이유 한 줄. 같은 논의가 반복되지 않게 남긴다
4. **출처** — 확인일 포함

## 관리 규칙

- **결정이 바뀌면 해당 주제 파일을 직접 고친다.** 새 파일을 만들지 않는다. 무엇이 왜 바뀌었는지는 커밋 메시지에 남긴다. 예: `docs: 상황 목록 7개로 확정 (recommendation.md)`
- 길게 비교한 검토 원문은 남기지 않는다. 결정 표의 근거 한 줄과 기각한 안 한 줄로 충분하게 쓴다.
- 두 주제에 걸치는 내용은 한 곳에만 쓰고 링크한다. 입력 정의는 avatar.md, 점수 규칙은 recommendation.md, 화면 표시는 result-sharing.md.
- 팀이 정하면 결정 표의 "상태" 칸을 고친다.
- 외부 서비스의 요금·한도·라이선스는 확인일을 적고, 확인 못 한 것은 "확인 필요"로 둔다.
- PRD에는 근거를 길게 쓰지 않고 주제 파일 이름만 남긴다.
- **main에 있던 파일**(`docs/PRD.html`, `flowchart.drawio`, `flowchart.jpg`, `ERD.drawio`, `survey.md`, `style.css`)은 고치지 않는다. 팀원과 git 충돌을 피하기 위해서다. 바꿀 내용은 이 브랜치에서 만든 파일(`PRD_v2.html`, `diagrams/*_v2.mermaid`, 이 폴더 문서)에 반영한다.
- 이 브랜치에서 만든 파일은 새 판을 만들지 않고 직접 고친다.

## 이전 ADR 번호 찾기

2026-12-06에 결정 1건당 1파일이던 ADR 21개(`decisions/ADR-001`~`ADR-021`)와 요약 `DECISIONS.md`를 위 주제 파일로 합치고 지웠다. `PRD_v2.html`의 ADR 번호는 문서 이름으로 바꿨다. `changes-v1-to-v2.md`의 근거 문서 칸도 주제 문서 링크로 바꿨다. 커밋 메시지 등에 남은 ADR 번호는 아래 표로 찾는다. 원문은 커밋 `8d23c59`에서 볼 수 있다: `git show 8d23c59:docs/design/decisions/ADR-004-avatar-2d-composition.md`

| ADR | 내용 | 지금 문서 |
|---|---|---|
| 001, 002, 013 | 날씨 출처, 기상청 계절 정의 | weather.md |
| 003 | PostgreSQL | architecture.md 2-1 |
| 004, 010, 012, 016, 019 | 2D 아바타, FASHN, 피부톤, 퍼스널컬러, 사진 대체 흐름 | avatar.md |
| 007 | 체형 입력 / 체형 점수 / 이유 표시 | avatar.md / recommendation.md / result-sharing.md |
| 006, 011, 017, 018 | 상황·격식도, 드레스 코드, 점수표, 상황 목록 | recommendation.md |
| 005, 008, 014, 015, 020 | 렌더링 속도, 투표, 결과 화면, 바꿔 보기, 친구 기능 범위 | result-sharing.md |
| 009, 021 | LLM | llm.md |

## v3 변경 표시 (2026-12-07)

PRD v3 변경은 각 문서 끝에 **"v3 변경"** 장으로 따로 두고, 기존 본문에서 바뀔 곳에는 `[v3에서 대체 예정 → n장]`을 붙였다. 이후 본문을 v3 기준으로 다시 쓰면 표시를 지운다.

## 아직 남은 일

| 대상 | 상태 |
|---|---|
| PRD 반영 | 주제 파일의 "제안" 항목을 팀이 정하면 `PRD_v2.html`을 직접 고친다 |
| 플로차트 | `diagrams/flowchart_v2.mermaid` 기준으로 flowchart.drawio 갱신 이슈 1건 (팀이 GitHub에서 생성) |
| 사용자 조사 결과 | 결과가 나오면 `docs/research/`에 두고 PRD 1-4에서 링크 |
