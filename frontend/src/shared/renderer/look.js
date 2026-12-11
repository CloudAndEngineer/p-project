// 아바타 선택값(look) → 그림에 쓰는 값. 저장 형식은 설계 문서 4.2 PUT /api/me/avatar의 코드값이다.
// Design Ref: docs/design/avatar.md 1-5(피부톤 호수·HEX 초안), 1-7(키 배율 0.92~1.00~1.08, 부위 보정 −2~+2)

export const SKIN_HEX = {
  SHADE_13: '#F7E4D4',
  SHADE_17: '#F3D9C4',
  SHADE_19: '#EFD0B7',
  SHADE_21: '#EAC6AA',
  SHADE_22: '#E4BD9E',
  SHADE_23: '#DCB290',
  SHADE_25: '#CDA07C',
  SHADE_27_PLUS: '#A97A57',
}

export const DEFAULT_LOOK = {
  faceShape: 'OVAL',
  skinTone: 'SHADE_21',
  heightCm: null,
  buildLevel: 'REGULAR',
  adjustments: { head: 0, shoulder: 0, arm: 0, waist: 0 },
}

const BUILD_WIDTH = { SLIM: 0.93, REGULAR: 1, VOLUME: 1.09 }

// 키 140cm → 0.92, 175cm → 1.00, 210cm → 1.08. 입력하지 않으면 1.00.
export function heightScale(heightCm) {
  if (!heightCm) return 1
  const cm = Math.min(210, Math.max(140, heightCm))
  return 1 + ((cm - 175) / 35) * 0.08
}

// 몸을 그릴 때 쓰는 배율. 머리는 늘이지 않고 목 아래만 늘인다(avatar.md 1-7).
export function lookScales(look = {}) {
  const l = { ...DEFAULT_LOOK, ...look, adjustments: { ...DEFAULT_LOOK.adjustments, ...look.adjustments } }
  const a = l.adjustments
  const build = BUILD_WIDTH[l.buildLevel] ?? 1
  return {
    skin: SKIN_HEX[l.skinTone] ?? SKIN_HEX.SHADE_21,
    faceShape: l.faceShape,
    sy: heightScale(l.heightCm),
    upper: build * (1 + 0.05 * a.shoulder + 0.02 * a.arm + 0.02 * a.waist),
    lower: build * (1 + 0.035 * a.waist),
    neck: 1 + (build - 1) * 0.5,
    head: 1 + 0.05 * a.head,
  }
}

// 저장된 아바타(GET /api/me/avatar 응답) → 렌더러 look. 예전 기본 착장 아바타(preset)는 기본 체형으로 그린다.
export function lookFromAvatar(avatar) {
  if (!avatar?.parts) return DEFAULT_LOOK
  return {
    faceShape: avatar.parts.faceShape,
    skinTone: avatar.colors?.skinTone,
    heightCm: avatar.body?.heightCm ?? null,
    buildLevel: avatar.body?.buildLevel,
    adjustments: avatar.body?.adjustments,
  }
}
