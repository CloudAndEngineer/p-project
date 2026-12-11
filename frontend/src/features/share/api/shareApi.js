import { api } from '../../../shared/api/client.js'

const VOTER_KEY = 'fitme-voter-token'

// Design Ref: §2.3-3 — 처음 투표할 때 브라우저가 UUID를 만들어 두고 헤더로 보낸다. 서버는 해시만 저장한다.
// 같은 브라우저로 다시 열면 내 표와 한마디 기록이 이어진다.
function voterToken() {
  let token = localStorage.getItem(VOTER_KEY)
  if (!token) {
    token = crypto.randomUUID()
    localStorage.setItem(VOTER_KEY, token)
  }
  return token
}

const voterHeader = () => {
  const token = localStorage.getItem(VOTER_KEY)
  return token ? { 'X-Voter-Token': token } : {}
}

const base = (shareToken, pollId) => `/share/${encodeURIComponent(shareToken)}/polls/${encodeURIComponent(pollId)}`

export const shareApi = {
  get: (shareToken) => api.get(`/share/${encodeURIComponent(shareToken)}`, voterHeader()),
  vote: (shareToken, pollId, choice, reasonCodes) => api.put(`${base(shareToken, pollId)}/vote`, { choice, reasonCodes }, { 'X-Voter-Token': voterToken() }),
  // [초안] 한마디(소유자만 봄). 설계 문서 4장에는 아직 없다. 시안 v6에서 새로 생긴 기능이다.
  sendNote: (shareToken, pollId, text) => api.post(`${base(shareToken, pollId)}/notes`, { text }, { 'X-Voter-Token': voterToken() }),
  deleteNote: (shareToken, pollId, noteId) => api.delete(`${base(shareToken, pollId)}/notes/${encodeURIComponent(noteId)}`, voterHeader()),
}
