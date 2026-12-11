// 지역 고르기 자료. 특별시·광역시·특별자치시는 시 단위, 도·특별자치도는 시·군 단위로 고른다(구·읍면동은 고르지 않는다).
// 디자인 시안 "FitMe 코디 준비" 2-1S를 따른다. 코드는 정식 명칭을 임시로 쓴다(행정 코드는 GET /api/regions가 생기면 바꾼다).

export const PROVINCES = [
  ['서울', '서울특별시'], ['부산', '부산광역시'], ['대구', '대구광역시'], ['인천', '인천광역시'], ['광주', '광주광역시'],
  ['대전', '대전광역시'], ['울산', '울산광역시'], ['세종', '세종특별자치시'], ['경기', '경기도'], ['강원', '강원특별자치도'],
  ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전북특별자치도'], ['전남', '전라남도'], ['경북', '경상북도'],
  ['경남', '경상남도'], ['제주', '제주특별자치도'],
]

const OFFICIAL = Object.fromEntries(PROVINCES)

const SIGUN = {
  경기도: '수원시 성남시 의정부시 안양시 부천시 광명시 평택시 동두천시 안산시 고양시 과천시 구리시 남양주시 오산시 시흥시 군포시 의왕시 하남시 용인시 파주시 이천시 안성시 김포시 화성시 광주시 양주시 포천시 여주시 연천군 가평군 양평군',
  강원특별자치도: '춘천시 원주시 강릉시 동해시 태백시 속초시 삼척시 홍천군 횡성군 영월군 평창군 정선군 철원군 화천군 양구군 인제군 고성군 양양군',
  충청북도: '청주시 충주시 제천시 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군',
  충청남도: '천안시 공주시 보령시 아산시 서산시 논산시 계룡시 당진시 금산군 부여군 서천군 청양군 홍성군 예산군 태안군',
  전북특별자치도: '전주시 군산시 익산시 정읍시 남원시 김제시 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군',
  전라남도: '목포시 여수시 순천시 나주시 광양시 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군',
  경상북도: '포항시 경주시 김천시 안동시 구미시 영주시 영천시 상주시 문경시 경산시 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울진군 울릉군',
  경상남도: '창원시 진주시 통영시 사천시 김해시 밀양시 거제시 양산시 의령군 함안군 창녕군 고성군 남해군 하동군 산청군 함양군 거창군 합천군',
  제주특별자치도: '제주시 서귀포시',
}

export const isCity = (short) => /(특별시|광역시|특별자치시)$/.test(OFFICIAL[short])
export const subsOf = (short) => (SIGUN[OFFICIAL[short]] ?? '').split(' ').filter(Boolean).sort((a, b) => a.localeCompare(b, 'ko'))

// 지역 하나: { short: '경기', sub: '수원시' } · 시 단위는 sub가 ''
export const regionCode = (r) => OFFICIAL[r.short] + (r.sub ? ' ' + r.sub : '')
export const regionShort = (r) => r.short + (r.sub ? ' ' + r.sub : '')
export const sameRegion = (a, b) => Boolean(a && b && a.short === b.short && a.sub === b.sub)

// 입력하는 대로 자동완성: "수원" → 경기 수원시, "광주" → 광주 / 경기 광주시
export function searchRegions(q) {
  const query = q.trim()
  if (!query) return []
  const out = []
  for (const [short, official] of PROVINCES) {
    if (isCity(short)) {
      if (short.includes(query) || official.includes(query)) out.push({ short, sub: '' })
      continue
    }
    for (const sub of subsOf(short)) {
      if (sub.includes(query) || ((short.includes(query) || official.includes(query)) && query.length >= 2)) out.push({ short, sub })
    }
  }
  return out.slice(0, 8)
}

// 최근 확정 지역: [선택]으로 확정한 지역만 최신순 최대 3개. 기기에 저장하고 로그아웃하면 지운다.
export const RECENT_REGIONS_KEY = 'fitme-recent-regions'

export function loadRecentRegions() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_REGIONS_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((r) => OFFICIAL[r?.short]) : []
  } catch {
    return []
  }
}

export function pushRecentRegion(region) {
  const list = [region, ...loadRecentRegions().filter((r) => !sameRegion(r, region))].slice(0, 3)
  localStorage.setItem(RECENT_REGIONS_KEY, JSON.stringify(list))
  return list
}
