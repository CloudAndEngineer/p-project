import { api } from '../../../shared/api/client.js'

// Design Ref: §4.1 — POST /api/sessions (purpose)
export const sessionApi = {
  create: (purpose) => api.post('/sessions', { purpose }),
}
