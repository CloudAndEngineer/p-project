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
- 운영자 계정: `admin@fitme.app` / `fitme2026` (역할 ADMIN). 로그인 뒤 `/admin`에서 관리자 화면(A-1)을 본다.
- 화면 오른쪽의 **개발용 메일함**에서 가입 인증·비밀번호 재설정 메일의 링크를 열 수 있다(만료된 링크로 열기 포함). 가짜 API일 때만 보인다.
- 친구 투표 화면: `/s/7Kq2xM`
- 실제 백엔드에 붙일 때는 `VITE_API_MOCK=false`로 바꾼다. `/api`는 개발 서버가 `localhost:8080`으로 넘긴다.

로그인 방식(D-06)이 정해지지 않아 `/api/auth/*` 경로와 오류 코드(`INVALID_CREDENTIALS`, `LOGIN_LOCKED`, `EMAIL_TAKEN`, `EMAIL_NOT_VERIFIED`, `TOKEN_EXPIRED`, `TOKEN_INVALID`)는 초안이다.
