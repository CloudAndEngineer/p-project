// Design Ref: §2.3-3 — 프론트엔드는 이 모듈에서만 fetch를 부른다. 오류는 §6.2 형식으로 받아 ApiError로 바꾼다.
import { handleMockRequest } from './mock/mockServer.js'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
const USE_MOCK = import.meta.env.VITE_API_MOCK === 'true'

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
  if (USE_MOCK) {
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
