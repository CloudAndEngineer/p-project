// 코디 준비 ② 어떻게 보이고 싶나요: 부위 8개와 희망 방향 칩. 부위마다 하나만 고른다.
// 칩을 고르면 실제로 적용되는 팁 한 줄(WISH_TIPS)을 보여 준다. 팁은 추천 엔진(recommend/Engine.java chipRules · mockGarments.js)이
// 실제로 보는 속성만 말한다. 엔진과 문구를 바꾸면 여기도 같이 바꾼다.

import { isRetiredChip } from '../../../shared/model/styleTips.js'

export const WISH_PARTS = [
  { part: 'HEAD', label: '머리 크기', dirs: [['SMALLER', '작아 보이게']] },
  { part: 'SHOULDER', label: '어깨', dirs: [['WIDER', '넓어 보이게'], ['NARROWER', '좁아 보이게']] },
  { part: 'ARM', label: '팔뚝', dirs: [['SLIMMER', '가늘어 보이게']] },
  { part: 'WAIST', label: '허리·배', standalone: true, dirs: [['COVER_BELLY', '배 주변이 덜 부각되게']] },
  { part: 'LOWER', label: '하체', dirs: [['SLIMMER', '가늘어 보이게'], ['VOLUME', '볼륨 있어 보이게']] },
  { part: 'CALF', label: '종아리', dirs: [['SLIMMER', '가늘어 보이게']] },
  { part: 'LEGS', label: '키·다리', dirs: [['LONGER', '길어 보이게']] },
  { part: 'BUILD', label: '체격', dirs: [['BIGGER', '있어 보이게'], ['SLIMMER', '슬림해 보이게']] },
]

export const wishLabel = (part, direction) => {
  const p = WISH_PARTS.find((x) => x.part === part)
  const d = p?.dirs.find(([code]) => code === direction)
  // 결과 · 추천 이유(Engine CHIP_LABEL)와 같은 이름. 허리·배는 방향 이름만으로 뜻이 서서 부위 이름을 붙이지 않는다.
  return p && d ? (p.standalone ? d[1] : `${p.label} ${d[1]}`) : ''
}

// 고르면 추천에 실제로 적용되는 것(Engine.chipRules와 같은 조건). 옷장에 그 옷이 없거나 속성이 비어 있으면 적용되지 않는다.
export const WISH_TIPS = {
  'HEAD:SMALLER': 'V넥 상의를 먼저 고르고, 터틀넥은 뒤로 미뤄요',
  'SHOULDER:WIDER': '보트넥 상의와 재킷을 먼저 골라요',
  'SHOULDER:NARROWER': '재킷을 먼저 고르고, 보트넥 상의는 뒤로 미뤄요',
  'ARM:SLIMMER': '코디 결과에서 스타일 팁으로 알려 드려요',
  'WAIST:COVER_BELLY': '어두운 색 상의와 V넥 상의를 먼저 골라요',
  'LOWER:SLIMMER': '허리선이 높은 하의를 먼저 고르고, 긴 상의와 와이드 하의를 함께 입는 조합은 뒤로 미뤄요',
  'LOWER:VOLUME': '치마 · 와이드 하의와 부츠를 먼저 고르고, 슬림핏 하의는 뒤로 미뤄요',
  'CALF:SLIMMER': '부츠를 먼저 골라요',
  'LEGS:LONGER': '허리선이 높은 하의, 하의와 색을 이어 주는 신발을 먼저 골라요',
  'BUILD:BIGGER': '겉옷과 상의를 겹쳐 입는 조합을 먼저 고르고, 체형을 골랐다면 안 맞는 핏의 하의는 뒤로 미뤄요',
  'BUILD:SLIMMER': '어두운 색 상의와 V넥 상의를 먼저 고르고, 라운드넥은 뒤로 미뤄요',
}
export const wishTip = (part, direction) => WISH_TIPS[`${part}:${direction}`] ?? ''

// 저장해 둔 선택에서 없앤 칩을 뺀다
export const usableWish = (wish) => Object.fromEntries(Object.entries(wish ?? {}).filter(([part, direction]) => !isRetiredChip(`${part}:${direction}`)))
