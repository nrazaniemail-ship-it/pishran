import assert from 'node:assert/strict'

// Source: COMFAR III HRCR200, annual financial cash flows (pp. 43-45, 67),
// shareholder cash flow (p. 76), balance sheet (p. 89), and ratios (p. 104).
// This is a source-data regression for the HRCR200-specific COMFAR indicator.
// It is intentionally separate from the engine's standard CFADS-based DSCR.

const baseline = {
  projectId: 'comfar-hr-coil-200k',
  scenario: 'comfar-base-shareholder-funded-working-capital',
  unit: 'COMFAR report monetary unit',
  rows: [
    { year: 1405, netCashFlow: 9602342.59, cfads: 9602342.59, paidInEquity: 3309144.53, workingCapitalIncrease: 3309144.53, shortTermLoan: 0, longTermPrincipal: 964925.63, longTermInterest: 2399043.44, comfarRatioRounded: 3.84 },
    { year: 1406, netCashFlow: 14451793.80, cfads: null, paidInEquity: 0, workingCapitalIncrease: null, shortTermLoan: 0, longTermPrincipal: 1264820.67, longTermInterest: 2099148.40, comfarRatioRounded: 4.30 },
    { year: 1407, netCashFlow: 16364704.86, cfads: null, paidInEquity: 0, workingCapitalIncrease: null, shortTermLoan: 0, longTermPrincipal: 1657921.89, longTermInterest: 1706047.18, comfarRatioRounded: 4.86 },
    { year: 1408, netCashFlow: 18303107.76, cfads: null, paidInEquity: 0, workingCapitalIncrease: null, shortTermLoan: 0, longTermPrincipal: 2173197.39, longTermInterest: 1190771.67, comfarRatioRounded: 5.44 },
    { year: 1409, netCashFlow: 18712850.69, cfads: null, paidInEquity: 0, workingCapitalIncrease: null, shortTermLoan: 0, longTermPrincipal: 2848618.47, longTermInterest: 515350.59, comfarRatioRounded: 5.56 },
  ],
}

// Alternative / documented discrepancy only:
// the feasibility report p. 122 describes year-one working capital as a
// 28% short-term facility. It conflicts with the COMFAR base cash-flow table,
// which records shareholder equity and zero short-term borrowing. No verified
// short-term repayment schedule is available in the reviewed source set;
// therefore this alternative is not blended into this baseline fixture.

const expectedPreciseComfarRatios = [
  3.83817058103926,
  4.296054303495722,
  4.864701345188052,
  5.440926308638523,
  5.562729726771031,
]
const expectedStandardDscrForFirstOperatingYear = 2.8544681565695846
const close = (actual, expected, label, tolerance = 1e-8) => {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    label + ': expected ' + expected + ', received ' + actual)
}

assert.equal(baseline.projectId, 'comfar-hr-coil-200k')
assert.equal(baseline.rows.length, 5, 'The regression must cover exactly five operating years.')
assert.deepEqual(baseline.rows.map(row => row.year), [1405, 1406, 1407, 1408, 1409])

for (const [index, row] of baseline.rows.entries()) {
  assert.equal(row.shortTermLoan, 0, 'COMFAR base case must not introduce short-term borrowing in ' + row.year + '.')
  assert.ok([row.netCashFlow, row.paidInEquity, row.longTermPrincipal, row.longTermInterest]
    .every(Number.isFinite), 'All source cash-flow and debt-service values must be finite in ' + row.year + '.')
  assert.ok(row.paidInEquity >= 0 && row.longTermPrincipal >= 0 && row.longTermInterest >= 0)
  const longTermDebtService = row.longTermPrincipal + row.longTermInterest
  assert.ok(longTermDebtService > 0, 'Long-term debt service must be positive in ' + row.year + '.')

  // HRCR200-specific COMFAR ratio: add paid-in shareholder equity once.
  const comfarRatio = (row.netCashFlow + row.paidInEquity) / longTermDebtService
  close(comfarRatio, expectedPreciseComfarRatios[index], 'Precise COMFAR debt coverage ' + row.year)
  close(Number(comfarRatio.toFixed(2)), row.comfarRatioRounded, 'Published COMFAR ratio ' + row.year, 0.001)

  // The standard DSCR remains a separate CFADS / (principal + interest) KPI.
  // Do not add paid-in equity to its numerator.
  if (row.year === 1405) {
    assert.equal(row.cfads, 9602342.59, 'The 1405 standard DSCR input must be CFADS, not equity-adjusted cash flow.')
    const standardDscr = row.cfads / longTermDebtService
    close(standardDscr, expectedStandardDscrForFirstOperatingYear,
      'Standard DSCR 1405 must exclude shareholder equity')
    assert.ok(comfarRatio > standardDscr,
      'The COMFAR-specific ratio may exceed standard DSCR only by the separately disclosed equity contribution.')
  }
}

const firstYear = baseline.rows[0]
assert.equal(firstYear.paidInEquity, 3309144.53,
  'The 1405 shareholder cash contribution must match the COMFAR funding table.')
assert.equal(firstYear.workingCapitalIncrease, 3309144.53,
  'The 1405 working-capital increase must match the COMFAR source schedule.')
assert.equal(firstYear.shortTermLoan, 0,
  'The base case classifies the 1405 funding as shareholder equity, not short-term debt.')

// Explicit anti-double-count guard: the formula contains exactly one paidInEquity
// term; equality with working-capital increase is a reconciliation, not a second
// amount to add to the numerator.
const firstYearDebtService = firstYear.longTermPrincipal + firstYear.longTermInterest
const onceAdded = (firstYear.netCashFlow + firstYear.paidInEquity) / firstYearDebtService
const twiceAdded = (firstYear.netCashFlow + 2 * firstYear.paidInEquity) / firstYearDebtService
close(onceAdded, expectedPreciseComfarRatios[0], '1405 equity added exactly once')
assert.ok(Math.abs(twiceAdded - onceAdded) > 0.9,
  'The fixture must detect accidental double counting of the working-capital equity contribution.')

console.log('HRCR200 five-year COMFAR long-term debt coverage regression passed; standard DSCR remains separate.')
