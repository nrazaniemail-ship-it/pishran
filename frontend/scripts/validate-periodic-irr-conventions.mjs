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

function verifyScenario(name, valuationDate, convention, periodsPerYear) {
  const irr = calculatePeriodicIrr(
    cashFlows, periods, 365, 'period-end',
    valuationDate, convention, periodsPerYear
  )
  assert.ok(Number.isFinite(irr), `${name}: IRR must be finite; received ${irr}`)
  const npv = calculatePeriodicNpv(
    cashFlows, periods, irr, 365, 'period-end',
    valuationDate, convention, periodsPerYear
  )
  const tolerance = 1e-6 * Math.max(
    1, cashFlows.reduce((sum, value) => sum + Math.abs(value), 0)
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
