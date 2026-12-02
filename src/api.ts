export type Quality = {
  is_sample: boolean
  total_posts: number
  usable_posts: number
  usable_rate: number
  date_from: string
  date_to: string
  rejected: { reason: string; label: string; count: number }[]
  missing_rate: Record<string, number>
  by_quarter: { period: string; total: number; usable: number }[]
  examples_rejected: { text: string; label: string }[]
}

type Score = { mae: number; mape: number; within_15: number; within_30: number }
export type Metrics = {
  train_rows: number
  test_rows: number
  train_period: [string, string]
  test_period: [string, string]
  baseline: Score
  model: Score
  served: 'model' | 'baseline'
  band_pct: number
  mape_by_condition: Record<string, number>
  feature_importance: Record<string, number>
  scatter: { actual: number; predicted: number }[]
  worst: { text: string; actual: number; predicted: number; error_pct: number }[]
}

export type Group = { key: string; n: number; median: number; sold_rate: number }
export type Market = {
  listings: number
  sold_rate: number
  median_price: number
  by_brand: Group[]
  by_kg: Group[]
  by_condition: Group[]
  by_price_position: Group[]
  depreciation: { age: number; per_kg: number; n: number }[]
  by_quarter: { period: string; per_kg: number; n: number; sold_rate: number }[]
  by_province: Group[]
  options: { brands: string[]; kinds: string[]; conditions: string[] }
}

export type Listing = {
  id: string
  date: string
  province: string
  brand: string
  kind: 'washer' | 'dryer'
  capacity_kg: number
  age_years: number | null
  condition: string
  price: number
  estimate: number
  vs_estimate: number
  sold: boolean
  text: string
}

export type PredictIn = {
  brand: string
  kind: 'washer' | 'dryer'
  capacity_kg: number
  age_years: number | null
  condition: 'good' | 'fair' | 'repair' | 'unknown'
  coin_op: boolean
}
export type PredictOut = {
  estimate: number
  low: number
  high: number
  band_pct: number
  method: 'model' | 'baseline'
  comparables: { text: string; price: number; date: string; sold: boolean }[]
}

export type User = { username: string; name: string; role: 'admin' | 'viewer' }

// Session token. Kept in localStorage so a refresh stays logged in; the server checks the
// signature and expiry on every request, so a stale or edited token simply fails with 401.
const TOKEN_KEY = 'laundryiq.token'
export const session = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t) } catch { /* storage blocked */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY) } catch { /* storage blocked */ } },
}
export const LOGOUT_EVENT = 'laundryiq:logout'

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = session.get()
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(path, { ...init, headers })
  if (res.status === 401 && path !== '/api/login') {
    session.clear()
    window.dispatchEvent(new Event(LOGOUT_EVENT))
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail ? String(typeof body.detail === 'string' ? body.detail : 'ข้อมูลไม่ถูกต้อง') : `${res.status} ${res.statusText}`)
  }
  return res.json()
}

export const api = {
  login: (username: string, password: string) =>
    call<{ token: string; user: User }>('/api/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }),
    }),
  me: () => call<User>('/api/me'),
  quality: () => call<Quality>('/api/quality'),
  metrics: () => call<Metrics>('/api/metrics'),
  market: () => call<Market>('/api/market'),
  listings: () => call<Listing[]>('/api/listings'),
  predict: (body: PredictIn) =>
    call<PredictOut>('/api/predict', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }),
}

export const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')
export const pct = (n: number, digits = 0) => (n * 100).toFixed(digits) + '%'
export const thDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })

export const quarterTh = (q: string) => {
  const [y, n] = q.split('Q')
  return `Q${n}/${String(Number(y) + 543).slice(2)}`
}

export const CONDITION_TH: Record<string, string> = {
  good: 'สภาพดี', fair: 'พอใช้ / มีรอย', repair: 'ต้องซ่อม', unknown: 'ไม่ระบุ',
}
export const FIELD_TH: Record<string, string> = {
  brand: 'ยี่ห้อ', capacity_kg: 'ขนาด (kg)', age_years: 'อายุการใช้งาน',
  condition: 'สภาพ', price: 'ราคา', kind: 'ซัก / อบ', coin_op: 'หยอดเหรียญ',
}
