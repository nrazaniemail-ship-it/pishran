import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { calculateComfarPeriodCountIrr, jalaliAnnualPeriods, jalaliToIso, jalaliYearEndDay } from './comfar-jalali-calendar.mjs'

const compile = async relativePath => {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'))
}
const compileLoanIntegration = async () => {
  const sourceText = await readFile(new URL('../src/features/projects/projectLoanDraftIntegration.ts', import.meta.url), 'utf8')
  const source = sourceText
    .replace(
      "import { calculatePeriodicLoanSchedule, type PeriodicLoanInput, type PeriodicLoanRow, type PeriodicProjectLoan } from '../steel/periodicFinancialEngine'",
      "const calculatePeriodicLoanSchedule = () => { throw new Error('Manual COMFAR facility test must not recalculate documented schedules') }",
    )
    .replace(
      "import { buildRelativeInflationExchangeRates } from './periodicAdjustmentsIntegration'",
      "const buildRelativeInflationExchangeRates = () => { throw new Error('Local EUR manual facilities must not request FX inflation paths') }",
    )
    .replace(
      "import { resolveLoanFacilityCurrency, translatePeriodicForeignCurrencyLoan, type PeriodicForeignCurrencyDebtResult } from '../steel/foreignCurrencyTranslation'",
      "const resolveLoanFacilityCurrency = () => { throw new Error('Manual local-currency facilities must not resolve foreign currency') }; const translatePeriodicForeignCurrencyLoan = () => { throw new Error('Manual local-currency facilities must not translate foreign currency') }",
    )
  assert.ok(!source.includes("from '../steel/periodicFinancialEngine'"), 'loan integration engine import must be injected for the isolated data-URL test')
  assert.ok(!source.includes("from './periodicAdjustmentsIntegration'"), 'loan integration adjustment import must be injected for the isolated data-URL test')
  assert.ok(!source.includes("from '../steel/foreignCurrencyTranslation'"), 'loan integration FX import must be injected for the isolated data-URL test')
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'))
}
const [sourceModule, engine, foundationModule, workingCapitalModule, loanIntegrationModule] = await Promise.all([
  compile('../src/features/projects/comfarProjectInputData.ts'),
  compile('../src/features/steel/periodicFinancialEngine.ts'),
  compile('../src/features/projects/projectFoundation.ts'),
  compile('../src/features/projects/workingCapitalDraftIntegration.ts'),
  compileLoanIntegration(),
])
const sourceProject = sourceModule.COMFAR_PROJECT_INPUTS['comfar-integrated-steel-dri']
assert.equal(sourceProject.productionSalesSchedule.length, 15, 'COMFAR steel-slab sales must cover all 15 operating periods')
assert.equal(sourceProject.byproductSalesSchedule.length, 15, 'COMFAR Extra DRI sales must cover all 15 operating periods')
assert.equal(sourceProject.operatingCostSchedule.length, 15, 'COMFAR detailed production costs must cover all 15 operating periods')
assert.equal(sourceProject.taxAmountSchedule.length, 19, 'Documented COMFAR tax amounts must cover all 19 project periods')
const savedLegacyForms = { sales: [], productionCosts: [], tax: {
  system: 'corporate', rates: Array(15).fill({ period: '5', ratePercent: 25 }), documentedAmounts: [],
  allowances: [], lossCarryForward: null, lossCarryForwardYears: null, openingLossVintages: [],
} }
const sourceDefaultForms = { sales: [{ id: 'slab' }, { id: 'extra-dri' }], productionCosts: [{ id: 'raw-materials' }], tax: {
  system: 'corporate', rates: [], documentedAmounts: Array.from({ length: 19 }, (_, index) => ({ period: String(index + 1), amount: 0, sourceVerified: true, sourceReference: 'COMFAR' })),
  allowances: [], lossCarryForward: null, lossCarryForwardYears: null, openingLossVintages: [],
} }
const restoredForms = sourceModule.mergeComfarImportedFinancialForms('comfar-integrated-steel-dri', savedLegacyForms, sourceDefaultForms)
assert.deepEqual(restoredForms.sales, sourceDefaultForms.sales, 'Empty legacy sales must restore the report-derived slab and Extra DRI schedules')
assert.deepEqual(restoredForms.productionCosts, sourceDefaultForms.productionCosts, 'Empty legacy production costs must restore the report-derived COMFAR cost schedule')
assert.equal(restoredForms.tax.rates.length, 0, 'Final documented COMFAR tax amounts must not be combined with stale 25% rate rows')
assert.equal(restoredForms.tax.documentedAmounts.length, 19, 'The full documented COMFAR tax schedule must be restored')
const preservedForms = sourceModule.mergeComfarImportedFinancialForms('comfar-integrated-steel-dri', {
  ...savedLegacyForms, sales: [{ id: 'user-sales' }], productionCosts: [{ id: 'user-costs' }],
}, sourceDefaultForms)
assert.equal(preservedForms.sales[0].id, 'user-sales', 'Non-empty user sales schedules must be preserved')
assert.equal(preservedForms.productionCosts[0].id, 'user-costs', 'Non-empty user production-cost schedules must be preserved')
const unrelatedForms = sourceModule.mergeComfarImportedFinancialForms('another-project', savedLegacyForms, sourceDefaultForms)
assert.equal(unrelatedForms.sales.length, 0, 'Source-schedule restoration must not alter unrelated projects')

const migratedFoundation = foundationModule.applyUserApprovedComfarCashFlowTiming(
  'comfar-integrated-steel-dri', { planning: { cashFlowTiming: 'unspecified', dayCountBasis: 360 } })
assert.equal(migratedFoundation.planning.cashFlowTiming, 'period-end',
  'The approved period-end convention must migrate the integrated steel project when its saved timing is unspecified')
assert.equal(migratedFoundation.planning.dayCountBasis, 360,
  'The cash-flow timing migration must not silently change the separately saved day-count basis')
assert.equal(foundationModule.applyUserApprovedComfarCashFlowTiming(
  'comfar-integrated-steel-dri', { planning: { cashFlowTiming: 'mid-period' } }).planning.cashFlowTiming,
  'mid-period', 'An explicit mid-period selection must never be overwritten')
assert.equal(foundationModule.applyUserApprovedComfarCashFlowTiming(
  'another-project', { planning: { cashFlowTiming: 'unspecified' } }).planning.cashFlowTiming,
  'unspecified', 'The approved convention must not be applied to unrelated projects')
const alignedFoundation = foundationModule.alignIntegratedSteelComfarCalendar('comfar-integrated-steel-dri', {
  planning: { periodFrequency: 'annual', projectStartDate: '2022-03-21', projectEndDate: '2041-03-20',
    fiscalYearStartMonth: 3, cashFlowTiming: 'period-end', dayCountBasis: 360, valuationDate: '2023-02-20' },
}, 19)
const alignedPeriods = foundationModule.buildProjectCalendarPeriods(
  alignedFoundation.planning.projectStartDate, alignedFoundation.planning.projectEndDate, 'annual', 3)
assert.equal(alignedPeriods.length, 19, 'The saved Jalali date span must align to the 19 whole COMFAR fiscal periods')

