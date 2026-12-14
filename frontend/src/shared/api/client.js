// Design Ref: §2.3-3 — 프론트엔드는 이 모듈에서만 fetch를 부른다. 오류는 §6.2 형식으로 받아 ApiError로 바꾼다.
import { handleMockRequest } from './mock/mockServer.js'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
const USE_MOCK = import.meta.env.VITE_API_MOCK === 'true'
// 가짜 API를 쓰는 중에도 실제 백엔드로 보낼 경로 앞부분(쉼표로 구분). 예: VITE_API_MOCK_EXCEPT=/fitting
// 백엔드가 기능 하나만 먼저 생겼을 때 그 기능만 실제 서버에 붙여 본다.
const MOCK_EXCEPT = (import.meta.env.VITE_API_MOCK_EXCEPT ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const shouldMock = (path) => USE_MOCK && !MOCK_EXCEPT.some((prefix) => path.startsWith(prefix))

export class ApiError extends Error {
  constructor(status, body) {
    const error = body?.error ?? {}
    super(error.message ?? `요청에 실패했어요 (${status})`)
    this.status = status
    this.code = error.code ?? 'INTERNAL_ERROR'
    this.details = error.details ?? {}
  }
}

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

async function request(method, path, body, extraHeaders = {}) {
  if (shouldMock(path)) {
    const { status, data } = await handleMockRequest(method, path, body, extraHeaders)
    if (status >= 400) throw new ApiError(status, data)
    return data
  }

  const headers = { Accept: 'application/json', ...extraHeaders }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  // Design Ref: §7 — Spring Security 기본 CSRF 쿠키를 헤더로 돌려보낸다.
  const csrf = readCookie('XSRF-TOKEN')
  if (csrf && method !== 'GET') headers['X-XSRF-TOKEN'] = csrf

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

export const api = {
  get: (path, headers) => request('GET', path, undefined, headers),
  post: (path, body, headers) => request('POST', path, body ?? {}, headers),
  put: (path, body, headers) => request('PUT', path, body ?? {}, headers),
  patch: (path, body, headers) => request('PATCH', path, body ?? {}, headers),
  delete: (path, headers) => request('DELETE', path, undefined, headers),
}

export const isMockApi = USE_MOCK
export const isMockPath = shouldMock
