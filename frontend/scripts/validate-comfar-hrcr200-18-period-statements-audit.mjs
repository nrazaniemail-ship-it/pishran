import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(new URL('../src/features/projects/comfarProjectInputData.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const { COMFAR_PROJECT_INPUTS, buildComfarProjectEngineSchedules, buildComfarOtherIncomeByPeriod, buildComfarTerminalOtherIncomeByPeriod } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
const project = COMFAR_PROJECT_INPUTS['comfar-hr-coil-200k']
assert.ok(project, 'HRCR200 COMFAR source fixture must exist')

const years18 = Array.from({ length: 18 }, (_, index) => 1403 + index)
const years15 = Array.from({ length: 15 }, (_, index) => 1405 + index)
const close = (actual, expected, label, tolerance = 0.02) => assert.ok(
  Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
  label + ': expected ' + expected + ', received ' + actual,
)
const byYear = (rows, field, year) => {
  const row = rows.find(item => Number(item.period) === year)
  assert.ok(row, 'Missing ' + field + ' source row for ' + year)
  return row[field]
}

// 1) Scope and period coverage: the COMFAR forecast has 18 calendar rows,
// 1403-1419 operating/construction forecast plus 1420 liquidation.
// The report has no 1420 operating P&L or balance sheet.
assert.deepEqual(project.workingCapital.map(row => Number(row.period)), years18)
assert.deepEqual(project.taxAmountSchedule.map(row => Number(row.period)), years18)
assert.deepEqual(project.productionSalesSchedule.map(row => Number(row.period)), years15)
assert.deepEqual(project.depreciationSchedule.map(row => Number(row.period)), years15)
const expectedDepreciation = [
  1432554.34,1432554.34,1432554.34,1425537.64,1365962.59,
  1316912.59,1316912.59,1316912.59,1316912.59,98840.49,98840.49,98840.49,94540.41,60745.69,52751.46,
]
for (let index = 0; index < years15.length; index++) {
  close(project.depreciationSchedule[index].totalDepreciation, expectedDepreciation[index],
    'COMFAR depreciation source roll-forward ' + years15[index])
}
assert.deepEqual(project.cashFlowOperatingCostSchedule.map(row => Number(row.period)), years15)
assert.equal(project.otherIncomeSchedule.find(row => row.period === '1420')?.amount, 13735466.82)
assert.equal(project.otherIncomeSchedule.find(row => row.period === '1420')?.terminal, true,
  'COMFAR 1420 other income is a terminal valuation flow, not 1419 operating P&L income')
const mappedOtherIncome = buildComfarOtherIncomeByPeriod('comfar-hr-coil-200k', 1403, 18, project.otherIncomeSchedule)
const mappedTerminalOtherIncome = buildComfarTerminalOtherIncomeByPeriod('comfar-hr-coil-200k', 1403, 18, project.otherIncomeSchedule)
assert.equal(mappedOtherIncome[16], 13735466.82)
assert.equal(mappedOtherIncome[17], 0)
assert.equal(mappedTerminalOtherIncome[16], 13735466.82)
assert.equal(mappedTerminalOtherIncome[17], 0)

// 2) Net working capital: inventory + cash - payables, reconciled for all 18 rows.
const closingNwc = project.workingCapital.map(row =>
  row.inventory + row.cash - (row.payables ?? 0))
// Independent report-transcribed control totals; do not compare a formula with itself.
const expectedClosingNwc = [
  0, 0, 3309144.53, 3718360.61, 4159528.10, 4600695.60,
  ...Array(12).fill(4595370.36),
]
assert.equal(closingNwc.length, 18)
assert.equal(expectedClosingNwc.length, 18)
const expectedNwcMovement = expectedClosingNwc.map((closing, index) =>
  closing - (index === 0 ? 0 : expectedClosingNwc[index - 1]))
for (let index = 0; index < 18; index++) {
  const year = years18[index]
  close(closingNwc[index], expectedClosingNwc[index], 'COMFAR closing NWC ' + year)
  const sourceRow = project.workingCapital[index]
  close(sourceRow.inventory + sourceRow.cash - (sourceRow.payables ?? 0),
    expectedClosingNwc[index], 'Independent source NWC arithmetic ' + year)
}
const mappedSchedules = buildComfarProjectEngineSchedules('comfar-hr-coil-200k', 1403, 18)
assert.ok(mappedSchedules, 'HRCR200 mapped engine schedules must exist')
assert.equal(mappedSchedules.workingCapitalByPeriod.length, 18)
assert.equal(mappedSchedules.equityWorkingCapitalContributionsByPeriod?.length, 18,
  'COMFAR shareholder working-capital funding must map to all 18 engine periods')
const expectedEquityWorkingCapitalFunding = [0,0,3309144.53,...Array(15).fill(0)]
for (let index = 0; index < 18; index++) {
  close(mappedSchedules.equityWorkingCapitalContributionsByPeriod[index], expectedEquityWorkingCapitalFunding[index],
    'Engine-input shareholder working-capital funding ' + years18[index])
  const year = years18[index]
  close(mappedSchedules.workingCapitalByPeriod[index], expectedClosingNwc[index],
    'Engine-input closing NWC mapping ' + year)
  const mappedMovement = mappedSchedules.workingCapitalByPeriod[index] -
    (index === 0 ? 0 : mappedSchedules.workingCapitalByPeriod[index - 1])
  close(mappedMovement, expectedNwcMovement[index], 'Engine-input NWC movement ' + year)
}

// 3) Loan ledger: construction drawdowns and capitalized interest increase debt;
// operating interest is a P&L/cash service item, not principal capitalization.
const debtSchedule = project.financingSchedule
assert.deepEqual(debtSchedule.map(row => Number(row.period)), Array.from({ length: 7 }, (_, i) => 1403 + i))
let debt = 0
for (const row of debtSchedule) {
  const closing = debt + row.loanDisbursement + row.capitalizedInterest - row.principalRepayment
  close(closing, row.closingDebt, 'Loan principal roll-forward ' + row.period)
  assert.ok(row.interestExpense >= 0 && row.principalRepayment >= 0)
  debt = row.closingDebt
}
close(debtSchedule[0].closingDebt, 5002647.73, '1403 closing debt')
close(debtSchedule[1].closingDebt, 8909484.06, '1404 closing debt')
close(debtSchedule[6].closingDebt, 0, '1409 final loan balance')
assert.ok(debtSchedule.slice(2).every(row => row.capitalizedInterest === 0),
  'Operating-period cash interest must not be added again to principal')
assert.ok(debtSchedule.every(row => row.period !== '1420'))

// 4) Published income statement, 1405-1419 (COMFAR printed pages 82-85).
// The P&L shows zero separate depreciation reserve; do not subtract the separate
// aggregate depreciation schedule again from these published profit values.
const pAndL = [
  [43581720,29106327.74,2518570.57,2399043.44,9557778.26],
  [49807680,33264374.56,2518570.57,2099148.40,11925586.47],
  [56033640,37422421.38,2518570.57,1706047.18,14386600.87],
  [62259600,41580468.20,2511553.87,1190771.67,16976806.26],
  [62259600,41580468.20,2451978.82,515350.59,17711802.39],
  [62259600,41580468.20,2402928.82,0,18276202.98],
  [62259600,41580468.20,2402928.82,0,18276202.98],
  [62259600,41580468.20,2402928.82,0,18276202.98],
  [62259600,41580468.20,2402928.82,0,18276202.98],
  [62259600,41580468.20,1184856.72,0,19494275.08],
  [62259600,41580468.20,1184856.72,0,19494275.08],
  [62259600,41580468.20,1184856.72,0,19494275.08],
  [62259600,41580468.20,1180556.64,0,19498575.16],
  [62259600,41580468.20,1146761.92,0,19532369.88],
  [62259600,41580468.20,1138767.69,0,19540364.11],
]
const expectedNetIncome = [
  9079889.35,11329307.15,13667270.83,16127965.95,16826212.27,
  13707152.24,13707152.24,13707152.24,13707152.24,
  14620706.31,14620706.31,14620706.31,14623931.37,14649277.41,14655273.08,
]
assert.equal(pAndL.length, 15)
for (let index = 0; index < pAndL.length; index++) {
  const year = years15[index]
  const [sales, variableCosts, fixedCosts, interest, profitBeforeTax] = pAndL[index]
  assert.ok(sales > variableCosts, 'Gross margin must be positive in ' + year)
  close(sales - variableCosts - fixedCosts - interest, profitBeforeTax,
    'P&L profit before tax ' + year)
  const tax = byYear(project.taxAmountSchedule, 'amount', year)
  close(profitBeforeTax - tax, expectedNetIncome[index], 'P&L net income ' + year)
  const effectiveTax = tax / profitBeforeTax
  close(effectiveTax, year <= 1409 ? 0.05 : 0.25,
    'COMFAR effective tax rate / tax-holiday boundary ' + year, 0.00001)
  const loan = debtSchedule.find(row => Number(row.period) === year)
  close(loan?.interestExpense ?? 0, interest, 'P&L interest vs loan schedule ' + year)
}

// 5) Balance-sheet control totals, 1403-1419 (printed pages 89-93).
// Values are source-transcribed totals, not generated from the Pishran engine.
const balanceSheet = [
  [13907805.03,5002647.73,8905157.30],
  [22001469.06,8909484.06,13091985.00],
  [33425577.30,7944558.42,25481018.88],
  [43490063.78,6679737.75,36810326.03],
  [55499412.72,5021815.87,50477596.85],
  [69454181.27,2848618.47,66605562.80],
  [83431775.07,0,83431775.07],
  [97138927.31,0,97138927.31],
  [110846079.55,0,110846079.55],
  [124553231.78,0,124553231.78],
  [138260384.02,0,138260384.02],
  [152881090.33,0,152881090.33],
  [167501796.65,0,167501796.65],
  [182122502.96,0,182122502.96],
  [196746434.33,0,196746434.33],
  [211395711.74,0,211395711.74],
  [226050984.82,0,226050984.82],
]
assert.equal(balanceSheet.length, 17)
for (let index = 0; index < balanceSheet.length; index++) {
  const [assets, debtBalance, netWorth] = balanceSheet[index]
  close(assets, debtBalance + netWorth, 'Balance sheet equation ' + (1403 + index))
  const sourceDebt = debtSchedule.find(row => Number(row.period) === 1403 + index)?.closingDebt ?? 0
  close(debtBalance, sourceDebt, 'Balance sheet debt vs loan schedule ' + (1403 + index))
}

// 6) CFADS/DSCR and the separate HRCR200 report KPI for the debt-service years only.
// Page 67 project cash flows provide the first five CFADS amounts; pages 44-45/59
// provide contractual principal and cash interest. After 1409 debt service is zero,
// so DSCR is undefined, not zero or infinity.
const debtCoverageYears = [
  { year: 1405, cfads: 9602342.59, equity: 3309144.53, principal: 964925.63, interest: 2399043.44, comfar: 3.84 },
  { year: 1406, cfads: 14451793.80, equity: 0, principal: 1264820.67, interest: 2099148.40, comfar: 4.30 },
  { year: 1407, cfads: 16364704.85, equity: 0, principal: 1657921.89, interest: 1706047.18, comfar: 4.86 },
  { year: 1408, cfads: 18303107.76, equity: 0, principal: 2173197.39, interest: 1190771.67, comfar: 5.44 },
  { year: 1409, cfads: 18712850.68, equity: 0, principal: 2848618.47, interest: 515350.59, comfar: 5.56 },
]
for (const row of debtCoverageYears) {
  const service = row.principal + row.interest
  const dscr = row.cfads / service
  const comfarCoverage = (row.cfads + row.equity) / service
  close(Number(comfarCoverage.toFixed(2)), row.comfar, 'COMFAR published coverage ' + row.year, 0.001)
  assert.ok(Number.isFinite(dscr) && dscr > 0, 'Standard DSCR must be finite for debt service year ' + row.year)
  if (row.year === 1405) {
    close(dscr, 2.8544681565695846, 'Standard DSCR excludes shareholder equity')
    assert.ok(comfarCoverage > dscr, '1405 COMFAR coverage includes a separately disclosed equity contribution')
  } else close(dscr, comfarCoverage, 'No equity adjustment after 1405 ' + row.year)
}
assert.ok(debtCoverageYears.every(row => row.principal + row.interest > 0))
assert.equal(debtSchedule.find(row => row.period === '1410'), undefined,
  'No debt-service row should be fabricated after the loan is fully repaid in 1409')

console.log('HRCR200 18-period source audit passed: 18 NWC/tax periods; 7-year debt ledger; 15-year P&L; 17-year balance-sheet control; five debt-service-year CFADS/DSCR and COMFAR coverage checks.')
console.log('LIMITATION: source-schedule arithmetic is validated; full 18-period Pishran engine-output parity is not established. No 1420 P&L/balance sheet or post-1409 debt-service denominator is available in the cited COMFAR statements.')