const savedWorkingCapital = [
  { id: 'comfar-integrated-steel-dri-wc-inventory', name: 'موجودی کالا', category: 'inventory',
    periodBalances: sourceProject.workingCapital.map(row => ({ period: String(row.period), amount: row.inventory })) },
  { id: 'comfar-integrated-steel-dri-wc-cash', name: 'موجودی نقد', category: 'cash',
    periodBalances: sourceProject.workingCapital.map(row => ({ period: String(row.period), amount: row.cash })) },
]
const defaultWorkingCapital = [
  { id: 'comfar-integrated-steel-dri-wc-inventory', name: 'موجودی کالا', category: 'inventory',
    periodBalances: Array.from({ length: 19 }, (_, index) => ({
      period: String(index + 1),
      amount: sourceProject.workingCapital.find(row => Number(row.period) === 1401 + index)?.inventory ?? 0,
    })) },
  { id: 'comfar-integrated-steel-dri-wc-cash', name: 'موجودی نقد', category: 'cash',
    periodBalances: Array.from({ length: 19 }, (_, index) => ({
      period: String(index + 1),
      amount: sourceProject.workingCapital.find(row => Number(row.period) === 1401 + index)?.cash ?? 0,
    })) },
]
const alignedWorkingCapital = workingCapitalModule.alignIntegratedSteelComfarWorkingCapitalDrafts(
  'comfar-integrated-steel-dri', savedWorkingCapital, defaultWorkingCapital, 1401, 19)
const workingCapitalSchedule = workingCapitalModule.buildWorkingCapitalScheduleFromDrafts(
  { workingCapital: alignedWorkingCapital }, alignedPeriods, 0, false)
assert.equal(workingCapitalSchedule.valid, true,
  'The saved 1405..1419 COMFAR working-capital year labels must migrate to the 19-period engine calendar')
assert.equal(workingCapitalSchedule.closingWorkingCapital.length, 19)
assert.deepEqual(workingCapitalSchedule.closingWorkingCapital.slice(0, 4), [0, 0, 0, 0],
  'Only source-backed zero construction-period balances may be restored from report-derived defaults')
assert.ok(Math.abs(workingCapitalSchedule.closingWorkingCapital[4] -
  (sourceProject.workingCapital[0].inventory + sourceProject.workingCapital[0].cash)) < 0.01,
  'The first operating-period inventory and cash balances must remain unchanged after period-key migration')
assert.deepEqual(
  workingCapitalModule.alignIntegratedSteelComfarWorkingCapitalDrafts(
    'another-project', savedWorkingCapital, defaultWorkingCapital, 1401, 19),
  savedWorkingCapital,
  'The integrated-steel legacy period migration must not alter other projects')

const customWorkingCapital = [{ ...savedWorkingCapital[0], id: 'custom-inventory' }]
const alignedCustomWorkingCapital = workingCapitalModule.alignIntegratedSteelComfarWorkingCapitalDrafts(
  'comfar-integrated-steel-dri', customWorkingCapital, defaultWorkingCapital, 1401, 19)
assert.equal(alignedCustomWorkingCapital[0].periodBalances.length, 15,
  'A custom component without the exact report-derived component ID must not inherit default balances')
const customWorkingCapitalSchedule = workingCapitalModule.buildWorkingCapitalScheduleFromDrafts(
  { workingCapital: alignedCustomWorkingCapital }, alignedPeriods, 0, false)
assert.equal(customWorkingCapitalSchedule.valid, false,
  'A custom component with missing construction periods must remain blocked instead of receiving assumed zeros')
assert.equal(alignedFoundation.planning.projectStartDate, '2022-03-01')
assert.equal(alignedFoundation.planning.projectEndDate, '2041-02-28')
assert.equal(alignedFoundation.planning.dayCountBasis, 360,
  'Calendar alignment must preserve the separately saved day-count basis')
assert.equal(alignedFoundation.planning.valuationDate, '2023-02-28',
  'The legacy 12/01 valuation date must resolve to the end of the first COMFAR period under the approved period-end convention')
const alreadyAlignedFoundation = foundationModule.alignIntegratedSteelComfarCalendar('comfar-integrated-steel-dri', {
  planning: { periodFrequency: 'annual', projectStartDate: '2022-03-01', projectEndDate: '2041-02-28',
    fiscalYearStartMonth: 3, cashFlowTiming: 'period-end', dayCountBasis: 360, valuationDate: '2023-02-20' },
}, 19)
assert.equal(alreadyAlignedFoundation.planning.valuationDate, '2023-02-28',
  'The legacy valuation date must migrate even when the 19-period calendar is already aligned')
const explicitlyValuedFoundation = foundationModule.alignIntegratedSteelComfarCalendar('comfar-integrated-steel-dri', {
  planning: { periodFrequency: 'annual', projectStartDate: '2022-03-01', projectEndDate: '2041-02-28',
    fiscalYearStartMonth: 3, cashFlowTiming: 'period-end', dayCountBasis: 360, valuationDate: '2023-01-15' },
}, 19)
assert.equal(explicitlyValuedFoundation.planning.valuationDate, '2023-01-15',
  'An explicitly different valuation date must be preserved')
// Reconciliation imports the financial engine. The test compiler uses data: URLs,
// which cannot resolve relative ESM imports, so inject the already compiled engine
// function into this isolated test module instead of changing production imports.
globalThis.__pishranBuildPeriodicThreeFinancialStatements = engine.buildPeriodicThreeFinancialStatements
const reconciliationSource = await readFile(
  new URL('../src/features/projects/comfarIntegratedSteelReconciliation.ts', import.meta.url), 'utf8')
const reconciliationOutput = ts.transpileModule(
  reconciliationSource.replace(
    "import { buildPeriodicThreeFinancialStatements, type PeriodicProjectFinanceResult } from '../steel/periodicFinancialEngine'",
    "const buildPeriodicThreeFinancialStatements = (...args) => globalThis.__pishranBuildPeriodicThreeFinancialStatements(...args)",
  ),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText
const reconciliation = await import('data:text/javascript;base64,' +
  Buffer.from(reconciliationOutput).toString('base64'))
const source = sourceModule.COMFAR_PROJECT_INPUTS['comfar-integrated-steel-dri']
assert.ok(source, 'Integrated DRI/steel COMFAR source project must exist')
const funding = source.fundingReconciliation
assert.ok(funding, 'COMFAR capital and working-capital funding bridge must be present')
assert.equal(funding.equity + funding.longTermLoans, funding.constructionUses,
  'Construction uses must reconcile exactly to equity plus long-term loan drawdowns')
assert.ok(Math.abs(funding.totalInvestment - funding.constructionUses - funding.totalWorkingCapital) < 0.01,
  'Total investment must reconcile to construction uses plus full-capacity working capital')
assert.ok(Math.abs(funding.totalWorkingCapital - funding.shortTermWorkingCapitalLoan - funding.residualWorkingCapital) < 0.01,
  'The residual working-capital amount must reconcile after the short-term facility')
assert.ok(funding.firstOperatingYearCashSurplus >= funding.residualWorkingCapital,
  'The first operating-year COMFAR cash surplus must be sufficient to cover the residual working-capital amount')
const calendar = source.calendarReconciliation
assert.ok(calendar, 'COMFAR-to-Cash-flow workbook calendar mapping must be explicit')
assert.equal(calendar.comfarEndYear - calendar.comfarStartYear + 1, 19,
  'COMFAR controlling calendar must retain 19 periods')
assert.equal(calendar.cashFlowWorkbookEndYear - calendar.cashFlowWorkbookStartYear + 1, 19,
  'Cash flow workbook calendar must retain 19 periods')
assert.equal(calendar.cashFlowWorkbookYearOffsetToComfar,
  calendar.comfarStartYear - calendar.cashFlowWorkbookStartYear,
  'Cash flow workbook year labels must map to COMFAR by a documented two-year offset')
assert.equal(calendar.cashFlowWorkbookYearOffsetToComfar, -2,
  'The workbook calendar must be shifted back two years to the COMFAR controlling calendar')
assert.equal(source.capexDetailRows.reduce((sum, row) => sum + row.amount, 0), 453858298,
  'Detailed CAPEX workbook rows must reconcile exactly to COMFAR fixed investment')
assert.equal(source.materialBalanceRows.filter(row => row.flowType === 'input')
  .reduce((sum, row) => sum + row.quantity * row.unitPrice, 0), 537485060,
  'Detailed raw-material input rows must reconcile to OPEX.xlsx annual raw-material cost')
assert.ok(Math.abs(source.utilityRows.reduce((sum, row) => sum + row.quantity * row.unitPrice, 0) - 69530818.4) < 0.01,
  'Detailed utility rows must reconcile to OPEX.xlsx annual energy cost')
assert.equal(source.productMixRows.reduce((sum, row) => sum + row.quantity, 0), 1200000,
  'Four slab grades must reconcile to the 1.2m tonne steelmaking nameplate')
assert.equal(source.productMixRows.reduce((sum, row) => sum + row.quantity * row.unitPrice, 0), 760800000,
  'Slab product mix must reconcile to COMFAR steel-slab revenue at full capacity')
assert.deepEqual(source.capacityUtilization, [70, 80, 90, 100],
  'The first four sales ramp-up years must match the OPEX workbook')
assert.equal(source.technicalRows.find(row => row.name.includes('تعداد نیروی انسانی')).value, '1,000',
  'The 1,000-person staffing plan must be imported')
assert.equal(source.foreignFixedInvestmentSharePercent, 43.87,
  'Foreign fixed-investment share must follow COMFAR page 3')

const years = Array.from({ length: 19 }, (_, index) => 1401 + index)
const byYear = (rows, year, field = 'amount') =>
  (rows ?? []).filter(row => Number(row.period) === year).reduce((sum, row) => sum + Number(row[field] ?? 0), 0)
const fixedInvestment = years.map(year =>
  source.fixedInvestment.reduce((sum, asset) => sum + byYear(asset.periods, year), 0))
const preOperatingCost = years.map(year => byYear(source.preproduction, year, 'net'))
const revenue = years.map(year =>
  byYear(source.productionSalesSchedule, year, 'salesRevenue') +
  byYear(source.byproductSalesSchedule, year, 'salesRevenue'))
const operatingCostByYear = new Map((source.operatingCostSchedule ?? []).map(item => [
  Number(item.period), Math.round(item.rows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0) * 100) / 100,
]))
const variableShareByYear = new Map((source.variableCostSharePercentByPeriod ?? []).map(item => [
  Number(item.period), Number(item.percent),
]))
const sourceVariableCost = 610812950.12
const sourceFixedCashCost = 33150549.28
assert.ok(Math.abs(source.variableCostSharePercent - sourceVariableCost / (sourceVariableCost + sourceFixedCashCost) * 100) < 0.00001,
  'Full-capacity cash variable/fixed split must match OPEX.xlsx with depreciation excluded')
