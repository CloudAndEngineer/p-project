# 팀 컨벤션

팀원 간 일관된 협업을 위한 브랜치, 커밋, PR, 리뷰·병합 규칙입니다. 저장소의 `main`에 적용하며, 변경이 필요하면 팀 논의 후 PR로 이 문서를 갱신합니다. 규칙은 합의한 날 이후의 작업부터 적용하고, 이전 커밋과 브랜치는 고치지 않습니다.

## 브랜치 이름

- 작업마다 `main`에서 브랜치를 만들고, `main`에 직접 커밋하지 않습니다. (GitHub 설정 예정: 브랜치 보호로 PR 없는 병합 차단)
- 형식은 `작업유형/작성자-기능`으로 씁니다.
- 작업유형은 `feature`, `fix`, `refactor`, `docs`, `chore` 중에서 고릅니다.
- 작성자는 GitHub 아이디 또는 팀에서 합의한 영문 이름을 사용합니다.
- 기능 설명은 영문 소문자와 하이픈으로 짧고 알아보기 쉽게 작성합니다.

예시:

```text
feature/jihyeon-user-login
fix/jihyeon-token-refresh
```

## 커밋 메시지

- 형식은 `유형: 변경 내용`으로 씁니다. 유형은 영어 소문자, 내용은 한국어로 씁니다.
- 콜론은 유형 바로 뒤에 붙이고 한 칸 띄웁니다. `docs: …`처럼 쓰고 `Docs : …`처럼 쓰지 않습니다.
- 유형은 아래 중에서 고릅니다.
  - `feat`: 새 기능 / `fix`: 버그 수정 / `refactor`: 동작 변화 없는 코드 개선 / `test`: 테스트
  - `docs`: 문서 / `build`: 빌드·패키지 / `ci`: CI 설정 / `chore`: 그 밖의 설정·파일 정리
- 제목은 무엇을 바꿨는지 50자 안팎으로 쓰고, 명사형으로 끝내며 마침표는 붙이지 않습니다.
- 한 커밋에는 하나의 논리적 변경만 담습니다. 쉼표로 여러 변경을 이어 써야 한다면 커밋을 나눕니다.
- 제목만으로 변경 이유가 드러나지 않으면, 한 줄을 비우고 본문에 왜 바꿨는지와 이전에 무엇이 문제였는지 적습니다. 오타 수정처럼 이유가 뻔한 변경은 제목만 써도 됩니다.
- 관련 이슈는 본문 맨 아래에 `Refs #번호`로 적습니다. 커밋에는 이슈를 닫는 키워드(`Closes`, `Fixes`)를 쓰지 않습니다.

예시:

```text
feat: 사용자 로그인 기능 추가

지금은 공유 링크를 아는 사람이면 누구나 세션을 삭제하거나 공유를 중단할 수 있다.
소유자를 확인할 수 있도록 ID/PW 로그인을 추가하고, 삭제·공유 중단은 로그인한 소유자만 하도록 막는다.

Refs #123
```

## Pull Request

- 작업 브랜치에서 `main`을 대상으로 PR을 생성합니다.
- 제목은 커밋 메시지와 같은 `유형: 변경 내용` 형식으로 씁니다. Squash merge 시 PR 제목이 `main`의 커밋 제목이 됩니다. (GitHub 설정 예정: PR 제목 검사 워크플로)
- 본문은 PR 템플릿(`.github/pull_request_template.md`)을 따르고, 체크리스트 항목을 확인해 표시합니다.
- 리뷰어가 한 번에 검토할 수 있는 크기로 올립니다. 여러 이슈를 함께 다루면 묶은 이유를 적습니다.
- 작업 중에 의견을 받고 싶으면 Draft PR로 올리고, 리뷰 준비가 끝나면 Ready for review로 바꿉니다.

## 담당과 리뷰어

팀원은 3명이고, 영역마다 주 담당 한 명을 둡니다. 결과물은 작은 PR로 계속 올리고, **역할과 관계없이 작성자를 뺀 팀원 모두가 리뷰합니다.** 자세한 결과물 목록은 PRD v5 12장을 따릅니다.

| 주 담당 | 영역 | 리뷰할 때 특히 보는 것 |
|---|---|---|
| 팀원 A (`ji-hyeon-im`) | 기획 · 문서 · 사용자 조사 · KPI · 코디 규칙 표 | PRD 인수 조건 · 이벤트 이름 · KPI 집계와 맞는지 |
| 팀원 B (`kimonha`) | 프론트엔드 · 에셋 | 화면으로 만들 수 있는지, 화면 문구, 빠진 상태 · 분기 |
| 팀원 C (`CloudAndEngineer`) | 백엔드 · DB · 배포 · 추천 엔진 코드 | API 요청 · 응답과 맞는지, 이벤트 전송, 보안(토큰 · 개인정보) |

