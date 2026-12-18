# 값 지도: 옷 · 사진 · 입력 · 추천

**이 문서의 쓰임:** 서비스가 다루는 값이 어디서 오고 어디에 쓰이는지 한 곳에서 찾는다. 값의 정의와 규칙은 각 설계 문서에 한 번만 쓰고, 여기서는 **위치만** 안내한다.

## 1. 옷 한 벌의 값

| 값 | 내용 | 정의 위치 |
|---|---|---|
| 슬롯 (5) | 상의 · 하의 · 아우터 · 원피스 · 신발 | [wardrobe.md](wardrobe.md) 1-2 |
| 종류 (25) | 상의 6 · 하의 7 · 아우터 5 · 원피스 2 · 신발 5 (코드 `Catalog` · `garments.js`와 같은 값) | [wardrobe.md](wardrobe.md) 1-2 |
| 속성 (4) | 넥라인 · 기장 · 핏 · 허리 높이. 종류마다 고를 수 있는 값이 다르다 | [wardrobe.md](wardrobe.md) 1-5 |
| 색 | 기본색 12 × 밝기 5 = 60칸 + hex. 화면에는 일상 색 이름 | [wardrobe.md](wardrobe.md) 1-9 |
| 보온 · 격식 | 종류마다 정한 값(0~5 · 1~5). 추천 계산에 쓴다 | [recommendation.md](recommendation.md) 3-1 |
| 계절 | 봄 · 여름 · 가을 · 겨울 | [wardrobe.md](wardrobe.md) 1-5 |

넣지 않는 것(가방 · 모자 · 액세서리 · 속옷 등)은 [wardrobe.md](wardrobe.md) 1-2에 있다.

## 2. 옷 사진에서 자동으로 뽑는 값

사진은 브라우저 안에서만 분석한다(MVP, LLM 없음). 자동 값은 **확신 기준**(1-7)을 통과해야 그대로 쓰고, 못 넘으면 사용자에게 묻는다.

| 값 | 자동 | 사용자 확인 | 정의 위치 |
|---|---|---|---|
| 사진 종류 · 사람 수 | 자동 | — (저장하지 않음) | [wardrobe.md](wardrobe.md) 1-5 |
| 옷 영역 | 자동 제안 | 체크 · 탭 · 직접 자르기 | [wardrobe.md](wardrobe.md) 1-5 |
| 종류 · 세부 종류 | 자동 | 확신이 낮으면 질문 | [wardrobe.md](wardrobe.md) 1-5 · 1-7 |
| 대표색 · 보조색 | 자동 | R3에서 확인 | [wardrobe.md](wardrobe.md) 1-9 |
| 넥라인 · 기장 · 핏 · 허리 높이 | 자동 | 확신이 낮으면 질문 | [wardrobe.md](wardrobe.md) 1-5 |

뽑지 않는 값(브랜드 · 가격 · 사이즈 · 소재 · 사람의 체형 · 얼굴)도 [wardrobe.md](wardrobe.md) 1-5에 있다.

## 3. 아바타 값: 어디에 쓰나

사진은 아바타를 닮게 만드는 데만 쓰고 값을 채우지 않는다(채택 · 구현 전). 사진 경우마다 무엇을 묻는지는 [avatar.md](avatar.md) 1-2-2에 한 곳만 있다.

| 값 | 아바타 | 코디 추천 |
|---|---|---|
| 성별 (필수) | 씀 | 안 씀 |
| 피부톤 · 머리 길이 · 머리색 · 앞머리 · 안경 | 얼굴 사진이 없을 때 씀 | 안 씀 |
| 체격 · 체형 (선택) | 전신 사진이 없을 때 씀 | 씀([recommendation.md](recommendation.md) 5-3) |
| 얼굴 · 전신 사진 (선택) | 동의하면 참조로 씀 | 안 씀 |
| 키 · 퍼스널컬러 | 묻지 않음 | 안 씀 |

## 4. 코디 추천에 반영되는 요소

| 순서 | 요소 | 값 | 정의 위치 |
|---|---|---|---|
| 1 | 날씨 | 기온 구간 · 겹 수 · 강수 · 계절 | [recommendation.md](recommendation.md) 2-1 · [weather.md](weather.md) |
| 2 | 빼기 (X1~X5) | 비 · 추위 · 더위 · 자리 조건에 맞지 않는 옷 | [recommendation.md](recommendation.md) 5-1 |
| 3 | 상황 칩 | 일상 · 데이트·소개팅 · 발표·면접 · 여행·축제 · 운동 · 하객·행사 (6) | [recommendation.md](recommendation.md) 3-2 |
| 4 | 상황 추천 · 피할 옷 | 종류별 +2(최대 +4), −5 | [recommendation.md](recommendation.md) 3-3 · 5-2 |
| 5 | 보완 칩 | 머리 크기 · 어깨 · 팔뚝 · 허리·배 · 하체 · 종아리 · 키·다리 · 체격 (칩 11개, 팔뚝은 점수 없음) | [recommendation.md](recommendation.md) 4-2 · 5-3 |
| 6 | 체형 기본 규칙 | 체형별 하의 핏 ±2 (보완 칩이 없을 때만) | [recommendation.md](recommendation.md) 5-3 |
| 7 | 색 조합 | 포인트 색 수(0~3개 이상) | [recommendation.md](recommendation.md) 5-2 · [wardrobe.md](wardrobe.md) 1-9 |

- 점수 배점은 [recommendation.md](recommendation.md) 5-2에 있고, 만점 합계는 87점이다(화면에는 보이지 않는다). 가중치는 확정(이슈 66).
- **추천에 쓰지 않는 값:** 키 점수, 퍼스널컬러 · 피부톤 점수, 새 옷 점수.

## 5. 찾는 순서

- 옷 한 벌이 무엇인지 → 1장
- 사진으로 무엇을 읽는지 → 2장(옷), 3장(얼굴 · 몸)
- 추천 결과가 왜 그렇게 나오는지 → 4장
- 값의 정확한 정의와 이유 → 각 항목 링크