for (const schedule of source.productionSalesSchedule) {
  const variableAtProduction = sourceVariableCost * schedule.production / 1200000
  const expectedShare = variableAtProduction / (variableAtProduction + sourceFixedCashCost) * 100
  const actualShare = variableShareByYear.get(Number(schedule.period))
  assert.ok(Math.abs(actualShare - expectedShare) < 0.001,
    'Annual variable/fixed share must follow production volume and the OPEX.xlsx break-even schedule in ' + schedule.period)
}
const variableCost = years.map(year => {
  const amount = operatingCostByYear.get(year) ?? 0
  const share = variableShareByYear.get(year) ?? source.variableCostSharePercent
  return amount * share / 100
})
const fixedCost = years.map(year => {
  const amount = operatingCostByYear.get(year) ?? 0
  const share = variableShareByYear.get(year) ?? source.variableCostSharePercent
  return amount - amount * share / 100
})
assert.ok(source.operatingCostSchedule?.length, 'COMFAR year-by-year operating-cost schedule is required')
assert.deepEqual([...operatingCostByYear.keys()], years.filter(year => year >= source.operatingCostYear),
  'Every operating year must have an explicit COMFAR operating-cost schedule')
const cents = value => Math.round(Number(value) * 100)
const isWithinOneCent = (actual, expected) => Math.abs(cents(actual) - cents(expected)) <= 1
// Reproducible precision regression: binary floating-point may represent a one-cent
// difference as 0.0100001; compare integer cents, while rejecting a two-cent variance.
assert.equal(isWithinOneCent(644811850.31, 644811850.32), true,
  'A one-cent COMFAR schedule variance must be accepted after cent normalization')
assert.equal(isWithinOneCent(644811850.30, 644811850.32), false,
  'A two-cent COMFAR schedule variance must remain a regression failure')
const expectedOperatingCosts = [
  466658073.29, 522649260.36, 583730555.34, 644811850.32,
  ...Array.from({ length: 11 }, () => 643963499),
]
const productionYears = years.filter(year => year >= source.operatingCostYear)
const actualOperatingCosts = productionYears.map(year => operatingCostByYear.get(year))
assert.equal(actualOperatingCosts.length, expectedOperatingCosts.length,
  'COMFAR annual operating-cost schedule must contain every reference production year')
for (let index = 0; index < expectedOperatingCosts.length; index++) {
  const differenceInCents = cents(actualOperatingCosts[index]) - cents(expectedOperatingCosts[index])
  assert.ok(Math.abs(differenceInCents) <= 1,
    'Annual operating costs must match COMFAR annual cost-of-products schedules, pages 24–26; ' +
    productionYears[index] +
    ': actual=' + actualOperatingCosts[index] +
    ', expected=' + expectedOperatingCosts[index] +
    ', differenceInCents=' + differenceInCents)
}
const depreciation = years.map(year => byYear(source.depreciationSchedule, year, 'totalDepreciation'))
const taxes = years.map(year => byYear(source.taxAmountSchedule, year))
const equity = years.map(year => byYear(source.equityContributionSchedule, year))
const workingCapital = years.map(year => {
  const row = source.workingCapital.find(item => Number(item.period) === year)
  return row ? row.inventory + row.cash : 0
})
const financingByType = new Map()
for (const item of source.financingSchedule ?? []) {
  const type = item.facilityName ?? item.loanType ?? 'long-term'
  if (!financingByType.has(type)) financingByType.set(type, [])
  financingByType.get(type).push(item)
}
assert.ok(financingByType.size > 0, 'COMFAR financing schedule is required')
const loans = [...financingByType.entries()].map(([type, entries]) => {
  const byPeriod = new Map(entries.map(item => [Number(item.period), item]))
  let priorClosing = 0
  const rows = years.map((year, index) => {
    const item = byPeriod.get(year)
    const openingBalance = priorClosing
    const drawdown = item?.loanDisbursement ?? 0
    const principal = item?.principalRepayment ?? 0
    const interestExpense = item?.interestExpense ?? 0
    const capitalizedInterest = item?.capitalizedInterest ?? 0
    // COMFAR reports interest payable separately from outstanding loan principal.
    const closingBalance = item?.closingDebt ?? priorClosing + drawdown - principal
    const debtService = principal + interestExpense
    const periodRatePercent = openingBalance > 0
      ? interestExpense / openingBalance * 100
      : 0
    priorClosing = closingBalance
    return {
      period: index + 1, drawdown, openingBalance, periodRatePercent,
      interestExpense, capitalizedInterest, financingFeeExpense: 0,
      commitmentFeeExpense: 0, capitalizedFinancingFees: 0,
      principal, closingBalance, debtService,
    }
  })
  for (let index = 0; index < rows.length; index++) {
    assert.ok(Math.abs(rows[index].closingBalance -
      (rows[index].openingBalance + rows[index].drawdown - rows[index].principal)) <= 0.02,
    type + ' debt roll-forward must reconcile in ' + years[index])
  }
  return {
    id: 'comfar-' + type,
    input: {
      annualRatePercent: 0, drawdowns: years.map(() => 0),
      repaymentMethod: 'custom', repaymentStartPeriod: 1, gracePeriods: 0,
      termPeriods: years.length, capitalizeInterest: false,
    },
    rows,
  }
})

