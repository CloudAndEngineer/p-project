# 경쟁 서비스 분석

PRD v5 3-1 "지금 쓰는 대안과 한계"의 근거다. 설문(`docs/survey.md`)으로 확인한 문제를 기존 서비스가 왜 풀지 못하는지 같은 칸으로 비교한다.

- 확인일: 2026-12-14 (모든 항목 공통. 다르면 칸에 적음)
- **2026-12-19 다시 조사함(6장).** 1~4장 중 틀린 곳은 6-2에 모았다. PRD는 6장을 따른다
- 상태: **초안**. 앱 스토어 설명 · 공식 사이트 · 기사로 확인했다. 직접 설치해서 써 본 것은 아니다. "확인 필요" 칸은 앱을 깔아 보고 채운다
- 출처 등급: **공식**(회사 사이트 · 앱 스토어 설명 · 회사 도움말) · **기사**(언론 · 리뷰 사이트) · **사용자 리뷰**(앱 스토어 리뷰). 표의 칸마다 번호로 출처를 단다

## 1. 비교 칸

설문 문제(Q4)와 진입 장벽(Q9)에서 칸을 뽑았다.

| 칸 | 묻는 것 | 설문 근거 |
|---|---|---|
| 내 옷 | 내가 가진 옷으로 코디를 만드나, 파는 옷 · 남의 옷인가 | 교수님 피드백(추상적인 코디는 효용이 낮다) |
| 체형 | 내 체형을 반영하나 | Q4 체형 43.9% |
| 색 조합 | 상의 · 하의 색 조합을 골라 주나 | Q4 색 조합 45.5% |
| 날씨 | 날씨 · 기온을 반영하나 | Q4 날씨 · 계절 27.3% |
| 상황 | 자리(TPO)를 반영하나 | Q2 "날씨, 외출 목적" 37.9% |
| 친구 의견 | 친구에게 묻는 흐름이 있나 | Q4 꾸밈 정도 맞추기 24.2% |
| 사진 부담 | 얼굴 · 전신 사진이 필요한가 | Q9 얼굴 15.2% · 전신 13.6%만 제공 가능 |
| 가격 | 무료 / 유료 | — |

## 2. 비교표

O = 있음 · △ = 일부 또는 회사 주장만 있음 · X = 없음 · ? = 확인 필요

| 서비스 (유형) | 내 옷 | 체형 | 색 조합 | 날씨 | 상황 | 친구 의견 | 사진 부담 | 가격 |
|---|---|---|---|---|---|---|---|---|
| 에이클로젯 Acloset (옷장 앱 · 한국) | O 옷 사진 · 온라인 검색으로 등록 [1][2] | △ 회사 사이트에 "체형 분석" 문구, 방식 미공개 [2][3] | ? | O 지역 날씨로 추천 [1][2] | O TPO 테마 추천. 사용자 리뷰에 TPO가 캐주얼만 나온 오류 보고 [1] | △ 다른 사용자 옷장 구경 · 커뮤니티 [1]. 친구 투표는 ? | 옷마다 사진 등록. 얼굴 · 전신은 ? | 옷 100벌까지 무료, 넘으면 구독(금액 ?) [1][3] |
| Cladwell (옷장 앱 · 미국) | O [4] | ? | ? | O 예보 반영. 사용자 리뷰에 더운 날 맨투맨 추천 사례 [4] | ? | ? | 옷 등록 필요 [4] | 미국 기준 월 USD 7.99 · 연 59.99 [4] |
| Whering (옷장 앱 · 영국) | O 사진 · 쇼핑몰 이미지 · 상품 DB에서 추가 [5][6] | ? | ? | O 날씨 · 일정 · 여행에 맞춘 계획 [6] | △ 일정 · 이벤트 계획 [6] | ? | 낮음(상품 DB에서 고르면 사진 없이 등록) [5] | 무료 [5][6] |
| 무신사 AI 코디 추천 (쇼핑몰 · 한국) | X 파는 상품 추천 [7] | ? | ? | O [7] | O 출근룩 · 여행 같은 상황 질문 [7] | X | 없음 | 무료(구매 유도) |
| 자라 Try-on (브랜드 가상 피팅) | X 자라 상품만 [8][9] | O 얼굴 + 전신 사진으로 만든 아바타 [8] | X | X | X | ? | **높음**: 얼굴 · 전신 사진 필수 [8] | 무료(구매 유도) |
| Google Doppl (가상 피팅 앱 · 미국) | △ 아무 옷 사진 · 스크린샷 [10] | O 전신 사진에 입힘(또는 AI 모델) [10] | X | X | X | △ 저장 · 공유 [10] | **높음**: 전신 사진 [10] | 무료. **2026-04-30 종료** [11] |
| 기온별 옷차림 날씨 앱 (날씨 앱 · 한국) | X 기온 구간별 일반 안내 [12] | X | X | O | X | X | 없음 | 무료 |
| SNS · 커뮤니티 코디 사진 (인스타그램 · 핀터레스트 등) | X 남의 옷 | X 남의 몸 | △ 사진을 보고 따라 함 | X | △ 검색어로 | △ 메신저로 따로 사진을 보내 묻기 | 없음 | 무료 |

