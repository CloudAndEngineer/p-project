// 코디 준비 ② 어떻게 보이고 싶나요: 부위 8개와 희망 방향 칩. 부위마다 하나만 고른다.
// 칩별 코디 규칙은 화면에 보여 주지 않고 추천 엔진에서만 쓴다(시안 "FitMe 코디 보완 규칙").

export const WISH_PARTS = [
  { part: 'HEAD', label: '머리 크기', dirs: [['SMALLER', '작아 보이게']] },
  { part: 'SHOULDER', label: '어깨', dirs: [['WIDER', '넓어 보이게'], ['NARROWER', '좁아 보이게']] },
  { part: 'ARM', label: '팔뚝', dirs: [['SLIMMER', '가늘어 보이게']] },
  { part: 'WAIST', label: '허리·배', dirs: [['COVER_BELLY', '배는 가리게'], ['WAISTLINE', '허리 라인 있게']] },
  { part: 'LOWER', label: '하체', dirs: [['SLIMMER', '가늘어 보이게'], ['VOLUME', '볼륨 있어 보이게']] },
  { part: 'CALF', label: '종아리', dirs: [['SLIMMER', '가늘어 보이게']] },
  { part: 'LEGS', label: '키·다리', dirs: [['LONGER', '길어 보이게']] },
  { part: 'BUILD', label: '체격', dirs: [['BIGGER', '있어 보이게'], ['SLIMMER', '슬림해 보이게']] },
]

export const wishLabel = (part, direction) => {
  const p = WISH_PARTS.find((x) => x.part === part)
  const d = p?.dirs.find(([code]) => code === direction)
  return p && d ? `${p.label} ${d[1]}` : ''
}