// Exercise the same explicit-manual-facility integration used by the wizard.
// The COMFAR reference schedule is adapted to the saved loan-form contract shape;
// it is not replaced by a single blended or fallback advanced-finance loan.
const manualLoanDrafts = loans.map(loan => {
  const activeRows = loan.rows.filter(row =>
    row.drawdown > 0 || row.principal > 0 || row.interestExpense > 0 ||
    row.capitalizedInterest > 0 || row.closingBalance > 0)
  assert.ok(activeRows.length > 0, loan.id + ' must contain documented facility activity')
  const firstPeriod = activeRows[0].period
  const lastPeriod = activeRows.at(-1).period
  const rows = loan.rows.filter(row => row.period >= firstPeriod && row.period <= lastPeriod)
  return {
    id: loan.id,
    name: loan.id,
    marketOrigin: 'local',
    currencyCode: 'EUR',
    annualRatePercent: 0,
    manualPeriodSchedule: rows.map(row => ({
      period: String(row.period), drawdown: row.drawdown, principal: row.principal,
      interestExpense: row.interestExpense, capitalizedInterest: row.capitalizedInterest,
      closingBalance: row.closingBalance,
    })),
  }
})
const manualLoanIntegration = loanIntegrationModule.buildProjectLoanDraftIntegration(
  manualLoanDrafts, alignedPeriods, 360, 'annual', { currencies: { foreignCurrencies: [] } })
assert.equal(manualLoanIntegration.valid, true,
  'Three explicit COMFAR manual loan facilities must pass the same loan-form integration as the wizard: ' + JSON.stringify(manualLoanIntegration.issues))
assert.equal(manualLoanIntegration.loans.length, 3,
  'Hamburg, Tejarat and short-term working-capital facilities must remain three separate integrated loans')
assert.equal(Object.keys(manualLoanIntegration.loanScheduleOverrides).length, 3,
  'Every manual facility must provide its own 19-period schedule override')
for (const loan of manualLoanDrafts) {
  const integratedRows = manualLoanIntegration.loanScheduleOverrides[loan.id]
  assert.equal(integratedRows.length, 19, loan.id + ' must expand to the full 19-period engine calendar')
  for (let index = 0; index < 19; index++) {
    const sourceRow = loan.manualPeriodSchedule.find(row => Number(row.period) === index + 1)
    assert.ok(Math.abs(integratedRows[index].drawdown - (sourceRow?.drawdown ?? 0)) <= 0.01,
      loan.id + ' drawdown must survive manual-schedule integration in period ' + (index + 1))
    assert.ok(Math.abs(integratedRows[index].principal - (sourceRow?.principal ?? 0)) <= 0.01,
      loan.id + ' principal must survive manual-schedule integration in period ' + (index + 1))
    assert.ok(Math.abs(integratedRows[index].interestExpense - (sourceRow?.interestExpense ?? 0)) <= 0.01,
      loan.id + ' interest must survive manual-schedule integration in period ' + (index + 1))
  }
}

const constructionInterest = source.preproduction.map(item => Number(item.capitalizedInterest))
assert.deepEqual(constructionInterest, [9760000, 22920000, 36080000, 41740000],
  'Construction interest must match COMFAR pre-production expenses, pages 9 and 13')
assert.equal(constructionInterest.reduce((sum, value) => sum + value, 0), 110500000,
  'Construction interest in pre-production expenses must total EUR 110.5m')
const longTermByYear = years.map(year => {
  const rows = source.financingSchedule.filter(item => item.loanType === 'long-term' && Number(item.period) === year)
  return {
    drawdown: rows.reduce((sum, item) => sum + item.loanDisbursement, 0),
    principal: rows.reduce((sum, item) => sum + item.principalRepayment, 0),
    interest: rows.reduce((sum, item) => sum + item.interestExpense, 0),
    capitalizedInterest: rows.reduce((sum, item) => sum + item.capitalizedInterest, 0),
    closingDebt: rows.reduce((sum, item) => sum + item.closingDebt, 0),
  }
})
assert.deepEqual(longTermByYear.slice(0, 4).map(item => item.capitalizedInterest), [0, 0, 0, 0],
  'COMFAR debt facilities explicitly report zero interest added to loan principal during construction')
assert.deepEqual(longTermByYear.slice(0, 4).map(item => item.closingDebt),
  [101000000, 236000000, 371000000, 431000000],
  'Construction closing debt must equal principal disbursements; do not add pre-production interest to debt')
assert.deepEqual(longTermByYear.slice(0, 8).map(item => item.closingDebt),
  [101000000, 236000000, 371000000, 431000000, 330000000, 195000000, 60000000, 0],
  'Long-term debt balances must match COMFAR pages 56–57 period by period')
assert.equal(financingByType.size, 3,
  'The Hamburg, Tejarat and working-capital facilities must remain separately traceable')
assert.deepEqual([...financingByType.keys()].map(name => source.financingSchedule.find(row => row.facilityName === name)?.annualRatePercent), [10, 8, 18],
  'Facility interest rates must retain the Cash flow.xlsx assumptions of 10%, 8% and 18%')
assert.equal(source.financingSchedule.filter(item => item.loanType === 'long-term').reduce((sum, item) => sum + item.loanDisbursement, 0), 431000000,
  'Long-term facility drawdowns must reconcile to COMFAR total of EUR 431m')
assert.equal(source.financingSchedule.filter(item => item.loanType === 'short-term').reduce((sum, item) => sum + item.loanDisbursement, 0), 49523442.75,
  'Working-capital facility must reconcile to COMFAR short-term financing')
assert.deepEqual(equity.slice(0, 4), [
  13094839.16, 22531066.5, 34173260.44, 70183158.9,
], 'COMFAR shareholder contributions 1401–1404 must be read from the imported project')
assert.equal(equity.reduce((sum, value) => sum + value, 0), 139982325,
  'COMFAR shareholder contributions must total EUR 139,982,325')
assert.deepEqual(taxes.slice(0, 4), [0, 0, 0, 0],
  'Construction-period documented tax amounts must remain zero')
assert.deepEqual(depreciation.slice(0, 4), [0, 0, 0, 0],
  'No operating depreciation is documented during construction')

const inventoryChangeByPeriod = years.map(year => {
  const schedule = source.productionSalesSchedule.find(item => Number(item.period) === year)
  return schedule ? 610812950.12 * (Number(schedule.production) - Number(schedule.sales)) / 1200000 : 0
})
const finishedGoodsInventoryByPeriod = inventoryChangeByPeriod.reduce((balances, change, index) => {
  balances.push((balances[index - 1] ?? 0) + change)
  return balances
}, [])
// COMFAR pp. 15 and 18 report total net working capital, including the inventory balance.
// finishedGoodsInventoryByPeriod is a disclosure sub-ledger only; adding it to this
// aggregate would count finished goods twice.
const periods = jalaliAnnualPeriods(1401, 1419, 1)
assert.equal(periods.length, 19, 'Project calendar must contain 19 annual periods')
const financeInput = {
  periods,
  fiscalYearStartMonth: 3,
  constructionPeriodCount: 4,
  dayCountBasis: 365,
  cashFlowTiming: 'period-end',
  annualRevenue: revenue,
  annualVariableCost: variableCost,
  annualFixedCost: fixedCost,
  periodInventoryChange: inventoryChangeByPeriod,
  annualDepreciation: depreciation,
  periodDepreciationSchedule: depreciation,
  annualFixedInvestment: fixedInvestment,
  annualPreOperatingCost: preOperatingCost,
  annualMaintenanceCapex: years.map(() => 0),
  annualTaxRates: years.map(() => 25),
  taxAmountOverridesByPeriod: taxes,
  taxAmountSourceReference: 'COMFAR III Expert, integrated DRI/steel project, pages 2 and 59–61',
  annualEquityContributions: equity,
  workingCapitalByPeriod: workingCapital,
  finishedGoodsInventoryByPeriod,
  loans: loans.map(({ id, input }) => ({ id, input })),
  loanScheduleOverrides: Object.fromEntries(loans.map(({ id, rows }) => [id, rows])),
  discountRatePercent: 25,
  valuationDate: jalaliToIso(1401, 12, jalaliYearEndDay(1401)),
  discountConvention: 'period-count',
  salvageValue: 224704008.39,
}
const result = engine.calculateIntegratedPeriodicFinance(financeInput)
// Re-run the exact saved-backup calendar and day-count settings separately from
// the COMFAR reference baseline so any divergence remains visible rather than hidden.
const backupPeriods = foundationModule.buildProjectCalendarPeriods('2022-03-01', '2041-02-28', 'annual', 3)
const backupSettingsResult = engine.calculateIntegratedPeriodicFinance({
  ...financeInput,
  periods: backupPeriods,
  dayCountBasis: 360,
  valuationDate: alignedFoundation.planning.valuationDate,
})
assert.equal(backupSettingsResult.valid, true,
  'The migrated saved-backup 19-period calendar, 360-day basis and 2023-02-28 period-end valuation date must produce a valid engine result: ' + JSON.stringify(backupSettingsResult.warnings))