### 참고: 비교표에 넣지 않은 것

- **에이블리 AI 피팅룸**: 2025-07 기사에 생성형 AI 피팅룸 시범 운영 [13]. 2026 현황을 확인하지 못해 표에서 뺐다.
- **지그재그 AI 쇼핑 에이전트 '제피'**: 2026-11 팬츠 카테고리 일부 고객 시범 [14]. 파는 상품 추천이라 무신사와 같은 칸이다.
- **Jedid**: PRD 3-1에 이름이 있으나 검색으로 찾지 못했다. 앱 이름 · 출처를 아는 팀원이 확인하고, 없으면 PRD에서 지운다.

## 3. 표에서 보이는 것

1. **내 옷 + 날씨 + 상황은 이미 있다.** 옷장 앱(에이클로젯 · Cladwell · Whering)이 이미 한다. "가진 옷으로 매일 추천"만으로는 FitMe가 다르지 않다. PRD 2장의 "왜 지금" 가설은 이 부분을 고쳐야 한다.
2. **체형은 사진을 요구하는 서비스만 제대로 반영한다.** 자라 · Doppl은 얼굴 · 전신 사진을 받아 체형을 반영하지만, 설문에서 사진을 낼 수 있는 사람은 15.2% · 13.6%뿐이다(Q9). 옷장 앱의 체형 반영은 회사 주장 수준이다.
3. **색 조합을 따로 골라 주는 곳은 확인하지 못했다.** 설문에서 가장 큰 문제(Q4 45.5%)인데, 비교한 서비스 설명에서 색 조합 규칙이 드러나는 곳이 없다. 앱을 깔아 확인할 1순위 칸이다.
4. **친구에게 묻기는 서비스 밖에서 한다.** 투표 흐름을 가진 서비스를 찾지 못했다. 지금은 메신저로 사진을 보내 묻는다.
5. **가상 피팅은 쇼핑몰 쪽으로 모인다.** Google은 Doppl 앱을 1년이 안 돼 닫고 상품 목록 · 이미지 검색 안의 가상 피팅으로 옮겼다 [11]. 가상 피팅 단독 앱보다 "구매 직전 기능"으로 쓰인다.

## 3-1. 가상 피팅 벤치마킹 top 5

비교표가 "왜 FitMe인가"를 위한 것이라면, 이 절은 **잘되고 있는 가상 피팅 서비스에서 무엇을 배울지**를 위한 것이다. 고른 기준은 (1) 옷을 사람 · 아바타에 입혀 보여 준다, (2) 성과를 숫자로 확인할 수 있다(이용 · 매출 · 투자), (3) FitMe에 옮길 점이 있다. 숫자는 회사 발표 · 기사 그대로이며 독립 검증은 아니다.

| 순위 | 서비스 | 무엇을 하나 | 성과 근거 | FitMe와 닮은 점 |
|---|---|---|---|---|
| 1 | **Alta** (미국 · 앱) | 디지털 옷장 + 내 체형에 맞춘 아바타에 내 옷 · 살 옷을 입혀 코디. 영수증 메일 · 상품 DB · 사진으로 옷 등록. 팔로우 · 댓글 · 다시 코디하기 같은 소셜 | 사용자가 만든 코디 7억 개 · 아바타 2천만 개, 2026-10 시리즈 A 2천만 달러 [15] · 2025-06 시드 1,100만 달러 [16] | **가장 닮음.** 내 옷장 + 아바타 + 추천 |
| 2 | **자라 Try-On** (브랜드 · 앱/웹) | 얼굴 · 전신 사진으로 만든 아바타에 자라 옷을 입히고, 아바타가 걷고 자세를 바꿈 | 2025-12 중순 시작, 43개 시장, 7백만 세션 이상(인디텍스 2025 회계연도 실적 자료) [17] | 아바타에 입혀 보기 |
| 3 | **Google 가상 피팅** (검색 · 쇼핑) | 내 전신 사진 한 장에 쇼핑 그래프의 옷 수십억 벌을 입혀 봄. 별도 앱 Doppl은 2026-04-30에 닫고 검색 · 쇼핑 안으로 합침 | 미국에서 시작해 여러 나라로 확대 [18][11]. 이용 수치는 공개하지 않음 | 아무 옷 사진(스크린샷)으로 입혀 보기 = FitMe 구매 고민 |
| 4 | **에이블리 AI 옷입기 · AI 스타일** (쇼핑몰 · 한국) | 사진을 올리면 여러 스타일 옷을 입은 모습을 만들어 줌. 재미 · 공유용 콘텐츠 성격 | AI 옷입기: 2026-01~04 직전 같은 기간보다 매출 +55% · 이용자 +38% [19]. AI 스타일: 출시 두 달 대비 이용자 30배 · 매출 5배 [20] | 한국 20대 사용자 · 공유되는 결과 이미지 |
| 5 | **Doji** (미국 · 앱) | 셀카 6장 · 전신 2장으로 사실적인 아바타를 만들고(약 30분), 추천 옷이나 다른 사이트 옷 링크를 입혀 봄. 재미 · 소셜 중심 | 2025-05 시드 1,400만 달러(Thrive Capital 주도) [21]. **이용 수치는 없음**, 출시 때 초대제 | 아바타 + 추천 + 소셜 |

