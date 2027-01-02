import type { ProjectCalendarPeriod } from './projectFoundation'

/**
 * COMFAR VII.S / XI.R absolute tax-side adjustments entered in the help-driven forms.
 *  - investment allowance: reduces taxable profit only (no change in asset values);
 *  - depreciation adjustments (positive or negative): added algebraically to the total depreciation, so
 *    they change taxable income and the book value of fixed assets.
 * The depreciation *allowance* also reduces book value without touching the income statement; that
 * posting is not modelled, so such rows stay flagged as not integrated instead of being applied silently.
 */
export type HelpRow = { id: string; values: Record<string, unknown> }
export type TaxAllowanceIntegration = {
  valid: boolean
  issues: string[]
  taxableDeductions: number[]
  depreciationAdjustments: number[]
  hasInvestmentAllowance: boolean
  hasDepreciationAdjustment: boolean
}

function periodIndex(value: unknown, periods: ProjectCalendarPeriod[]): number {
  const key = String(value ?? '').trim()
  if (!key) return -1
  const matches: number[] = []
  periods.forEach((period, index) => {
    if (key === String(index + 1) || key === String(period.index) || key === period.startDate || key === period.endDate) matches.push(index)
  })
  return matches.length === 1 ? matches[0] : -1
}

export function buildTaxAllowanceIntegration(
  allowanceRows: HelpRow[],
  depreciationRows: HelpRow[],
  periods: ProjectCalendarPeriod[],
  localCurrencyCode: string,
): TaxAllowanceIntegration {
  const issues: string[] = []
  const taxableDeductions = Array(periods.length).fill(0) as number[]
  const depreciationAdjustments = Array(periods.length).fill(0) as number[]
  let hasInvestmentAllowance = false, hasDepreciationAdjustment = false
  const local = localCurrencyCode.trim().toUpperCase()
  const currencyOk = (value: unknown) => { const code = String(value ?? '').trim().toUpperCase(); return !code || code === local }
  const entered = (row: HelpRow) => Object.entries(row.values ?? {}).some(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
  for (const row of allowanceRows.filter(entered)) {
    if (row.values.type !== 'investment-allowance') continue // depreciation allowance is intentionally not handled here
    const index = periodIndex(row.values.period, periods), amount = row.values.amount
    if (index < 0) { issues.push('Investment allowance ' + row.id + ' needs a period that matches exactly one project period.'); continue }
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) { issues.push('Investment allowance ' + row.id + ' needs a non-negative absolute amount.'); continue }
    if (!currencyOk(row.values.currency)) { issues.push('Investment allowance ' + row.id + ' must be stated in the local currency ' + localCurrencyCode + '.'); continue }
    taxableDeductions[index] += amount; hasInvestmentAllowance = true
  }
  for (const row of depreciationRows.filter(entered)) {
    const index = periodIndex(row.values.period, periods), amount = row.values.amount
    if (index < 0) { issues.push('Depreciation adjustment ' + row.id + ' needs a period that matches exactly one project period.'); continue }
    if (typeof amount !== 'number' || !Number.isFinite(amount)) { issues.push('Depreciation adjustment ' + row.id + ' needs a numeric amount (positive or negative).'); continue }
    if (!currencyOk(row.values.currency)) { issues.push('Depreciation adjustment ' + row.id + ' must be stated in the local currency ' + localCurrencyCode + '.'); continue }
    depreciationAdjustments[index] += amount; hasDepreciationAdjustment = true
  }
  return { valid: issues.length === 0, issues, taxableDeductions, depreciationAdjustments, hasInvestmentAllowance, hasDepreciationAdjustment }
}

/** Adds the adjustments to a depreciation schedule; the total per period may not become negative. */
export function applyDepreciationAdjustments(schedule: number[], adjustments: number[]): { schedule: number[]; issues: string[] } {
  const issues: string[] = []
  if (schedule.length !== adjustments.length) return { schedule, issues: ['Depreciation adjustments do not match the depreciation schedule length.'] }
  const next = schedule.map((value, index) => {
    const total = value + adjustments[index]
    if (total < -1e-9) { issues.push('Depreciation adjustment in period ' + (index + 1) + ' would make total depreciation negative.'); return value }
    return Math.max(0, total)
  })
  return { schedule: next, issues }
}
