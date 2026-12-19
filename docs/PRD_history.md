# PRD 판 기록

- **지금 기준:** [PRD_v5.html](PRD_v5.html) (2026-12-12, 2026-12-15 고침). **2026-12-15부터 PRD가 프로젝트의 단일 기준(single source of truth)이다.** 설계 문서(`docs/design`, `docs/02-design`, `docs/01-plan`, `docs/ERD.drawio`)는 PRD를 따르고, 다르면 설계 문서를 고친다. 이전 판 [PRD_v4.html](PRD_v4.html)은 계획 · 설계 문서(`docs/01-plan`, `docs/02-design`)가 v5로 바뀔 때까지 둔다.
- **지운 판을 보는 법:** 모두 main 커밋 `3210cf4`에 마지막 모습이 있다.
  - 내려받기: `git show 3210cf4:docs/PRD_v3.html > PRD_v3.html` 뒤 브라우저로 연다
  - GitHub: `https://github.com/CloudAndEngineer/p-project/blob/3210cf4/docs/PRD_v3.html` (HTML 원문이 보인다)
- **왜 지웠나 (2026-12-12):** 기준이 아닌 PRD가 저장소에 여러 개 있으면 사람도 AI 도구도 옛 요구사항을 읽는다. 과정은 이 표와 Git 기록으로 남긴다.

| 판 | 날짜 | 처음 올라온 main 커밋 | 무엇이 바뀌었나 | 파일 |
|---|---|---|---|---|
| v1 | 2026-11-28 ~ 12-06 | `00ca657` | 맞춤형 뷰티 · 스타일 추천 서비스. 배경, FR-01~25, NFR-01~05, 인수 기준, 플로차트(`flowchart.drawio` · `flowchart.jpg`) | 지움 (`docs/PRD.html`) |
| v2 | 2026-12-05 ~ 06 | `3593a8d` (#15) | 린캔버스 반영, 2D 아바타 · 날씨 출처 · 투표 등 설계 결정, 바뀐 점은 design/changes-v1-to-v2.md(2026-12-17 삭제, git 기록). 흐름도 `diagrams/flowchart_v2.mermaid` | 지움 (`docs/PRD_v2.html`) |
| v3 | 2026-12-07 ~ 08 | `ea53732` (#17) | 이름을 FitMe로. 디지털 옷장 · 기본 제공 의상 · 가상 착장 · 구매 고민 도우미 | 지움 (`docs/PRD_v3.html`) |
| v4 | 2026-12-08 ~ 12 | `012a1a0` (#18), 이후 #20 · #21 | 얼굴 · 전신 사진 분석, 날짜 · 지역 선택, 보완 특징 입력, 옷장 등록 경로, 부품 조립 아바타 · 2D 메시. 드레스 코드 제외. 교수님 3주차 피드백을 받은 판 | [PRD_v4.html](PRD_v4.html) |
| v5 | 2026-12-12 ~ | 이 브랜치 | 교수님 12장 형식으로 다시 씀. 반응형 웹, 상황 칩 6개, 내 옷만 추천, LLM 없음, 빠르게 넣기, 이벤트 로그 · 관리자 화면, 3D는 구현 검토. 2026-12-15: 실사 내 모델 · 입혀 보기(FASHN, 5-1)를 넣고 사진 경우 ①~④별로 보내는 것을 확정, PRD를 단일 기준으로 지정. 2026-12-17: 가입 인증 · 비밀번호 재설정 메일(F-21)과 메일 발송 방식 Gmail SMTP(N-15 · 8-1)를 제안으로 추가. 2026-12-18: 관리자 화면 표시 규칙(비율 칸 "–"와 0% 구분, KPI 카드 임시 목표 줄 맞춤, 내부 용어 · 겹치는 안내 문구 뺌, 7-7)을 추가. 하단 탭(5칸) · 첫 화면 오른쪽 위에 관리자 기능과 `/admin` 관리자 로그인(7-0 · 7-7 · F-14)을 추가하고 같은 날 관리자 항목을 확정. 2026-12-19: 내 모델이 없으면 [입혀 보기]로 예시 모델에 입힌다(부록 표 · 용어집). 예전 결정 "예시 모델에는 입히지 않는다"를 바꿨고, 팀 확인 전이다. 같은 날 메일 인증 뒤에는 로그인하지 않고 로그인 화면으로 보낸다(F-21 · 가입 유도). 같은 날 사용성 테스트 10명(이슈 #88) 결과와 고친 불편 2가지(#82 · #92)를 M5 · 11-4 · 4장 가정 안내에 반영. 팀원 · 시연 계정을 관리자 지표에서 빼기는 11-6에서 부록 B(Post-MVP)로 옮김. 같은 날 설문 추가 6문항(Q10~Q15: 소속 · 후회 빈도 · 고민 영역 · 플랫폼을 못 쓴 이유 · 지인 문의 · 사진 망설임)을 3장 · 3-1 · 3-2 · 4-1에 반영하고 문제 정의 정리(research/problem-definition.md)를 연결. 같은 날 아바타 얼굴 · 전신 사진과 옷장 사진 넣기의 [사진 찍기] · [앨범에서 고르기](카메라 · 사진첩)를 [사진 업로드] 하나로 합치고, 찍기 · 고르기는 기기 메뉴에 맡김(1-1 · R1). 바뀐 점은 [archive/changes-v4-to-v5.md](archive/changes-v4-to-v5.md) | [PRD_v5.html](PRD_v5.html) |

## 린캔버스

| 판 | 날짜 | main 커밋 | 무엇이 바뀌었나 | 파일 |
|---|---|---|---|---|
| v1 | 2026-12-06 | `9147dd5` | 첫 린캔버스(PRD v2 기준) | 지움 (`FitMe 린캔버스.html`, 커밋 `3210cf4`에서 볼 수 있다) |
| v2 | 2026-12-12 ~ | 이 브랜치 | 설문 66명 · 교수님 피드백 반영 현황, 범위(MVP · 구현 검토 · Post-MVP), 핵심 지표를 PRD v5 11장에 맞춤 | `FitMe 린캔버스_v2.html` (저장소 루트) |

## 함께 지운 그림

| 파일 | 내용 | 지금 대신 볼 것 |
|---|---|---|
| `flowchart.drawio` · `flowchart.jpg` | v1 사용 흐름 | [diagrams/user-flow.mermaid](diagrams/user-flow.mermaid), PRD v5 6장 |
| `diagrams/flowchart_v2.mermaid` | v2 사용 흐름(세션 목록 · 드레스 코드) | 위와 같음 |
| `diagrams/system-component.mermaid` | v1 시스템 구성(OpenWeather · NASA POWER) | [diagrams/system-component_v2.mermaid](diagrams/system-component_v2.mermaid) |