뺀 후보: **월마트 Be Your Own Model**(2022, 내 사진에 입히기. 전환율 수치를 공개하지 않음 [22]), **무신사**(가상 피팅이 AI 모델 착용 이미지라 내 사진 · 아바타가 아님), **Cladwell · Whering**(가상 피팅 없음, 비교표에만 둠). 5위는 성과 근거가 약해 월마트와 바꿀 수 있다.

### 5곳에서 보이는 것과 FitMe에 옮길 점

PRD 5장 원칙(MVP는 외부 이미지 AI를 쓰지 않음, 사진은 선택)을 지키는 안과, 원칙을 바꿔야 하는 안을 나눴다. **아래는 제안이다. PRD · UI에 넣을지는 팀이 정하고 별도 브랜치에서 반영한다.**

| # | 보이는 것 | 근거 | FitMe에 옮길 점 | 원칙 안에서 되나 |
|---|---|---|---|---|
| 1 | 옷 등록 수고를 줄이는 쪽이 이용을 키운다. Alta는 영수증 메일 · 상품 DB로 사진 없이 등록 | [15] | 빠르게 넣기(25개 품목)에 "산 곳 · 상품 링크로 넣기"를 더할지 검토 | O (링크 파싱은 서버 일, C와 상의) |
| 2 | 가상 피팅 단독 앱보다 "고르는 · 사는 순간" 안에 넣은 기능이 남는다. Google은 Doppl을 닫고 검색 안으로 옮김 | [11][18] | 아바타 입혀 보기를 따로 두지 말고 C3 코디 결과 · 구매 고민 안에서만 보여 주는 지금 구조를 유지. 발표 논리로 씀 | O |
| 3 | 사진 기반 서비스는 모두 얼굴 · 전신 사진을 요구한다(자라 · Google · Doji) | [8][10][21] | 사진 없이 고르기로 만드는 아바타를 차별점으로 앞세움(설문 Q9 15.2% · 13.6%) | O |
| 4 | 결과 이미지를 공유하게 만들면 이용이 늘어난다(에이블리 AI 스타일 · Alta 소셜) | [15][20] | 친구 투표 링크의 미리보기 이미지 · [결과 예시] 화면을 공유되기 좋게 다듬기. 투표 수 · 링크 열림을 KPI(카드 2)로 잼 | O |
| 5 | 아바타가 움직이면 실감이 커진다(자라) | [8][17] | 부록 B "움직이는 아바타"의 사례로 기록. 카드 7에서 비용 비교 | X (Post-MVP) |
| 6 | 사실적인 아바타는 만들기에 시간이 걸린다(Doji 약 30분) | [21] | FitMe는 고르기만으로 바로 아바타가 나온다는 점을 첫 화면 문구 후보로 | O |

## 3-2. 가상 피팅 고도화 후보 (실제 서비스가 쓰는 방식)

FitMe의 가상 피팅을 **옷 등록 → 아바타 만들기 → 아바타가 옷 입은 결과** 세 단계로 나눠, 실제 서비스가 각 단계를 어떻게 하는지와 우리가 쓸 수 있는 공개 모델 · API를 찾았다. 라이선스는 출처에 적힌 그대로이며, **쓰기 전에 각 저장소의 라이선스 원문을 다시 확인한다.** 이 표는 카드 7(가상 피팅 조사)의 첫 자료로도 쓴다.

### 단계별 후보

