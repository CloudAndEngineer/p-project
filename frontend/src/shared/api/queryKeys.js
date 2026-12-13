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
}
