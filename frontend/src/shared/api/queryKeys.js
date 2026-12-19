export const queryKeys = {
  me: ['me'],
  myAvatar: ['me', 'avatar'],
  share: (shareToken) => ['share', shareToken],
  session: (id) => ['sessions', id],
  mySessions: ['me', 'sessions'],
  weather: (date, regionCode) => ['weather', date, regionCode ?? null],
  garments: (kind) => ['me', 'garments', kind ?? 'ALL'],
  garment: (id) => ['me', 'garments', 'one', id],
  job: (id) => ['jobs', id],
  recommendations: (sessionId) => ['sessions', sessionId, 'recommendations'],
  poll: (sessionId) => ['sessions', sessionId, 'poll'],
  savedOutfits: ['me', 'saved-outfits'],
  fitting: ['me', 'fitting'],
  // 코디(옷 ID 조합)를 지금 내 모델에 입힌 결과. fitting 아래라 내 모델이 바뀌면 함께 다시 찾는다
  outfitTryOn: (ids, sampleModel = null) => ['me', 'fitting', 'outfit', ids, sampleModel],
  personJob: (id) => ['me', 'person-job', id ?? null],
}