- 모든 PR은 작성자를 뺀 팀원 모두를 리뷰어로 지정합니다. 문서 PR도 코드 PR도 같습니다. 각자 위 표의 관점으로 봅니다.
- 병합 조건은 아래 "리뷰와 병합"을 따릅니다(작성자가 아닌 팀원 최소 1명 승인).
- 화면 · 규칙 결정을 바꾸는 PR이 병합되면 팀원 A가 UI 설계 문서와 `docs/design/`을 같은 결정으로 맞춥니다. 문서끼리 다르면 PRD(`docs/PRD_v5.html`)가 단일 기준이고, 바꿀 결정은 PRD를 먼저 고칩니다(PRD > 설계 문서 > 팀 UI 설계 문서 · 구현, 2026-12-15).

### 계속 올리는 방식

- 일을 시작하면 바로 Draft PR을 열고, 같은 브랜치에 커밋을 계속 올립니다. 리뷰어는 Draft 단계에서도 방향 의견을 남길 수 있습니다.
- 한 PR은 기능 하나 또는 문서 한 묶음입니다. 병합한 뒤 다음 일은 `main`에서 새 브랜치로 시작합니다.
- 결과물이 1주 넘게 PR로 올라오지 않으면 주간 회의에서 진행 상황을 공유합니다.
- 회의 전날까지 Ready for review로 바꾸면, 리뷰어는 회의 전에 첫 응답을 남깁니다.
- GitHub 아이디가 모두 정해졌으므로(2026-12-14) `.github/CODEOWNERS`로 리뷰어를 자동 지정합니다(모든 파일에 세 명 모두, 작성자는 GitHub가 자동으로 뺌). 파일은 팀원 C가 올립니다. (GitHub 설정 예정)

## 리뷰와 병합

- 작성자가 아닌 팀원 최소 1명의 승인을 받은 뒤 병합합니다. (GitHub 설정 예정: 브랜치 보호의 필수 승인 1명)
- 리뷰 요청을 받으면 늦어도 다음 영업일 안에 첫 응답을 남깁니다.
- 리뷰에서 수정 요청을 받으면 반영하거나, 반영하지 않는 이유를 PR에 남기고 다시 리뷰를 요청합니다.
- 빌드·테스트 검사가 설정되면 모두 통과한 뒤 병합합니다. (GitHub 설정 예정: CI 워크플로와 필수 상태 검사)
- 특별한 사유가 없으면 Squash merge를 사용하고, 병합 후 작업 브랜치를 삭제합니다. (GitHub 설정 예정: Squash merge만 허용, 병합 후 브랜치 자동 삭제)

"GitHub 설정 예정" 항목은 저장소 관리자가 설정하면 GitHub가 강제합니다. 설정 전까지는 이 문서를 기준으로 지킵니다.

## 참고

- 브랜치를 만들어 PR로 병합하는 흐름, 짧고 알아보기 쉬운 브랜치 이름: [GitHub Docs: GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow)
- 커밋 형식(`유형: 설명`, 본문 선택, 제목 뒤 빈 줄): [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)
- 소문자 유형: Conventional Commits 예시와 Angular 유형 목록이 소문자이고, 커밋 검사 도구 commitlint의 기본 설정도 소문자 유형만 허용함 ([config-conventional](https://github.com/conventional-changelog/commitlint/blob/master/%40commitlint/config-conventional/src/index.ts))
- 커밋 유형 목록: [Angular 커밋 메시지 가이드](https://github.com/angular/angular/blob/main/contributing-docs/commit-message-guidelines.md)
- 제목 50자 안팎, 빈 줄 뒤 본문, 본문에 동기와 이전 동작: [Git 공식 문서: git-commit](https://git-scm.com/docs/git-commit), [Pro Git: Contributing to a Project](https://git-scm.com/book/en/v2/Distributed-Git-Contributing-to-a-Project)
- 단순한 변경은 제목만, 본문에는 무엇과 왜: [How to Write a Git Commit Message](https://cbea.ms/git-commit/), [Google: Writing good CL descriptions](https://google.github.io/eng-practices/review/developer/cl-descriptions.html)
- 이슈 닫기 키워드는 커밋 메시지에서도 동작하며, 여러 이슈는 각각 적어야 함: [GitHub Docs: Linking a pull request to an issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)
- 작은 PR: [Google: Small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html)
- Draft PR: [GitHub Docs: Pull requests](https://docs.github.com/en/pull-requests/reference/pull-requests)
- 리뷰 첫 응답은 최대 1영업일: [Google: Speed of Code Reviews](https://google.github.io/eng-practices/review/reviewer/speed.html)
- Squash merge: [GitHub Docs: About merge methods on GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)
- 필수 승인·검사 강제: [GitHub Docs: About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
