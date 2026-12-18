# 1번 브랜치 사진 프롬프트

견본 옷 사진은 옷 종류 · 속성이 정해진 뒤에 만든다. 여기에는 지금 만들 사진의 프롬프트만 둔다.

- 공통: 사람은 모두 AI로 만든 가상 인물이고, 로고 · 글자 · 워터마크는 넣지 않는다.
- 크기 · 형식은 맞지 않아도 된다. 받은 뒤 규격에 맞게 줄이고 바꾼다(첫 화면 webp 1024×1536, 테스트 JPEG 긴 변 1500~2000px · 1MB 이하).
- 만든 도구 · 날짜를 알려 주면 아래 "생성 기록"에 적는다.
- 프롬프트는 영어가 결과가 더 안정적이라 영어로 쓴다. 부정 프롬프트 칸이 있으면 공통 부정 프롬프트를 넣는다.

공통 부정 프롬프트

```
text, letters, logo, brand name, watermark, signature, pattern print on clothes, extra fingers, distorted hands, deformed face, cropped head
```

## 1. 첫 화면 예시 사진 3장 (BEST 2026-12-17 · 다른 코디 2026-12-18)

코디는 예시 옷장 7벌로 실제 추천 계산(데이트·소개팅, 12° 맑음)을 돌린 결과다(`frontend/src/features/auth/model/example.js` 맨 위 설명).

- **BEST(트위드):** 여성 예시 모델(`frontend/src/assets/avatar/sample-model.jpg`)에 FASHN `tryon-max`(balanced · 1k)로 트위드 코디 사진의 옷을 모두 입혔다. 결과 848×1264를 1024×1536으로 키워 webp로 바꿨다.

```
Use every distinct garment in the product image to replace the matching item on the person: top, outerwear, bottom and shoes. Match the exact fabric color, texture, collar, sleeves, length and cut. Preserve the face, hair, full-body pose, framing and the light gray studio background of the person image.
```

- **다른 코디 1 · 2:** BEST 사진을 사람 사진으로 두고, 바뀌는 옷만 앱과 같은 방식(빠른 옷장 견본 사진에 색을 입혀 옷 판 한 장으로)으로 `tryon-max`(balanced · 1k)에 넣었다. 설명문은 앱의 입혀 보기 설명문(`FittingService.outfitPrompt`)에 그대로 둘 옷을 적은 한 문장을 더했다. 결과를 1024×1536 webp로 바꿨다.

```
(다른 코디 1: 베이지 면바지 · 흰 스니커즈) … Replace the tweed mini skirt with the straight beige cotton trousers (full length, to the ankle) and the long boots with the sneakers; keep the original cropped tweed jacket and the ivory inner top.
(다른 코디 2: 연회색 카디건 · 흰 스니커즈) … Replace the cropped tweed jacket with the light gray cardigan and the long boots with the sneakers; keep the original ivory inner top and the tweed mini skirt.
```

## 2. 테스트용 옷 사진 (`qa/photos/`)

겹치는 사진을 빼서 6장만 만들었다(뺀 이유는 [README.md](README.md)). 09는 01을 흐리게 만든 사진이라 프롬프트가 없다.

| 파일 이름 | 프롬프트 |
|---|---|
| `01-navy-sweatshirt-flat.jpg` | `Top-down smartphone photo of a plain navy crew-neck sweatshirt laid flat on a light wooden floor, whole garment visible, natural indoor light.` |
| `03-light-trench-light-cloth.jpg` | `Smartphone photo of a light beige trench coat laid flat on a light cream bed sheet, the coat and the sheet are similar in color, whole coat visible, soft daylight.` |
| `04-floral-dress-hanger.jpg` | `Smartphone photo of a floral print midi dress on a hanger hanging on a door, whole dress visible, natural indoor light.` |
| `06-striped-tee-right-edge.jpg` | `Smartphone photo of a plain striped short-sleeve tee laid flat on a wooden floor, placed at the far right of the frame so the right part of the tee is cut off by the photo edge.` |
| `07-worn-long-sleeve-full.jpg` | `Full-body smartphone photo of a young person standing straight with arms down, wearing a plain long-sleeve gray top with long sleeves whose cuffs reach below the hips, dark jeans and white sneakers, head to toes visible, facing the camera.` |
| `08-knit-upper-body.jpg` | `Upper-body smartphone photo of a young person wearing a plain cream knit sweater, framed from the head to the waist, no trousers visible, facing the camera.` |

## 3. 테스트용 아바타 사진 (`qa/photos/`)

10번을 먼저 만들고, 11 · 13번은 10번을 참고 이미지로 넣어 같은 인물로 만든다.

| 번호 | 파일 이름 | 프롬프트 |
|---|---|---|
| 10 | `10-face-front.jpg` | `Front-facing smartphone selfie of a young Korean woman, face and forehead fully visible, neutral expression, no glasses, no hat, even daylight, plain light background.` |
| 11 | `11-face-glasses.jpg` | `The same woman as the reference image, same framing and light, now wearing glasses with thick dark frames.` |
| 12 | `12-face-side-dark.jpg` | `Smartphone photo of a young woman's face turned to the side in profile, in a dim room with low light.` |
| 13 | `13-body-front.jpg` | `The same woman as the reference image, full-body front photo standing straight, arms slightly away from the body, wearing a fitted plain tee and slim jeans, head to toes visible, plain light background.` |
| 14 | `14-body-feet-cut.jpg` | `Full-body front photo of a young woman standing straight, the photo is cropped at the ankles so the feet are cut off, plain light background.` |

## 4. 남성 예시 모델 사진 (아바타 자리)

내 모델이 없을 때 보이는 예시 모델의 남성판이다. 지금 여성판(`frontend/src/assets/avatar/sample-model.jpg`, 848×1264)과 옷 · 자세 · 배경을 맞춘다. 여성판을 참고 이미지로 넣으면 더 잘 맞는다.

```
Full-body studio photo of a Korean man in his early 20s, about 175 cm, average build, short neat black hair, neutral expression, standing straight facing the camera, arms relaxed at his sides. Wearing a plain white crew-neck short-sleeve tee, light heather gray cotton shorts, plain white sneakers. Seamless light gray studio background, soft even lighting, whole body from head to toes visible, centered. Portrait 2:3, photorealistic, no logos or text.
```

- 만든 파일: `frontend/src/assets/avatar/sample-model-male.jpg`(832×1248). 다른 이미지 AI로 만들었고 문서(`avatar.md` 1-11, 용어집)도 그렇게 고쳤다.

## 생성 기록

| 사진 | 도구 | 날짜 | 비고 |
|---|---|---|---|
| 첫 화면 예시 3장 | FASHN tryon-max (balanced · 1k) | 2026-12-17 | 1장에 1번씩 3번 호출, 다시 만들지 않음 |
| 테스트 사진 11장 | 이미지 생성 AI (도구 이름 확인 필요) | 2026-12-17 | 원본 1728×2304 PNG를 1500×2000 JPEG로 줄임. 오른쪽 아래 ✦ 표시는 지웠다 |
| 남성 예시 모델 | 이미지 생성 AI (여성판 참고) | 2026-12-17 | 832×1248. 오른쪽 아래 ✦ 표시는 지웠다 |