| 단계 | 지금 FitMe | 실제 서비스 사례 | 쓸 수 있는 것 | 라이선스 · 비용 | 사진 · 외부 전송 |
|---|---|---|---|---|---|
| 1. 옷 사진에서 옷 잘라 내기 | MediaPipe 셀피 분할 + 탭해서 추가(브라우저) | **Alta**: 8개 품목으로 여러 분할 모델을 비교해 Meta **SAM**을 골랐고, 유료 배경 제거 API보다 싸게 이미지 2천만 장을 처리 [23] | Meta SAM (서버, 또는 브라우저 실행 검증) | 오픈소스(무료) [23]. 정확한 라이선스는 저장소에서 확인 | 옷 사진만. 서버에서 돌리면 옷 사진이 서버로 감 |
| 2. 옷 정보(종류 · 소매 · 무늬 등) 뽑기 | 종류는 규칙, 모르는 속성은 R4 질문으로 받음 | Alta · 에이클로젯이 사진으로 자동 분류(방식 미공개) | **FashionCLIP**: 패션 이미지 70만 쌍으로 학습한 CLIP. 후보 문구("반소매 셔츠", "체크무늬")를 주면 고름(zero-shot) [24] | MIT [24]. CPU로도 돌아감(확인 필요) | 옷 사진만 |
| 3. 아바타 만들기 | 2D SVG 부품 조립, 고르기 또는 사진 분석 | **자라 · Doji**: 얼굴 · 전신 사진으로 사실적인 아바타. Doji는 약 30분 [8][21]. **Alta**: 체형에 맞춘 아바타, SAM 3D 실험 중 [15][23] | **Anny**(NAVER LABS): 키 · 체형 값으로 움직이는 3D 몸 모델, 사진 불필요 [25]. **SAM 3D Body**(Meta): 사진 한 장 → 3D 몸 [26] | Anny: Apache 2.0, 가입 없이 받음 [25]. SAM 3D Body: SAM License(Meta 자체 라이선스, 상업 조건 원문 확인 필요) [26]. **SMPL-X는 비상업 전용이라 뺀다** [27] | Anny는 사진 없음. SAM 3D Body는 전신 사진 |
| 4. 아바타 · 사람에게 옷 입히기(실사형) | 2D 옷 템플릿을 아바타에 덮음 | **Google · 자라 · 에이블리 · 월마트**: 사람 사진 + 옷 이미지 → 입은 사진(생성형 모델) [11][17][19][22] | **FASHN VTON v1.5** 직접 운영(GPU), 또는 **FASHN API** [28][29]. CatVTON · IDM-VTON · OOTDiffusion은 비상업이라 뺀다 [28] | FASHN VTON v1.5: Apache-2.0(2026-01, 원문 확인 필요) [28]. API: 장당 약 0.075~0.15달러(재판매처 · 비교 글 기준) [29] | 사람 사진 + 옷 사진. API면 외부 회사로 감 |

### FitMe에 맞춘 조합 (제안)

설문에서 사진을 낼 수 있는 사람은 얼굴 15.2% · 전신 13.6%다(Q9). 그래서 **사진 없이도 끝까지 되는 길**을 기본으로 두고, 사진은 원하는 사람만 쓴다.

| 안 | 흐름 | 좋은 점 | 걸리는 점 | 난이도 |
|---|---|---|---|---|
| A. 옷 등록만 고도화 | 옷 사진 → SAM으로 잘라 내기 → FashionCLIP으로 종류 · 소매 · 무늬 자동 채움 → R4 질문 수 줄이기 | 사용자 수고가 바로 준다. 아바타 · 추천 구조를 안 바꾼다. 옷 사진만 쓴다 | 서버에 Python 추론 서비스가 하나 생긴다(지금 계획은 Spring Boot 하나) | 중 |
| B. 3D 아바타 | 1-1~1-10에서 고른 키 · 체형 값 → Anny 3D 몸 → 브라우저(three.js 등)로 돌려 보기. 옷은 우선 2D 템플릿 텍스처 | 사진 없이 3D. 교수님 피드백(3D · 움직이는 아바타)에 답한다 | 옷을 3D 몸에 자연스럽게 입히는 일(옷 3D화)이 가장 어렵다. 지금 2D 에셋을 다시 만든다 | 상 |
| C. 실사형 입혀 보기 | C3에서 [실제처럼 보기] → (전신 사진을 낸 사람) 내 사진 + 내 옷 PNG → FASHN → 입은 사진 1장 | 결과가 가장 실감 난다. 벤치마킹 5곳 중 4곳의 방식 | 사진 · 외부 전송 동의, 장당 비용, GPU · 대기 시간. 사진이 없는 85%는 못 쓴다 | 중(API) · 상(직접 운영) |
| C'. 아바타에 실사형 입혀 보기 | 사진 대신 **아바타를 사람처럼 그린 이미지**를 VTON 입력으로 | 사진 없이 실사형에 가까운 결과 | 실제로 되는지 확인한 자료가 없다. 실험 필요 | 실험 |