assert.equal(backupSettingsResult.rows.length, 19, 'Saved-backup settings must return all 19 periods')
assert.ok(Math.abs(backupSettingsResult.npvProject - 19964251.38) <= 2.1,
  'Migrated saved-backup settings must reproduce COMFAR NPV at the first period end')
for (let index = 0; index < 19; index++) {
  assert.ok(Math.abs(backupSettingsResult.rows[index].projectFreeCashFlow - result.rows[index].projectFreeCashFlow) <= 0.01,
    'Calendar and valuation-date normalization must not alter underlying project cash flows in period ' + (index + 1))
}
const backupPeriodEndNpv = engine.calculatePeriodicNpv(
  backupSettingsResult.rows.map(row => row.projectFreeCashFlow), backupPeriods, 25, 360,
  'period-end', '2023-02-28', 'period-count', 1)
assert.ok(Math.abs(backupPeriodEndNpv - 19964251.38) <= 2.1,
  'Valuing the saved-backup calendar at the end of COMFAR period 12/01 must reproduce the source NPV')
const backupStatements = engine.buildPeriodicThreeFinancialStatements(backupSettingsResult)
assert.equal(backupStatements.length, 19, 'Saved-backup settings must produce 19 linked financial statements')
assert.ok(backupStatements.every(row => row.balanceSheet.reconciled),
  'All 19 saved-backup balance sheets must reconcile')
const backupZeroDividend = engine.applyPeriodicDividendPolicyToStatements(backupStatements, { retainedPercent: 100 })
const backupPayout80 = engine.applyPeriodicDividendPolicyToStatements(backupStatements, { retainedPercent: 20 })
assert.ok(backupZeroDividend && backupPayout80, 'Both dividend policies must run under saved-backup settings')
assert.equal(backupZeroDividend.statements.length, 19)
assert.equal(backupPayout80.statements.length, 19)
assert.ok(backupZeroDividend.statements.every(row => row.balanceSheet.reconciled),
  'Zero-dividend policy must keep all 19 saved-backup balance sheets reconciled')
assert.ok(backupPayout80.statements.every(row => row.balanceSheet.reconciled),
  '80%-payout policy must keep all 19 saved-backup balance sheets reconciled')
let backupCumulativeDividend = 0
for (let index = 0; index < 19; index++) {
  const base = backupStatements[index]
  const zero = backupZeroDividend.statements[index]
  const payout = backupPayout80.statements[index]
  const zeroRow = backupZeroDividend.dividends[index]
  const payoutRow = backupPayout80.dividends[index]
  assert.equal(zeroRow.totalDividend, 0, 'Saved-backup zero-dividend policy must pay nothing in period ' + (index + 1))
  assert.ok(Math.abs(zero.cashFlowStatement.closingCash - base.cashFlowStatement.closingCash) <= 0.01,
    'Saved-backup zero-dividend policy must preserve cash in period ' + (index + 1))
  const requested = Math.max(0, base.incomeStatement.netIncome) * 0.8
  assert.ok(payoutRow.totalDividend <= requested + 0.01,
    'Saved-backup 80%-payout policy cannot exceed 80% of positive net income in period ' + (index + 1))
  assert.ok(payoutRow.cashConstrainedShortfall >= -0.01,
    'Saved-backup dividend cash constraint cannot be negative in period ' + (index + 1))
  assert.ok(payoutRow.totalDividend <= Math.max(0, base.cashFlowStatement.closingCash - backupCumulativeDividend) + 0.01,
    'Saved-backup dividend must be constrained by available cash in period ' + (index + 1))
  backupCumulativeDividend += payoutRow.totalDividend
  assert.ok(Math.abs(payout.cashFlowStatement.closingCash -
    (base.cashFlowStatement.closingCash - backupCumulativeDividend)) <= 0.01,
    'Saved-backup cumulative dividends must reduce cash in period ' + (index + 1))
  assert.ok(Math.abs(payout.balanceSheet.retainedEarnings -
    (base.balanceSheet.retainedEarnings - backupCumulativeDividend)) <= 0.01,
    'Saved-backup cumulative dividends must reduce retained earnings in period ' + (index + 1))
  assert.ok(Math.abs(payout.movementChecks.cashRollForward) <= 0.02,
    'Saved-backup dividend-adjusted cash roll-forward must reconcile in period ' + (index + 1))
  assert.equal(payout.balanceSheet.reconciled, true,
    'Saved-backup dividend-adjusted balance sheet must reconcile in period ' + (index + 1))
  if (index > 0) {
    assert.ok(Math.abs(payout.openingBalances.cash - backupPayout80.statements[index - 1].cashFlowStatement.closingCash) <= 0.01,
      'Saved-backup distributed cash must roll into the next period in period ' + (index + 1))
    assert.ok(Math.abs(payout.openingBalances.retainedEarnings - backupPayout80.statements[index - 1].balanceSheet.retainedEarnings) <= 0.01,
      'Saved-backup retained earnings must roll into the next period in period ' + (index + 1))
  }
}
assert.equal(result.valid, true, 'Imported project schedules must produce a valid integrated financial result: ' + JSON.stringify(result.warnings))
assert.equal(result.rows.length, 19, 'Financial engine must return all 19 project periods')
assert.equal(result.totalEquityContribution, 139982325,
  'Financial engine must consume the imported shareholder funding schedule')
for (let index = 0; index < years.length; index++) {
  assert.ok(Math.abs(result.rows[index].equityContribution - equity[index]) <= 0.01,
    'Equity contribution did not reach engine row for ' + years[index])
  assert.ok(Math.abs(result.rows[index].tax - taxes[index]) <= 0.01,
    'Documented tax did not reach engine row for ' + years[index])
  assert.ok(Math.abs(result.rows[index].depreciation - depreciation[index]) <= 0.01,
    'Depreciation did not reach engine row for ' + years[index])
  const expectedLoans = loans.reduce((sum, loan) => {
    const row = loan.rows[index]
    return {
      drawdown: sum.drawdown + row.drawdown,
      principal: sum.principal + row.principal,
      interest: sum.interest + row.interestExpense,
      capitalizedInterest: sum.capitalizedInterest + row.capitalizedInterest,
      closing: sum.closing + row.closingBalance,
    }
  }, { drawdown: 0, principal: 0, interest: 0, capitalizedInterest: 0, closing: 0 })
  assert.ok(Math.abs(result.rows[index].debtDrawdown - expectedLoans.drawdown) <= 0.01,
    'Loan drawdown did not reach engine row for ' + years[index])
  assert.ok(Math.abs(result.rows[index].principal - expectedLoans.principal) <= 0.01,
    'Loan principal repayment did not reach engine row for ' + years[index])
  assert.ok(Math.abs(result.rows[index].cashInterestExpense - expectedLoans.interest) <= 0.01,
    'Loan interest did not reach engine row for ' + years[index])
  assert.ok(Math.abs(result.rows[index].capitalizedInterest - expectedLoans.capitalizedInterest) <= 0.01,
    'Capitalized loan interest did not reach engine row for ' + years[index])
}

