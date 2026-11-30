import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const load = async relativePath => {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'))
}

const [engine, foundation] = await Promise.all([
  load('../src/features/steel/periodicFinancialEngine.ts'),
  load('../src/features/projects/projectFoundation.ts')
])

const quarterlyPeriods = foundation.buildProjectCalendarPeriods(
  '2025-01-01', '2026-12-31', 'quarterly', 1
)
const semiannualPeriods = foundation.buildProjectCalendarPeriods(
  '2025-01-01', '2026-12-31', 'semiannual', 1
)
assert.equal(quarterlyPeriods.length, 8)
assert.equal(semiannualPeriods.length, 4)

function verifyScenario(name, cashFlows, periods, valuationDate, convention, periodsPerYear, timing = 'period-end') {
  const irr = engine.calculatePeriodicIrr(
    cashFlows, periods, 365, timing, valuationDate, convention, periodsPerYear
  )
  assert.ok(Number.isFinite(irr), `${name}: IRR must be finite; received ${irr}`)

  const npv = engine.calculatePeriodicNpv(
    cashFlows, periods, irr, 365, timing, valuationDate, convention, periodsPerYear
  )
  const tolerance = 1e-7 * Math.max(1, cashFlows.reduce((sum, value) => sum + Math.abs(value), 0))
  assert.ok(Number.isFinite(npv) && Math.abs(npv) < tolerance,
    `${name}: NPV at IRR must be approximately zero; NPV=${npv}`)

  console.log(`PASS: ${name}; IRR=${irr.toFixed(8)}%; NPV=${npv.toExponential(3)}`)
  return irr
}

const quarterlyFlows = [-1000, 400, 400, 400, 400, 400, 400, 400]
const semiannualFlows = [-1000, 800, 800, 800]

const actualJan = verifyScenario(
  'actual-days / valuation 2025-01-01',
  quarterlyFlows, quarterlyPeriods, '2025-01-01', 'actual-days', 4
)
const actualFeb = verifyScenario(
  'actual-days / valuation 2025-02-01',
  quarterlyFlows, quarterlyPeriods, '2025-02-01', 'actual-days', 4
)
const actualPpy1 = verifyScenario(
  'actual-days / periodsPerYear=1',
  quarterlyFlows, quarterlyPeriods, '2025-01-01', 'actual-days', 1
)
const periodCountJan = verifyScenario(
  'period-count / quarterly / valuation 2025-01-01',
  quarterlyFlows, quarterlyPeriods, '2025-01-01', 'period-count', 4
)
const periodCountFeb = verifyScenario(
  'period-count / quarterly / valuation 2025-02-01',
  quarterlyFlows, quarterlyPeriods, '2025-02-01', 'period-count', 4
)
verifyScenario(
  'period-count / semiannual / periodsPerYear=2',
  semiannualFlows, semiannualPeriods, '2025-01-01', 'period-count', 2
)
verifyScenario(
  'mid-period / actual-days',
  quarterlyFlows, quarterlyPeriods, '2025-01-01', 'actual-days', 4, 'mid-period'
)

assert.ok(Math.abs(actualJan - actualFeb) > 1e-6,
  'Changing valuation date must affect actual-days IRR')
assert.ok(Math.abs(periodCountJan - periodCountFeb) > 1e-6,
  'Changing valuation date must affect period-count IRR')
assert.ok(Math.abs(actualJan - actualPpy1) < 1e-9,
  'periodsPerYear must not affect actual-days IRR')

console.log('PASS: valuation-date, convention, period-frequency and timing propagation checks')