추천 순서: **A → C(사진 낸 사람만, 동의 · 비용 상한) → B.** A는 원칙(외부 이미지 AI 없음)을 거의 안 건드리고 바로 체감된다. C는 PRD 5장 원칙을 바꿔야 하므로 팀 결정이 먼저다. B는 에셋을 다시 만들어야 해서 가장 오래 걸린다.

### PRD에서 바꿔야 하는 것 (넣기로 하면)

- 5장 원칙 "MVP는 LLM과 외부 이미지 AI를 쓰지 않는다"와 8-1 "LLM · 외부 이미지 AI 없음(확정)": 안 C를 넣으려면 바꾼다
- 8-2 시스템 구성: Python 추론 서비스(옷 분할 · 속성, VTON 호출)를 더한다
- 부록 B "실사형 가상 피팅 · 3D 아바타 — 구현 검토": "비상업 라이선스"라는 이유는 FASHN VTON v1.5 · Anny로 일부 풀린다. GPU 비용 · 사진 외부 전송은 남는다
- 9장 데이터 · 저작권: 모델 라이선스 원문 확인을 넣는다

## 4. 서비스 출발점 (PRD 3장 앞 절 초안)

PRD에 넣기 전 초안이다. 주장마다 설문 문항이나 위 비교표 칸을 붙였다.

> **문제.** 대학생이 옷을 고를 때 가장 막히는 곳은 상의 · 하의 색 조합(Q4 45.5%)과 내 체형에 맞는 옷(Q4 43.9%)이다. 고르는 시간은 대부분 10분 안이라(Q3 63.6%) 시간보다 "고르기 어려움"이 문제다.
>
> **기존 서비스의 한계.**
> - 옷장 앱은 내 옷 · 날씨 · 상황으로 추천하지만(비교표: 에이클로젯 · Cladwell · Whering의 내 옷 · 날씨 · 상황 칸), 색 조합 규칙과 체형 반영은 드러나지 않는다(색 조합 · 체형 칸).
> - 가상 피팅은 체형을 반영하지만 얼굴 · 전신 사진이 필요하고(자라 · Doppl의 사진 부담 칸), 사진을 낼 수 있는 사람은 얼굴 15.2% · 전신 13.6%뿐이다(Q9). 그리고 파는 옷만 입힌다(내 옷 칸).
> - 쇼핑몰 AI 추천은 날씨 · 상황을 묻지만 파는 상품을 고른다(무신사 내 옷 칸).
> - 친구에게 묻는 일은 서비스 밖 메신저에서 한다(친구 의견 칸). 그런데 꾸밈 정도 맞추기는 24.2%가 겪는 어려움이다(Q4).
>
> **FitMe가 다른 점.** 사진 없이 고르기만으로 만든 아바타(Q9 스타일 87.9% · 키/몸무게 84.8% · 체형 74.2%)에 **내 옷**을 입히고, **색 조합 점수와 몸 보완 점수**로 코디를 고르며, 애매하면 **로그인 없는 친구 투표**로 넘긴다. 이 셋을 한곳에서 하는 서비스는 비교표에서 찾지 못했다.

넣을 때 할 일

- PRD 2장 "왜 지금"의 가설 문장을 3번 발견에 맞게 고친다("이미 가진 옷 기준"만으로는 차별점이 아님)
- PRD 3-1의 "(팀 추정)"을 지우고 이 비교표를 가리킨다
- 색 조합 · 친구 투표 칸의 "?"를 앱을 깔아 채운 뒤에 "찾지 못했다"를 확정 문장으로 바꾼다

## 5. 남은 확인 (앱 설치)

| 서비스 | 확인할 칸 |
|---|---|
| 에이클로젯 | 색 조합 규칙 · 체형 입력 방식(사진인가 고르기인가) · 친구 공유/투표 · 구독 금액 |
| Whering | 체형 · 색 조합 · 친구 공유 |
| Cladwell | 체형 · 색 조합 · 상황 |
| 자라 Try-on | 한국 앱에서 되는지 |

## 6. 다시 조사 (2026-12-19)

1~4장 이후 옷장 앱들이 가상 착용 · 투표를 붙였다. 옷장 앱 · 가상 피팅 · 친구 투표 세 갈래로 나눠 다시 찾고, 차별점 문장을 반대 입장에서 한 번 더 검증했다. 앱 스토어 설명 · 공식 사이트 · 기사 기준이고 앱을 깔아 써 보지는 않았다. "확인 못 함"은 공개 자료에서 찾지 못했다는 뜻이다.