// Production cost, inventory movement and cost of goods sold are distinct ledger measures.
for (const year of [1405, 1406, 1407, 1408]) {
  const index = years.indexOf(year), row = result.rows[index]
  const productionCost = operatingCostByYear.get(year)
  const expectedCogs = new Map([[1405,460719614.06],[1406,521800909.04],[1407,582882204.02],[1408,643963499.00]]).get(year)
  assert.ok(Math.abs(row.productionCost - productionCost) <= 0.02, 'Production cost must match detailed COMFAR schedule for ' + year)
  assert.ok(Math.abs(row.inventoryChange - inventoryChangeByPeriod[index]) <= 0.01, 'Inventory change must be explicit for ' + year)
  assert.ok(Math.abs(row.costOfGoodsSold - expectedCogs) <= 2.5, 'COGS must match COMFAR financial-planning OPEX for ' + year)
  assert.ok(Math.abs(row.productionCost - row.inventoryChange - row.costOfGoodsSold) <= 0.01, 'Production cost less inventory build must equal COGS for ' + year)
}
const fourYearProductionCost = [1405,1406,1407,1408].reduce((sum,year)=>sum+result.rows[years.indexOf(year)].productionCost,0)
const fourYearInventoryBuild = [1405,1406,1407,1408].reduce((sum,year)=>sum+result.rows[years.indexOf(year)].inventoryChange,0)
const fourYearCogs = [1405,1406,1407,1408].reduce((sum,year)=>sum+result.rows[years.indexOf(year)].costOfGoodsSold,0)
assert.ok(Math.abs(fourYearProductionCost-fourYearInventoryBuild-fourYearCogs)<=0.02,'Four-year cumulative OPEX bridge must reconcile')
const statements = engine.buildPeriodicThreeFinancialStatements(result)
assert.equal(statements.length, 19, 'Income statement, cash flow and balance sheet must be built for every period')
for (let index = 0; index < statements.length; index++) {
  const statement = statements[index]
  assert.ok(Math.abs(statement.movementChecks.cashRollForward) <= 0.01,
    'Cash roll-forward must reconcile engine closing cash to linked statements for ' + years[index] +
    '; movementChecks=' + JSON.stringify(statement.movementChecks) +
    '; engineClosingCash=' + result.rows[index].closingCash +
    '; statementClosingCash=' + statement.cashFlowStatement.closingCash)
  assert.equal(statement.balanceSheet.reconciled, true,
    'Balance sheet must reconcile for ' + years[index] + '; difference=' + statement.balanceSheet.balanceDifference +
    '; movementChecks=' + JSON.stringify(statement.movementChecks))
  assert.ok(Math.abs(statement.incomeStatement.tax - taxes[index]) <= 0.01,
    'Income statement tax must equal the imported COMFAR tax for ' + years[index])
  assert.ok(Math.abs(statement.cashFlowStatement.closingCash - statement.balanceSheet.cash) <= 0.01,
    'Cash flow closing cash must reconcile to balance sheet cash for ' + years[index])
  assert.ok(Math.abs(statement.movementChecks.cashRollForward) <= 0.01,
    'Cash flow roll-forward must reconcile for ' + years[index])
}


// Dividend scenarios are posted into the linked cash-flow and balance-sheet
// statements for all 19 periods. The 80% payout policy retains 20% of positive
// net income; cash constraints may reduce actual payments but never create cash.
const zeroDividend = engine.applyPeriodicDividendPolicyToStatements(statements, { retainedPercent: 100 })
const payout80 = engine.applyPeriodicDividendPolicyToStatements(statements, { retainedPercent: 20 })
assert.ok(zeroDividend && payout80, 'Both dividend-policy scenarios must be constructible')
assert.equal(zeroDividend.statements.length, 19, 'Zero-dividend scenario must cover 19 periods')
assert.equal(payout80.statements.length, 19, '80%-payout scenario must cover 19 periods')
assert.equal(zeroDividend.dividends.length, 19, 'Zero-dividend schedule must cover 19 periods')
assert.equal(payout80.dividends.length, 19, '80%-payout schedule must cover 19 periods')
for (let index = 0; index < 19; index++) {
  const base = statements[index]
  const zero = zeroDividend.statements[index]
  const payout = payout80.statements[index]
  const zeroRow = zeroDividend.dividends[index]
  const payoutRow = payout80.dividends[index]
  assert.equal(zeroRow.totalDividend, 0, 'Zero-dividend policy must pay nothing in period ' + (index + 1))
  assert.ok(Math.abs(zero.balanceSheet.cash - base.balanceSheet.cash) <= 0.01,
    'Zero-dividend policy must preserve cash in period ' + (index + 1))
  const wanted = Math.max(0, base.incomeStatement.netIncome) * 0.8
  assert.ok(payoutRow.totalDividend <= wanted + 0.01,
    '80%-payout distribution cannot exceed 80% of positive net income in period ' + (index + 1))
  const priorPaid = index ? payout80.dividends.slice(0, index).reduce((sum, row) => sum + row.totalDividend, 0) : 0
  assert.ok(payoutRow.totalDividend <= Math.max(0, base.cashFlowStatement.closingCash - priorPaid) + 0.01,
    'Dividend payment must be cash-constrained after prior distributions in period ' + (index + 1))
  assert.ok(Math.abs(payout.cashFlowStatement.financingCashFlow -
    (base.cashFlowStatement.financingCashFlow - payoutRow.totalDividend)) <= 0.01,
    'Dividend must be posted to financing cash flow in period ' + (index + 1))
  assert.ok(Math.abs(payout.cashFlowStatement.closingCash -
    (base.cashFlowStatement.closingCash - priorPaid - payoutRow.totalDividend)) <= 0.01,
    'Dividend must reduce closing cash cumulatively in period ' + (index + 1))
  assert.ok(Math.abs(payout.balanceSheet.retainedEarnings -
    (base.balanceSheet.retainedEarnings - priorPaid - payoutRow.totalDividend)) <= 0.01,
    'Dividend must reduce retained earnings cumulatively in period ' + (index + 1))
  assert.ok(Math.abs(payout.balanceSheet.totalAssets -
    payout.balanceSheet.totalLiabilitiesAndEquity) <= 0.02,
    'Dividend-adjusted balance sheet must balance in period ' + (index + 1))
  assert.equal(payout.balanceSheet.reconciled, true,
    'Dividend-adjusted movement checks and balance sheet must reconcile in period ' + (index + 1))
  assert.ok(Math.abs(payout.movementChecks.cashRollForward) <= 0.02,
    'Dividend-adjusted cash roll-forward must reconcile in period ' + (index + 1))
  if (index > 0) {
    assert.ok(Math.abs(payout.openingBalances.cash -
      payout80.statements[index - 1].cashFlowStatement.closingCash) <= 0.01,
      'Prior-period distributed cash must roll into the next period in period ' + (index + 1))
    assert.ok(Math.abs(payout.openingBalances.retainedEarnings -
      payout80.statements[index - 1].balanceSheet.retainedEarnings) <= 0.01,
      'Prior-period retained earnings must roll into the next period in period ' + (index + 1))
  }
}
const grossBalanceDisclosure = reconciliation.reconcileIntegratedSteelComfar(result)
assert.equal(grossBalanceDisclosure.currentAssetsReference.length, 19,
  'COMFAR aggregate current-assets reference must be retained for all 19 periods')
