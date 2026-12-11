export const queryKeys = {
  me: ['me'],
  myAvatar: ['me', 'avatar'],
  share: (shareToken) => ['share', shareToken],
  session: (id) => ['sessions', id],
  weather: (date, regionCode) => ['weather', date, regionCode ?? null],
}
