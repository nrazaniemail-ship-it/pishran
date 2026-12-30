import {
  calculateIntegratedPeriodicFinance,
  scalePeriodicOperatingInput,
  type PeriodicProjectFinanceInput,
} from './periodicFinancialEngine'

/**
 * Risk analysis on top of the validated periodic engine (tornado + Monte Carlo).
 * Design inspired by common open-source practice (SAM / @RISK-style sensitivity
 * and probabilistic analysis); implemented in-house, deterministic via seeded PRNG.
 */
export type RiskDriver = 'price'|'volume'|'variableCost'|'fixedCost'|'capex'
export const RISK_DRIVERS: RiskDriver[] = ['price','volume','variableCost','fixedCost','capex']

function factors(changes: Partial<Record<RiskDriver, number>>) {
  const f = (k: RiskDriver) => 1 + (changes[k] ?? 0) / 100
  return [f('price'), f('volume'), f('variableCost'), f('fixedCost'), f('capex')] as const
}
function run(input: PeriodicProjectFinanceInput, changes: Partial<Record<RiskDriver, number>>) {
  const [p, v, vc, fc, cx] = factors(changes)
  const r = calculateIntegratedPeriodicFinance(scalePeriodicOperatingInput(input, p, v, vc, fc, cx))
  return r.valid ? { npv: r.npvProject, irr: r.irrProject } : null
}

export type TornadoRow = {
  driver: RiskDriver
  lowNpv: number|null   // NPV when driver = -swing%
  highNpv: number|null  // NPV when driver = +swing%
  spread: number        // |high - low|
}
export type TornadoResult = { baseNpv: number|null, swingPercent: number, rows: TornadoRow[] }

/** One-at-a-time ±swing% on each driver; rows sorted by NPV spread (largest first). */
export function calculateTornado(input: PeriodicProjectFinanceInput, swingPercent = 10): TornadoResult {
  const base = run(input, {})
  const rows = RISK_DRIVERS.map<TornadoRow>(driver => {
    const lo = run(input, { [driver]: -swingPercent })
    const hi = run(input, { [driver]: swingPercent })
    const spread = lo?.npv != null && hi?.npv != null ? Math.abs(hi.npv - lo.npv) : 0
    return { driver, lowNpv: lo?.npv ?? null, highNpv: hi?.npv ?? null, spread }
  }).sort((a, b) => b.spread - a.spread)
  return { baseNpv: base?.npv ?? null, swingPercent, rows }
}

/** mulberry32: small deterministic PRNG so results are reproducible for a given seed. */
export function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Triangular draw on [min, max] with the given mode. */
export function triangular(rng: () => number, min: number, mode: number, max: number) {
  if (max <= min) return mode
  const u = rng(), c = (mode - min) / (max - min)
  return u < c ? min + Math.sqrt(u * (max - min) * (mode - min))
    : max - Math.sqrt((1 - u) * (max - min) * (max - mode))
}

export type MonteCarloRanges = Record<RiskDriver, number> // symmetric ± percent per driver
export type MonteCarloResult = {
  iterations: number
  valid: number
  mean: number
  stdDev: number
  p10: number
  p50: number
  p90: number
  min: number
  max: number
  probabilityNpvPositive: number
  meanIrr: number|null
  histogram: { from: number, to: number, count: number }[]
}
export const DEFAULT_MC_RANGES: MonteCarloRanges = { price: 10, volume: 10, variableCost: 8, fixedCost: 5, capex: 10 }

export function percentile(sorted: number[], p: number) {
  if (!sorted.length) return NaN
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx), hi = Math.ceil(idx)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

export function runMonteCarlo(
  input: PeriodicProjectFinanceInput,
  ranges: MonteCarloRanges = DEFAULT_MC_RANGES,
  iterations = 300,
  seed = 20261230,
  bins = 12,
): MonteCarloResult|null {
  const rng = createRng(seed)
  const npvs: number[] = []
  let irrSum = 0, irrCount = 0
  for (let i = 0; i < iterations; i++) {
    const ch: Partial<Record<RiskDriver, number>> = {}
    for (const d of RISK_DRIVERS) ch[d] = triangular(rng, -ranges[d], 0, ranges[d])
    const r = run(input, ch)
    if (!r || r.npv == null || !Number.isFinite(r.npv)) continue
    npvs.push(r.npv)
    if (r.irr !== null && r.irr !== undefined && Number.isFinite(r.irr)) { irrSum += r.irr; irrCount++ }
  }
  if (npvs.length < 10) return null
  const sorted = [...npvs].sort((a, b) => a - b)
  const mean = npvs.reduce((s, v) => s + v, 0) / npvs.length
  const sd = Math.sqrt(npvs.reduce((s, v) => s + (v - mean) ** 2, 0) / npvs.length)
  const min = sorted[0], max = sorted[sorted.length - 1]
  const width = (max - min) / bins || 1
  const histogram = Array.from({ length: bins }, (_, i) => ({ from: min + i * width, to: min + (i + 1) * width, count: 0 }))
  for (const v of npvs) histogram[Math.min(bins - 1, Math.floor((v - min) / width))].count++
  return {
    iterations, valid: npvs.length, mean, stdDev: sd,
    p10: percentile(sorted, .1), p50: percentile(sorted, .5), p90: percentile(sorted, .9),
    min, max, probabilityNpvPositive: npvs.filter(v => v > 0).length / npvs.length,
    meanIrr: irrCount ? irrSum / irrCount : null, histogram,
  }
}
