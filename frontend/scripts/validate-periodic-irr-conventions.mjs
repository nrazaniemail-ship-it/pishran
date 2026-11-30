import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(
  new URL('../src/features/steel/periodicFinancialEngine.ts', import.meta.url),
  'utf8'
)
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022
  }
}).outputText
const engine = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64')
)
const { calculatePeriodicNpv, calculatePeriodicIrr } = engine

const dates = [
  ['2025-01-01', '2025-03-31'],
  ['2025-04-01', '2025-06-30'],
  ['2025-07-01', '2025-09-30'],
  ['2025-10-01', '2025-12-31'],
  ['2026-01-01', '2026-03-31'],
  ['2026-04-01', '2026-06-30'],
  ['2026-07-01', '2026-09-30'],
  ['2026-10-01', '2026-12-31'],
]
const periods = dates.map(([startDate, endDate], index) => ({
  index: index + 1,
  startDate,
  endDate,
  days: Math.round(
    (new Date(`${endDate}T00:00:00Z`) - new Date(`${startDate}T00:00:00Z`)) / 86400000
  ) + 1,
  partial: false
}))
const cashFlows = [-1000, 400, 400, 400, 400, 400, 400, 400]

// Independent reference calculation for this fixed complete-quarter fixture.
// It intentionally does not call calculatePeriodicNpv, so the solver and its
// residual check cannot validate themselves through the same implementation.
function referenceNpv(ratePercent, valuationDate, convention, periodsPerYear, timing = 'period-end') {
  const valuationTimestamp = Date.parse(`${valuationDate}T00:00:00Z`)
  let valuationPeriodPosition = 0
  if (convention === 'period-count') {
    for (const period of periods) {
      const start = Date.parse(`${period.startDate}T00:00:00Z`)
      const end = Date.parse(`${period.endDate}T00:00:00Z`)
      if (valuationTimestamp < start) {
        valuationPeriodPosition += (valuationTimestamp - start) / 86400000 / (365 / periodsPerYear)
        break
      }
      if (valuationTimestamp <= end) {
        const elapsedInclusiveDays = (valuationTimestamp - start) / 86400000 + 1
        valuationPeriodPosition += Math.min(1, Math.max(0, elapsedInclusiveDays / period.days))
        break
      }
      valuationPeriodPosition += 1
    }
  }
  return cashFlows.reduce((sum, cashFlow, index) => {
    const period = periods[index]
    const startTimestamp = Date.parse(`${period.startDate}T00:00:00Z`)
    const endTimestamp = Date.parse(`${period.endDate}T00:00:00Z`)
    const cashFlowTimestamp = timing === 'mid-period'
      ? startTimestamp + (endTimestamp - startTimestamp) / 2
      : endTimestamp
    const exponent = convention === 'actual-days'
      ? (cashFlowTimestamp - valuationTimestamp) / 86400000 / 365
      : (index + (timing === 'mid-period' ? 0.5 : 1) - valuationPeriodPosition) / periodsPerYear
    return sum + cashFlow / Math.pow(1 + ratePercent / 100, exponent)
  }, 0)
}

function verifyScenario(name, valuationDate, convention, periodsPerYear, timing = 'period-end') {
  const irr = calculatePeriodicIrr(
    cashFlows, periods, 365, timing,
    valuationDate, convention, periodsPerYear
  )
  assert.ok(Number.isFinite(irr), `${name}: IRR must be finite; received ${irr}`)
  const npv = calculatePeriodicNpv(
    cashFlows, periods, irr, 365, timing,
    valuationDate, convention, periodsPerYear
  )
  const tolerance = 1e-6 * Math.max(
    1, cashFlows.reduce((sum, value) => sum + Math.abs(value), 0)
  )
  const independentNpv = referenceNpv(irr, valuationDate, convention, periodsPerYear, timing)
  assert.ok(
    Number.isFinite(independentNpv) && Math.abs(independentNpv) < tolerance,
    `${name}: independently calculated NPV at IRR must be approximately zero; NPV=${independentNpv}`
  )
  assert.ok(
    Number.isFinite(npv) && Math.abs(npv) < tolerance,
    `${name}: NPV at IRR must be approximately zero; NPV=${npv}`
  )
  console.log(`PASS: ${name}; IRR=${irr.toFixed(8)}%; NPV=${npv.toExponential(3)}`)
  return irr
}

const actualJan = verifyScenario(
  'actual-days / valuation 2025-01-01', '2025-01-01', 'actual-days', 4
)
const actualFeb = verifyScenario(
  'actual-days / valuation 2025-02-01', '2025-02-01', 'actual-days', 4
)
const actualMidJan = verifyScenario(
  'actual-days / mid-period timing', '2025-01-01', 'actual-days', 4, 'mid-period'
)
const actualNoValuationDate = calculatePeriodicIrr(
  cashFlows, periods, 365, 'period-end'
)
const actualMidNoValuationDate = calculatePeriodicIrr(
  cashFlows, periods, 365, 'mid-period'
)
assert.ok(Math.abs(actualNoValuationDate - actualJan) < 1e-6,
  'Actual-days IRR without an explicit valuation date must use the first period start')
assert.ok(Math.abs(actualMidNoValuationDate - actualMidJan) < 1e-6,
  'Actual-days mid-period IRR must use calendar midpoints consistently with or without a valuation date')

const actualPpy1 = verifyScenario(
  'actual-days / periodsPerYear=1', '2025-01-01', 'actual-days', 1
)
const periodCountJan = verifyScenario(
  'period-count / valuation 2025-01-01 / 4 periods', '2025-01-01', 'period-count', 4
)
const periodCountFeb = verifyScenario(
  'period-count / valuation 2025-02-01 / 4 periods', '2025-02-01', 'period-count', 4
)
// This same-calendar comparison is a parameter-propagation sentinel, not a recommended
// financial setup: production must pair periodsPerYear with the project's real frequency.
const periodCountPpy2 = verifyScenario(
  'period-count / periodsPerYear=2 propagation sentinel', '2025-01-01', 'period-count', 2
)

assert.ok(Math.abs(actualJan - 233.06806993) < 1e-6,
  'Actual-days IRR must match the independent dated-cash-flow benchmark')
assert.ok(Math.abs(periodCountJan - 233.53998046) < 1e-6,
  'Period-count IRR must match the independent period-position benchmark')

assert.ok(Math.abs(actualJan - actualFeb) < 1e-6,
  'Actual-days IRR must be invariant to a common valuation-date shift')
assert.ok(Math.abs(periodCountJan - periodCountFeb) < 1e-6,
  'Period-count IRR must be invariant to a common valuation-date shift')
assert.ok(Math.abs(actualJan - actualPpy1) < 1e-9,
  'periodsPerYear must not affect actual-days IRR')
assert.ok(Math.abs(periodCountJan - periodCountPpy2) > 1e-6,
  'periodsPerYear must affect period-count IRR')

const noRoot = calculatePeriodicIrr(
  [-100, -50, -25, -10, -5, -2, -1, -0.5],
  periods, 365, 'period-end', '2025-01-01', 'actual-days', 4
)
assert.equal(noRoot, null, 'IRR must be null when cash flows have no positive amount')
console.log('PASS: valuation-date and discount-convention propagation checks')
console.log('PASS: periodic IRR convention validation completed')