assert.equal(grossBalanceDisclosure.currentLiabilitiesReference.length, 19,
  'COMFAR aggregate current-liabilities reference must be retained for all 19 periods')
assert.equal(grossBalanceDisclosure.grossCurrentAccountDetailAvailable, false,
  'Missing gross current-account sub-ledger detail must remain explicit')
assert.equal(grossBalanceDisclosure.grossCurrentAccountComparison, 'not-comparable-no-gross-breakdown',
  'Gross current assets must not be falsely reconciled to cash plus net working capital')

// COMFAR's total-capital-invested cash-flow schedule uses the documented corporate tax
// actually paid in the financial plan. When a source tax override is supplied, project
// cash flow must use that same tax rather than recomputing an unlevered tax shield.
for (let index = 0; index < result.rows.length; index++) {
  const row = result.rows[index]
  const expectedProjectCashFlow = row.ebit + row.shortTermDepositInterest -
    row.assetSaleOtherIncomeLoss - row.salvageGainLoss - row.tax + row.depreciation -
    row.fixedInvestment - row.preOperatingCost - row.maintenanceCapex -
    row.changeInWorkingCapital + row.assetSaleProceeds + row.salvageValue
  assert.ok(Math.abs(row.projectFreeCashFlow - expectedProjectCashFlow) <= 0.01,
    'COMFAR project cash flow must use documented tax for ' + years[index])
}
const firstYearDetailedOperatingCost = operatingCostByYear.get(1405)
const firstYearFinancialPlanningOperatingCost = 460719614.06
const firstYearOperatingCostSourceDifference = cents(firstYearDetailedOperatingCost) -
  cents(firstYearFinancialPlanningOperatingCost)
assert.equal(firstYearDetailedOperatingCost, 466658073.29,
  'Detailed product-cost schedule page 24 must retain its reported 1405 total')
assert.equal(firstYearFinancialPlanningOperatingCost, 460719614.06,
  'Financial-planning and summary schedules pages 1–2 and 58 must retain their reported 1405 total')
assert.equal(firstYearOperatingCostSourceDifference, 593845923,
  'Production-cost and cost-of-goods-sold bases must remain distinct; the difference is closing-stock cost, not an OPEX source conflict')
const referenceNpv = 19964251.38
const referenceIrr = 26.08

// Keep the detailed production-cost schedule and sold-goods cost basis separate.
// COMFAR's detailed schedule follows production volume; financial cash flow follows
// sold volume. The inventory build is already included in the total working-capital
// schedule and must not be added to that aggregate a second time.
const summaryOperatingCostsByYear = new Map([
  [1405, 460719614.06],
  [1406, 521800909.04],
  [1407, 582882204.02],
  [1408, 643963499.00],
])
// Source OPEX workbook: "OPEX.xlsx", sheets "سر به سری" and "هزینه‌های جاری سالیانه".
// Variable/fixed classification excludes depreciation because this reconciliation is
// strictly for operating expenditure (cash OPEX), not total product cost.
const opexSourceModel = {
  capacity: 1200000,
  variableCost: 610812950.12,
  fixedCost: 33150549.28,
  items: [
    { name: 'مواد خام', annualCost: 537485060, variableShare: 1 },
    { name: 'انرژی', annualCost: 69530818.4, variableShare: 0.8 },
    { name: 'تعمیرات و نگهداری', annualCost: 17977288, variableShare: 0.8 },
    { name: 'دستمزد', annualCost: 10272936, variableShare: 0 },
    { name: 'هزینه‌های بالاسری دستمزد', annualCost: 2054587, variableShare: 0 },
    { name: 'سربار کارخانه', annualCost: 6642810, variableShare: 0.5 },
  ],
}

assert.ok(Math.abs(opexSourceModel.items.reduce((sum, item) =>
  sum + item.annualCost * item.variableShare, 0) - opexSourceModel.variableCost) <= 0.5,
  'OPEX workbook variable-cost split must reconcile to the source model')
assert.ok(Math.abs(opexSourceModel.items.reduce((sum, item) =>
  sum + item.annualCost * (1 - item.variableShare), 0) - opexSourceModel.fixedCost) <= 0.5,
  'OPEX workbook fixed-cost split must reconcile to the source model')

const opexProductionVsSalesReconciliation = [1405, 1406, 1407, 1408].map(year => {
  const detail = source.operatingCostSchedule.find(item => Number(item.period) === year)
  const detailedTotal = operatingCostByYear.get(year)
  const summaryTotal = summaryOperatingCostsByYear.get(year)
  const sales = source.productionSalesSchedule.find(item => Number(item.period) === year)
  assert.ok(detail && sales, 'COMFAR detailed OPEX and steel-slab production/sales rows must exist for ' + year)
  const salesUtilization = Number(sales.sales) / opexSourceModel.capacity
  const productionUtilization = Number(sales.production) / opexSourceModel.capacity
  const expectedSummaryFromSales = opexSourceModel.fixedCost +
    opexSourceModel.variableCost * salesUtilization
  const expectedDetailFromProduction = opexSourceModel.items.reduce((sum, item) =>
    sum + item.annualCost * (1 - item.variableShare + item.variableShare * productionUtilization), 0)
  const expectedInventoryBuildCost = opexSourceModel.variableCost *
    (Number(sales.production) - Number(sales.sales)) / opexSourceModel.capacity
  const itemReconciliation = opexSourceModel.items.map(item => {
    const actual = detail.rows.find(row => row.name === item.name)
    assert.ok(actual, 'Detailed COMFAR OPEX row must exist for ' + item.name + ' in ' + year)
    const expected = item.annualCost *
      (1 - item.variableShare + item.variableShare * productionUtilization)
    assert.ok(Math.abs(Number(actual.amount) - expected) <= 2,
      'Detailed OPEX row must follow production-volume variable/fixed scaling for ' + item.name + ' in ' + year)
    return {
      item: item.name,
      actualDetailed: Number(actual.amount),
      expectedFromProductionVolume: expected,
      difference: Number(actual.amount) - expected,
    }
  })
  assert.ok(Math.abs(summaryTotal - expectedSummaryFromSales) <= 1,
    'Summary/cash-flow OPEX must follow sales utilization and the OPEX workbook fixed/variable split in ' + year)
  assert.ok(Math.abs(detailedTotal - expectedDetailFromProduction) <= 3,
    'Detailed OPEX must follow production utilization and the OPEX workbook fixed/variable split in ' + year)
  assert.ok(Math.abs((detailedTotal - summaryTotal) - expectedInventoryBuildCost) <= 3,
    'Detailed-vs-summary OPEX difference must be explained by variable cost of production retained in closing inventory in ' + year)
  return {
    year,
    steelSlabProduction: Number(sales.production),
    steelSlabSales: Number(sales.sales),
    closingInventory: Number(sales.closingInventory),
    salesUtilization,
    productionUtilization,
    detailedTotal,
    summaryTotal,
    expectedSummaryFromSales,
    expectedDetailFromProduction,
    expectedInventoryBuildCost,
    observedDetailedMinusSummary: detailedTotal - summaryTotal,
    itemReconciliation,
  }
})
const operatingCostReconciliationByYear = [1405, 1406, 1407, 1408].map(year => {
  const detail = source.operatingCostSchedule.find(item => Number(item.period) === year)
  const detailedTotal = operatingCostByYear.get(year)
  const summaryTotal = summaryOperatingCostsByYear.get(year)
  const itemTotal = detail.rows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0)
  assert.ok(Math.abs(itemTotal - detailedTotal) <= 0.01,
    'Detailed OPEX item rows must reconcile to the imported detail total for ' + year)
  return {
    year,
    detailedItems: detail.rows.map(row => ({ name: row.name, amount: row.amount })),
    detailedTotal,
    financialPlanningAndCashFlowSummaryTotal: summaryTotal,
    detailedMinusSummary: detailedTotal - summaryTotal,
  }
})
const discountedProductionVsSalesCostDifference = operatingCostReconciliationByYear.reduce((sum, row) =>
  sum + row.detailedMinusSummary / Math.pow(1.25, row.year - 1401), 0)