### 6-1. 결론

- 옷장 추천 · 내 옷 가상 착용 · 친구 투표는 **각각은 이미 있다**. FitMe의 차별점은 이 셋을 **사진 없이 한 흐름으로** 묶은 데 있다.
- 내 옷을 사람 모습에 입혀 보는 서비스는 모두 얼굴이나 전신 사진을 받는다. 사진 없이 고르는 모델은 월마트처럼 쇼핑몰 상품에만 있다.
- 추천 점수 · 피드백을 주는 앱은 있지만, 채점 기준을 공개한 곳은 찾지 못했다.
- 설치 · 가입 없는 링크 투표는 있다(Clueless Style · 월마트 Shop with Friends). 다만 직접 입고 찍은 사진이나 쇼핑몰 상품이 대상이고 옷장 · 추천이 없다.
- 구성이 가장 비슷한 앱은 **뷰티 AI**, 국내에서 가장 큰 앱은 **에이클로젯**, 해외에서 가장 가까운 앱은 **Alta**다.

### 6-2. 1~4장에서 바뀐 것

| 1~4장 내용 | 바뀐 사실 |
|---|---|
| 가상 피팅은 파는 옷만 입힌다 | 에이클로젯 · Alta · Fitted · Indyx · 뷰티 AI가 내 옷을 입혀 본다 [R1][R3][R6][R7][R9] |
| 친구에게 묻는 흐름을 가진 서비스를 찾지 못했다 | 뷰티 AI(v1.3.16) · Fits는 앱 안 투표, Clueless Style · Shop with Friends는 링크 투표가 있다 [R9][R8][R11][R12] |
| 색 조합을 골라 주는 곳이 없다 | 뷰티 AI가 "색상 조화"를 내세운다. 에이클로젯 · Cladwell은 퍼스널 컬러 · 팔레트를 준다 [R9][R1] |
| 에이클로젯 아바타 · 입혀 보기 없음 | 전신 사진 1장으로 내 옷 · 추천 코디를 입혀 본다. 앱 스토어 설명은 400만 사용자 [R1][R2] |
| Google Doppl | 앱은 2026-04-30에 닫고, 검색 · 쇼핑 가상 피팅을 2026-06-02 국내에 냈다. 전신 사진 1장 필요 [R13] |

### 6-3. 가까운 서비스

| 서비스 | 내 옷 | 사진 부담 | 추천 | 친구 의견 | 한국 |
|---|---|---|---|---|---|
| 뷰티 AI: 코디 & 스마트 옷장 | O 사진 등록 | 착용은 본인 사진 또는 마네킹 | 날씨 · 상황 · 색상 조화 · 체형, 스타일 점수(기준 미공개) | 친구 투표(투표자 설치 여부 확인 못 함) | O, 개인 개발 · 평점 수 적음 [R9] |
| 에이클로젯 | O 사진 · 검색 · 구매내역 | 착용에 전신 사진 1장 | 날씨 · 일정, 핏 진단 | 커뮤니티. 투표 찾지 못함 | O, 400만 사용자 주장 · 구독 월 3,900원부터 [R1][R2] |
| Alta | O 사진 · 영수증 메일 · 상품 DB | 얼굴 사진으로 시작, 전신 선택 | 날씨 · 일정 · 이벤트 | 팔로우 · 댓글 · 리스타일. 투표 찾지 못함 | 스토어는 있으나 영어만 [R3][R4][R5] |
| Fitted · Indyx · Fits | O | 얼굴 · 전신 사진 | Fitted: 날씨 · 상황 | Fits: 앱 안 투표 | 확인 못 함 [R6][R7][R8] |
| Google 가상 피팅 · 자라 · 에이블리 | X 판매 상품 | 전신 · 얼굴 사진 필수 | X | 공유만 | Google · 에이블리 O, 자라 국내 확인 못 함 [R13][R14][R15] |
| Clueless Style · 월마트 Shop with Friends | X | 내가 입고 찍은 사진 / 고른 모델 | X | 설치 · 가입 없는 링크 투표 · 반응 | 확인 못 함 [R11][R12][R16] |
| 카카오톡 채팅방 투표 | X | 갈아입고 찍은 사진 | X | 사진 투표 · 익명 선택 | O [R17] |

### 6-4. 남은 확인 (앱 설치)

