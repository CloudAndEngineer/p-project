import { api } from '../../../shared/api/client.js'

const VOTER_KEY = 'fitme-voter-token'

// Design Ref: §2.3-3 — 처음 투표할 때 브라우저가 UUID를 만들어 두고 헤더로 보낸다. 서버는 해시만 저장한다.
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

export const shareApi = {
  get: (shareToken) => api.get(`/share/${encodeURIComponent(shareToken)}`, voterHeader()),
  vote: (shareToken, pollId, candidateId) =>
    api.put(`/share/${encodeURIComponent(shareToken)}/polls/${encodeURIComponent(pollId)}/vote`, { candidateId }, { 'X-Voter-Token': voterToken() }),
}
