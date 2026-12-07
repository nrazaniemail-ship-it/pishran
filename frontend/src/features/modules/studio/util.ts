import type { Bi, Inputs, Row, Status, Values } from './types.ts'

export const bi = (fa: string, en: string): Bi => ({ fa, en })

/** Normalise Persian/Arabic digits and separators typed by the user. */
export function normalizeNumberText(text: string): string {
  return text
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٫]/g, '.')
    .replace(/[٬,،\s]/g, '')
    .replace(/[−–]/g, '-')
}
export const toNum = (text: string | undefined): number => {
  if (text === undefined) return Number.NaN
  const t = normalizeNumberText(String(text)).trim()
  return t === '' ? Number.NaN : Number(t)
}
export const isBlank = (text: string | undefined) => text === undefined || String(text).trim() === ''

export const v = (values: Values, key: string) => toNum(values[key])
export const opt = (values: Values, key: string, fallback: number) => {
  const x = toNum(values[key])
  return Number.isFinite(x) ? x : fallback
}
export const has = (values: Values, key: string) => Number.isFinite(toNum(values[key]))
export const r = (row: Row, key: string) => toNum(row[key])

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const safeDiv = (a: number, b: number) => (b === 0 || !Number.isFinite(b) ? Number.NaN : a / b)
export const round = (x: number, d = 2) => { const f = 10 ** d; return Math.round(x * f) / f }
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : Number.NaN)

/** Rows that contain at least one non-blank cell. */
export const liveRows = (rows: Row[] | undefined, ignore: string[] = []): Row[] =>
  (rows ?? []).filter(row => Object.entries(row).some(([k, val]) => k !== 'id' && !ignore.includes(k) && !isBlank(val)))

export function statusHigh(value: number, good: number, warn: number): Status {
  if (!Number.isFinite(value)) return 'neutral'
  return value >= good ? 'good' : value >= warn ? 'warn' : 'bad'
}
export function statusLow(value: number, good: number, warn: number): Status {
  if (!Number.isFinite(value)) return 'neutral'
  return value <= good ? 'good' : value <= warn ? 'warn' : 'bad'
}
export const statusScore = (s: Status) => (s === 'good' ? 100 : s === 'warn' ? 60 : s === 'bad' ? 20 : 50)
export function worstStatus(list: Status[]): Status {
  if (list.includes('bad')) return 'bad'
  if (list.includes('warn')) return 'warn'
  if (list.includes('good')) return 'good'
  return 'neutral'
}
export const statusFromScore = (score: number): Status => (score >= 75 ? 'good' : score >= 50 ? 'warn' : 'bad')

/** Number text used inside bilingual sentences (digits localised by the UI). */
export const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—')

// ---------- statistics ----------
/** Inverse standard-normal CDF (Acklam approximation, |err| < 1.2e-9). */
export function invNorm(p: number): number {
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239]
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1]
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416]
  const pl = 0.02425
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - pl) {
    const q = Math.sqrt(-2 * Math.log(1 - p))
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  const q = p - 0.5, t = q * q
  return ((((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * q) / (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1)
}
/** Deterministic PRNG so results are reproducible (Monte-Carlo, rank stability). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function triangular(u: number, lo: number, mode: number, hi: number): number {
  if (hi === lo) return lo
  const fc = (mode - lo) / (hi - lo)
  return u < fc ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode))
}
export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return Number.NaN
  const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

// ---------- finance ----------
export function npv(rate: number, flows: number[]): number {
  return flows.reduce((acc, cf, t) => acc + cf / (1 + rate) ** t, 0)
}
export function irr(flows: number[]): number {
  if (!(flows.some(x => x < 0) && flows.some(x => x > 0))) return Number.NaN
  let lo = -0.99, hi = 10
  let flo = npv(lo, flows), fhi = npv(hi, flows)
  if (flo * fhi > 0) return Number.NaN
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid, flows)
    if (Math.abs(fm) < 1e-9) return mid
    if (flo * fm < 0) { hi = mid; fhi = fm } else { lo = mid; flo = fm }
  }
  return (lo + hi) / 2
}
/** Payback in periods with linear interpolation inside the crossing period. */
export function payback(flows: number[]): number {
  let cum = 0
  for (let t = 0; t < flows.length; t++) {
    const prev = cum
    cum += flows[t]
    if (cum >= 0 && t > 0 && prev < 0) return t - 1 + -prev / flows[t]
  }
  return Number.NaN
}

export const inputsOf = (i: Inputs) => i