1. 뷰티 AI: 친구 투표에 앱 설치 · 로그인이 필요한지, 체형 입력 방식
2. Alta: 얼굴 사진 없이 치수만으로 아바타가 만들어지는지
3. 에이클로젯: 친구 투표 기능이 있는지

### 6-5. 출처 (2026-12-19 확인)

- [R1] 에이클로젯 App Store(한국) https://apps.apple.com/kr/app/id1542311809 · 공식 https://www.acloset.app/
- [R2] Acloset Magazine, AI Try On (2026-02-23) https://www.acloset.app/magazine/try-before-you-buy-how-ai-virtual-try-on-eliminates-shoppin
- [R3] Alta 블로그 Virtual Dressing Room (2025-08-20) https://www.altadaily.com/blog/virtual-dressing-room
- [R4] Alta 블로그 Community https://www.altadaily.com/blog/community
- [R5] Alta App Store(한국, 영어만) https://apps.apple.com/kr/app/id6481705400
- [R6] Fitted https://apps.apple.com/us/app/-/id6596771952
- [R7] Indyx https://apps.apple.com/us/app/-/id1599179405
- [R8] Fits https://apps.apple.com/us/app/-/id6447482321
- [R9] 뷰티 AI: 코디 & 스마트 옷장 https://apps.apple.com/kr/app/id6746948679
- [R11] Clueless Style https://apps.apple.com/us/app/id6758859734
- [R12] Shop with Friends https://apps.apple.com/us/app/-/id6736480762
- [R13] Google 가상 피팅 국내 출시 (2026-06-02) https://blog.google/intl/ko-kr/company-news/try-on-ai-shopping-kr/
- [R14] 자라 Try-On https://fashn.ai/blog/how-to-add-virtual-try-on-to-your-store-like-zara
- [R15] 에이블리 AI 옷입기 (2025-07) https://www.newsis.com/view/NISX20250724_0003264943
- [R16] 월마트 Shop with Friends https://tech.walmart.com/content/walmart-global-tech/en_us/news/articles/from-concept-to-reality-the-journey-of-shop-with-friends.html
- [R17] 카카오톡 투표 https://www.kakaocorp.com/page/detail/7997

## 출처

