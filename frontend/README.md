# FitMe frontend

React + Vite. 구조와 규칙은 [설계 문서](../docs/02-design/features/fit-me-mvp.design.md) 9.2·11.1을 따른다.

```
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build
```

## 가짜 API

백엔드가 준비되기 전까지 `.env.development`의 `VITE_API_MOCK=true`로 브라우저 안의 가짜 API(`src/shared/api/mock/mockServer.js`)가 응답한다. 데이터는 localStorage에 남는다.

- 테스트 계정: `minji@fitme.app` / `fitme2026` (아바타 있음)
- 운영자 계정: `admin@fitme.app` / `fitme2026` (역할 ADMIN). `/admin`(하단 탭 [관리자 기능])에 들어가면 지금 계정과 관계없이 관리자 로그인이 먼저 나오고, 이 계정으로 로그인하면 관리자 화면(A-1)을 본다.
- 화면 오른쪽의 **개발용 메일함**에서 가입 인증·비밀번호 재설정 메일의 링크를 열 수 있다(만료된 링크로 열기 포함). 가짜 API일 때만 보인다.
- 친구 투표 화면: `/s/7Kq2xM`
- 실제 백엔드에 붙일 때는 `VITE_API_MOCK=false`로 바꾼다. `/api`는 개발 서버가 `localhost:8080`으로 넘긴다.

로그인 방식(D-06)이 정해지지 않아 `/api/auth/*` 경로와 오류 코드(`INVALID_CREDENTIALS`, `LOGIN_LOCKED`, `EMAIL_TAKEN`, `EMAIL_NOT_VERIFIED`, `TOKEN_EXPIRED`, `TOKEN_INVALID`)는 초안이다.

## 실사 착장 미리보기 (로컬 개발)

코디 결과에서 [실사 착장 미리보기]를 열어 전신 사진과 옷 사진을 각각 한 장씩 선택합니다. 동의하고 생성 버튼을 눌렀을 때만 로컬 개발 서버가 FASHN으로 사진을 전달합니다. 아바타, 추천, 저장한 코디는 이 결과로 교체되지 않습니다.

- `frontend/.env.local` 또는 실행 환경에 서버 전용 `FASHN_API_KEY`를 설정하고 개발 서버를 다시 시작하세요. 변수명에 `VITE_` 접두사를 붙이지 않습니다.
- JPG 또는 PNG, 사진당 4MB 이하를 지원합니다. Try-On Max 2K 품질 모드로 한 장을 생성합니다.
- 이 기능은 루프백 주소에서만 열리는 개발용입니다. 운영 빌드에서는 숨겨집니다.

## 실사 아바타 모드 (로컬 개발)

`frontend/.env.local`에 서버 전용 `FASHN_API_KEY`와 `FASHN_REALISTIC_AVATARS=true`를 설정한 뒤 개발 서버를 시작합니다. 코디 결과 또는 내 아바타의 [실사 이미지 생성]을 눌렀을 때만 생성 요청을 보냅니다. 생성한 이미지는 이 브라우저에 다시 표시할 수 있도록 저장하며, 다른 착장에는 같은 생성 얼굴을 참조합니다. 가입 때 사용한 원본 얼굴·전신 사진은 보내지 않습니다.

Model Create 2K 품질 모드는 기본 전신 4크레딧, 같은 얼굴을 참조한 추가 착장 7크레딧을 사용합니다. 같은 참조는 서버 실행 중 재사용됩니다. 생성 요청은 서버 실행당 기본 8장까지이며 `FASHN_AVATAR_MAX_IMAGES`로 조정할 수 있습니다. 이 모드는 로컬 개발 전용입니다.
