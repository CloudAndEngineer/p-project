---
name: 🏗️ System Architecture / Data Structure (프로젝트 아키텍쳐)
about: 웹·모바일·심화 트랙 요소가 어떻게 통신하고 데이터를 저장하는지 정의합니다.
title: "[STRUCTURE] "
labels: structure
assignees: ''
---

## 1. 전체 시스템 아키텍처
<!-- draw.io, Excalidraw, Mermaid 등으로 그린 아키텍처 이미지를 삽입하세요. 또는 mermaid 코드블럭을 첨부하세요. -->
![System Architecture](./images/architecture.png)

### 계층별 역할 설명
<!-- 아래에 적혀있는 예시를 지우고 상황에 알맞게 수정해세요. -->
- **Client (Web / Mobile):** 사용자 인터페이스 제공 및 REST API / WebSocket 통신
- **API Gateway / Backend:** 인증·인가, 비즈니스 로직 처리, 비동기 작업 발행
- **Message Queue / Worker:** 대용량 데이터 처리 및 AI 추론 비동기 실행
- **Database / Storage:** 정형 데이터(RDBMS), 벡터/캐시 데이터(Redis/pgvector), 원본 파일(S3)

## 2. 기술 스택 선정 사유
| 영역 | 선정 기술 | 선정 이유 (대안 기술과의 비교) |
| :--- | :--- | :--- |
| Backend | | |
| Frontend / Mobile | | |
| Track (AI/IoT/Cloud) | | |
| Database | | |

## 3. 데이터베이스 ERD
<!-- 아래 경로를 지우고 ERD 다이어그램의 경로를 입력하세요. 이때 프로젝트 로트 디렉토리를 최상위 디렉토리로 하는 절대 경로 형식으로 입력해야 합니다. 또는 mermaid 코드블럭을 첨부하세요. -->
![ERD Diagram](/docs/erd.jpg)

### 주요 테이블 명세
- **`users`**: 사용자 계정 및 권한 정보 관리
- **`summaries` (핵심 도메인)**: 요청 원문 메타데이터, 요약 결과, 처리 상태(`PENDING`, `COMPLETED`, `FAILED`) 관리