| # | 출처 | 등급 | 확인일 |
|---|---|---|---|
| 1 | [에이클로젯 - AI 디지털 옷장, App Store(한국)](https://apps.apple.com/kr/app/%EC%97%90%EC%9D%B4%ED%81%B4%EB%A1%9C%EC%A0%AF-ai-%EB%94%94%EC%A7%80%ED%84%B8-%EC%98%B7%EC%9E%A5/id1542311809) | 공식 · 사용자 리뷰 | 2026-12-14 |
| 2 | [Acloset 공식 사이트](https://www.acloset.app/) | 공식 | 2026-12-14 |
| 3 | [iTechGuides: Acloset](https://www.itechguides.com/products/acloset/) | 기사 | 2026-12-14 |
| 4 | [Cladwell, App Store(미국)](https://apps.apple.com/app/id1140550878) | 공식 · 사용자 리뷰 | 2026-12-14 |
| 5 | [Whering, App Store(영국)](https://apps.apple.com/gb/app/whering-your-digital-wardrobe/id1519461680) | 공식 | 2026-12-14 |
| 6 | [iTechGuides: Whering](https://www.itechguides.com/products/whering/) | 기사 | 2026-12-14 |
| 7 | [헤럴드경제: "내일 출근룩 추천해줘"…무신사, 카카오톡 서비스 첫선 (2026-03-23)](https://www.heraldk.com/article/2026032317473837764) | 기사 | 2026-12-14 |
| 8 | [52Spain: Zara Launches AI Virtual Fitting Room in Spain](https://www.52spain.com/d/130605-Zara-Launches-AI-Virtual-Fitting-Room-in-Spain-Allowing-Mobile-App-Users-to-Generate-a-Digital-Avatar-and-Preview-How-Clothes-Fit) | 기사 | 2026-12-14 |
| 9 | [Woman & Home: Zara virtual try-on 사용기](https://www.womanandhome.com/fashion/fashion-news/i-was-sceptical-about-zaras-new-virtual-try-on-tool-but-it-really-impressed-me-its-fun-and-takes-all-the-guesswork-out-of-online-shopping) | 기사 | 2026-12-14 |
| 10 | [Google 블로그: Try on looks and discover your style with Doppl (2025-06)](https://blog.google/technology/google-labs/doppl/) | 공식 | 2026-12-14 |
| 11 | [Google Labs 도움말: Download items in Doppl before app shuts down](https://support.google.com/labs/answer/16537062?hl=en) | 공식 | 2026-12-14 |
| 12 | [기온별 옷차림, App Store(한국)](https://apps.apple.com/kr/app/%EA%B8%B0%EC%98%A8%EB%B3%84-%EC%98%B7%EC%B0%A8%EB%A6%BC/id1600447075) | 공식 | 2026-12-14 |
| 13 | [뉴시스: '입어보는 경험'까지 앱으로…패션플랫폼, 'AI 가상피팅' 속속 시동 (2025-07-24)](https://www.newsis.com/view/NISX20250724_0003264943) | 기사 | 2026-12-14 |
| 14 | [MTN: 지그재그, AI 에이전트 도입 (2026-11-17)](https://news.mtn.co.kr/article/2026111711091899840) | 기사 | 2026-12-14 |
| 15 | [Fortune: Alta raises $20 million Series A from Forerunner (2026-10-22)](https://fortune.com/2026/10/22/alta-ai-fashion-app-series-a-20-million-forerunner-rent-the-runway/) | 기사 | 2026-12-14 |
| 16 | [FashionUnited: Alta raises $11 million in seed funding (2025-06)](https://fashionunited.com/news/business/alta-raises-11-million-in-seed-funding-for-ai-powered-personal-shopping-styling-app/2025061766632) | 기사 | 2026-12-14 |
| 17 | [인디텍스 2025 회계연도 실적 자료(PDF)](https://www.inditex.com/itxcomweb/api/media/1da2c9d1-dbca-49fb-9563-982a8a27fae6/INDITEXFullYear2025.pdf?t=1773210710336) | 공식 | 2026-12-14 |
| 18 | [Google: Shopping AI updates — try on (2025)](https://blog.google/products-and-platforms/products/shopping/back-to-school-ai-updates-try-on-price-alerts/) | 공식 | 2026-12-14 |
| 19 | [아시아타임즈: AI 입은 패션플랫폼…추천·가상피팅으로 '실적' 증명했다 (2026-05-13)](https://www.asiatime.co.kr/article/20260513500283) | 기사 | 2026-12-14 |
| 20 | [ZDNet Korea: 에이블리, 'AI 스타일' 이용자 수 30배↑ (2026-01-06)](https://zdnet.co.kr/view/?no=20260106091812) | 기사(회사 발표) | 2026-12-14 |
| 21 | [TechCrunch: Doji raises $14M to make virtual try-ons fun through AI avatars (2025-05-15)](https://techcrunch.com/2025/05/15/doji-raises-14m-to-make-virtual-try-ons-fun-through-ai-avatars) | 기사 | 2026-12-14 |
| 22 | [TechCrunch: Walmart introduces virtual try-on tech which uses customers' own photos (2022-09-14)](https://techcrunch.com/2022/09/14/walmart-introduces-virtual-try-on-tech-which-uses-customers-own-photos-to-model-the-clothing) | 기사 | 2026-12-14 |
| 23 | [Meta AI 블로그: How Alta Daily Uses Meta's Segment Anything to Reimagine the Digital Closet (2026-04)](https://ai.meta.com/blog/alta-daily-fashion-app-segment-anything/) | 공식(Meta) | 2026-12-14 |
| 24 | [FashionCLIP 논문(arXiv 2204.03972)](https://arxiv.org/abs/2204.03972) · [fashion-clip PyPI](https://pypi.org/project/fashion-clip) | 공식 | 2026-12-14 |
| 25 | [NAVER LABS Europe: Anny, a free-to-use 3D human parametric model](https://europe.naverlabs.com/blog/anny-a-free-to-use-3d-human-parametric-model-for-all-ages/) | 공식 | 2026-12-14 |
| 26 | [Meta AI: SAM 3D](https://ai.meta.com/blog/sam-3d/) · [facebookresearch/sam-3d GitHub](https://github.com/facebookresearch/sam-3d) | 공식 | 2026-12-14 |
| 27 | [vchoutas/smplify-x GitHub(라이선스)](https://github.com/vchoutas/smplify-x) | 공식 | 2026-12-14 |
| 28 | [open-virtual-try-on-models: 라이선스별 정리(2026-10-19 확인)](https://github.com/XQ0820/open-virtual-try-on-models) · [FASHN 블로그: Best Open-Source Virtual Try-On Models in 2026](https://fashn.ai/blog/comparing-the-top-4-open-source-virtual-try-on-viton-models) | 커뮤니티 · 업체 글 | 2026-12-14 |
| 29 | [fal.ai: FASHN Try-On v1.5](https://fal.ai/models/fal-ai/fashn/tryon/v1.5) · [FASHN API 요금 도움말](https://help.fashn.ai/plans-and-pricing/api-pricing) | 재판매처 · 공식 | 2026-12-14 |