assert.ok(Math.abs(discountedProductionVsSalesCostDifference -
  opexProductionVsSalesReconciliation.reduce((sum, row) =>
    sum + row.expectedInventoryBuildCost / Math.pow(1.25, row.year - 1401), 0)) <= 5,
  'Production-versus-sales cost difference must reconcile to the rounded COMFAR closing-stock build within EUR 5')

const workingCapitalRollForward = years.map((year, index) => {
  const opening = index === 0 ? 0 : workingCapital[index - 1]
  const expectedChange = workingCapital[index] - opening
  assert.ok(Math.abs(result.rows[index].changeInWorkingCapital - expectedChange) <= 0.02,
    'Engine working-capital change must equal COMFAR total working-capital schedule for ' + year)
  return { year, opening, closing: workingCapital[index], change: expectedChange,
    finishedGoodsSubledger: finishedGoodsInventoryByPeriod[index] }
})
// COMFAR source tables round production tonnage and annual cash-flow amounts;
 // allow EUR 2.50 only for the resulting aggregate NPV rounding residue.
assert.ok(Math.abs(result.npvProject - referenceNpv) <= 2.5,
  'Production engine NPV must match the same-project COMFAR total-capital-invested NPV within the documented source-rounding tolerance; actual=' +
  result.npvProject + '; reference=' + referenceNpv)
assert.ok(Math.abs(result.irrProject - referenceIrr) <= 0.02,
  'Production engine IRR must match same-project COMFAR IRR without an after-the-fact OPEX adjustment; actual=' +
  result.irrProject + '; reference=' + referenceIrr)
const discountedProjectCashFlow = result.rows.reduce((sum, row, index) =>
  sum + row.projectFreeCashFlow / Math.pow(1.25, index), 0)
assert.ok(Math.abs(discountedProjectCashFlow - result.npvProject) <= 0.02,
  'Reported project NPV must equal the discounted sum of the actual period cash flows')

console.log(JSON.stringify({
  project: 'comfar-integrated-steel-dri',
  periods: result.rows.length,
  shareholderEquity: result.totalEquityContribution,
  npv: result.npvProject,
  irrPercent: result.irrProject,
  comfarReferenceNpv: referenceNpv,
  comfarReferenceIrrPercent: referenceIrr,
  npvVariance: result.npvProject - referenceNpv,
  irrVariancePercentagePoints: result.irrProject - referenceIrr,
  backupSettings: {
    dayCountBasis: 360,
    valuationDate: alignedFoundation.planning.valuationDate,
    periods: backupSettingsResult.rows.length,
    npv: backupSettingsResult.npvProject,
    npvAtComfarPeriodEnd: backupPeriodEndNpv,
    irrPercent: backupSettingsResult.irrProject,
    reconciledStatements: backupStatements.filter(row => row.balanceSheet.reconciled).length,
    zeroDividendPeriods: backupZeroDividend.dividends.length,
    payout80Periods: backupPayout80.dividends.length,
    requested80PercentTotal: backupPayout80.dividends.reduce((sum, row) => sum + row.distributable, 0),
    actualDividendPaidTotal: backupPayout80.dividends.reduce((sum, row) => sum + row.totalDividend, 0),
    cashConstrainedShortfallTotal: backupPayout80.dividends.reduce((sum, row) => sum + row.cashConstrainedShortfall, 0),
    zeroDividendEndingCash: backupZeroDividend.statements[18].cashFlowStatement.closingCash,
    payout80EndingCash: backupPayout80.statements[18].cashFlowStatement.closingCash,
    zeroDividendEndingRetainedEarnings: backupZeroDividend.statements[18].balanceSheet.retainedEarnings,
    payout80EndingRetainedEarnings: backupPayout80.statements[18].balanceSheet.retainedEarnings,
  },
  reconciledStatements: statements.filter(row => row.balanceSheet.reconciled).length,
  maximumBalanceDifference: Math.max(...statements.map(row => Math.abs(row.balanceSheet.balanceDifference))),
  taxSchedulePeriods: taxes.length,
  depreciationPeriods: depreciation.filter(value => value > 0).length,
  operatingCostPeriods: operatingCostByYear.size,
  operatingCostFirstYearDetailedSchedule: operatingCostByYear.get(1405),
  operatingCostFirstYearSummaryReference: 460719614.06,
  operatingCostFirstYearSourceDifference: operatingCostByYear.get(1405) - 460719614.06,
  operatingCostReconciliationByYear,
  opexSourceModel,
  opexProductionVsSalesReconciliation,
  discountedProductionVsSalesCostDifference,
  workingCapitalRollForward,
  workingCapitalTreatment: 'COMFAR total working capital is passed directly; finished-goods inventory is disclosure-only and not added twice',
  constructionInterestExpense: constructionInterest,
  constructionLoanCapitalizedInterest: longTermByYear.slice(0, 4).map(item => item.capitalizedInterest),
  operatingCostBasisStatus: 'production-cost schedule and cost-of-goods-sold schedule are reconciled through inventory build; no synthetic OPEX adjustment',
  detailedInputAudit: { capexRows: source.capexDetailRows.length, materialRows: source.materialBalanceRows.length, utilityRows: source.utilityRows.length, productMixRows: source.productMixRows.length, loanFacilities: financingByType.size },
  annualCashFlowTrace: result.rows.map((row, index) => ({
    year: years[index],
    periodStart: row.startDate,
    periodEnd: row.endDate,
    revenue: row.revenue,
    variableCost: row.variableCost,
    fixedCost: row.fixedCost,
    productionCost: row.productionCost,
    inventoryChange: row.inventoryChange,
    costOfGoodsSold: row.costOfGoodsSold,
    ebit: row.ebit,
    depreciation: row.depreciation,
    documentedTax: row.tax,
    unleveredTax: row.unleveredTax,
    workingCapitalChange: row.changeInWorkingCapital,
    fixedInvestment: row.fixedInvestment,
    preOperatingCost: row.preOperatingCost,
    maintenanceCapex: row.maintenanceCapex,
    assetSaleProceeds: row.assetSaleProceeds,
    salvageValue: row.salvageValue,
    projectFreeCashFlow: row.projectFreeCashFlow,
    discountExponent: index,
    discountedProjectCashFlow: row.projectFreeCashFlow / Math.pow(1.25, index),
    loanInterest: row.cashInterestExpense,
    principal: row.principal,
    debtDrawdown: row.debtDrawdown,
    equityContribution: row.equityContribution,
  })),
  variableCostShareByYear: [...variableShareByYear.entries()],
  loanFacilities: loans.map(loan => ({ id: loan.id, drawdown: loan.rows.reduce((sum, row) => sum + row.drawdown, 0), principal: loan.rows.reduce((sum, row) => sum + row.principal, 0), interest: loan.rows.reduce((sum, row) => sum + row.interestExpense, 0), capitalizedInterest: loan.rows.reduce((sum, row) => sum + row.capitalizedInterest, 0), closingDebt: loan.rows.at(-1).closingBalance })),
}, null, 2))
