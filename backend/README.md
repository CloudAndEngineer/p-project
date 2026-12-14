# FitMe 백엔드 (가상 피팅 시제품)

> [제안] 팀원 A의 하루 시제품. 지금은 **가상 피팅(`fitting`) 모듈 하나만** 있다. 로그인 · DB · 저장소는 없다.
> 설계와 결과: [docs/research/virtual-fitting.md](../docs/research/virtual-fitting.md)

- Spring Boot 4.2 · Java 21 · Gradle(래퍼 포함, 설치 불필요)
- 패키지는 설계 문서 2.3-2 규칙을 따른다: `com.teamzero.fitme.<모듈>`, 외부 서비스는 `port` 인터페이스 뒤 `adapter`

## 실행

```bash
cd backend
./gradlew bootRun
```

- 8080 포트에서 뜬다. 프론트 개발 서버(5173)가 `/api`를 8080으로 넘긴다.
- 테스트: `./gradlew test`

## FASHN 키 넣기 (선택)

키가 없으면 **가짜 제공자**로 돈다(2초 뒤 그림 결과). 실제 AI를 쓰려면:

1. https://app.fashn.ai/api 에서 키를 만든다(유료 크레딧 필요).
2. `backend/.env.example`을 `backend/.env`로 복사하고 `FASHN_API_KEY=` 뒤에 키를 넣는다. `.env`는 Git에 올라가지 않는다.
3. 다시 실행하면 로그에 `가상 피팅 제공자: fashn`이 보인다.

## API

| 메서드 · 경로 | 하는 일 |
|---|---|
| `GET /api/fitting/status` | 지금 제공자 `{ "provider": "fake" \| "fashn" }` |
| `POST /api/fitting/person-models` | 아바타 값으로 사람 모델 이미지 만들기 → 202 + 작업 |
| `POST /api/fitting/try-ons` | 사람 이미지 + 옷 이미지 → 202 + 작업 |
| `GET /api/fitting/jobs/{jobId}` | 작업 상태 · 결과 |

자세한 요청 · 응답은 [virtual-fitting.md 4-2](../docs/research/virtual-fitting.md)에 있다.

## 구조

```
com.teamzero.fitme
├── common/                 오류 응답(설계 문서 6.2 형식)
└── fitting/
    ├── FittingController   /api/fitting
    ├── FittingService      작업(메모리) · 폴링 · 시간 초과
    ├── PersonPrompt        아바타 값 → 사람 모델 설명문
    ├── port/FittingProvider   외부 AI 포트
    └── adapter/            FakeFittingProvider · FashnFittingProvider
```
