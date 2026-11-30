import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const baseUrl = process.env.PISHRA_HRCR200_BASE_URL ?? 'http://127.0.0.1:4178/'
const browser = await chromium.launch({ headless: true })
try {
 const page = await browser.newPage()
 const pageErrors = []
 page.on('pageerror', error => pageErrors.push(error.message))
 await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
 await page.getByRole('button', { name: 'پروژه‌ها' }).click()
 const project = page.locator('.project-card').filter({ hasText: 'خط نورد گرم کلاف' })
 assert.equal(await project.count(), 1, 'the HRCR200 hot-coil project must be uniquely identified')
 await project.waitFor({ state: 'visible', timeout: 20000 })
 await project.click()
 await page.locator('.fw-steps button').filter({ hasText: 'جریان نقدی و شاخص‌های مالی' }).click()
 await page.getByTestId('hrcr200-periodic-source').waitFor({ state: 'attached', timeout: 30000 })
 await page.waitForFunction(() => { const marker = document.querySelector('[data-testid="hrcr200-periodic-source"]'); return !!marker && !marker.textContent?.includes('warnings=no-result') }, null, { timeout: 30000 })
 const periodicStatus = await page.getByTestId('hrcr200-periodic-source').textContent()
 console.log('HRCR200 periodic result status:', periodicStatus)
 const inputDiagnostic = await page.getByTestId('hrcr200-engine-input-diagnostic').textContent()
 const outputDiagnostic = await page.getByTestId('hrcr200-periodic-output-diagnostic').textContent()
 const engineInput = JSON.parse(inputDiagnostic ?? '{}').input
 const engineOutput = JSON.parse(outputDiagnostic ?? '{}')
 const statementsDiagnostic = await page.getByTestId('hrcr200-periodic-statements-diagnostic').textContent()
 const statements = JSON.parse(statementsDiagnostic ?? '[]')
 console.log('HRCR200 periodic input diagnostics:', inputDiagnostic)
 console.log('HRCR200 periodic engine output rows:', outputDiagnostic)
 assert.equal(engineInput?.dayCountBasis, 365, 'COMFAR annual IRR must use the 365-day basis')
 assert.equal(engineInput?.valuationDate, '2026-03-20', '12/1404 must resolve to the end of the Jalali month')
 assert.equal(engineInput?.discountRatePercent, 25)
 assert.equal(engineInput?.equityDiscountRatePercent, 30)
 assert.equal(engineInput?.capitalizedInterestIsSeparateFromPreOperatingCost, true)
 assert.ok(Math.abs(engineInput?.annualPreOperatingCost?.[0] - 71948.10) < 0.01)
 assert.ok(Math.abs(engineInput?.annualPreOperatingCost?.[1] - 167878.90) < 0.01)
 assert.equal(engineInput?.annualVariableCost?.[2], 30130083.97)
 assert.equal(engineInput?.annualFixedCost?.[2], 62260)
 assert.ok(Array.isArray(engineInput?.annualEquityWorkingCapitalContributions),
  'COMFAR-documented shareholder working-capital funding must be explicitly mapped to the periodic engine')
 assert.ok(Math.abs(engineInput.annualEquityWorkingCapitalContributions[2] - 3309144.53) < 0.02,
  'COMFAR initial working-capital equity contribution 1405: expected 3309144.53, received ' + engineInput.annualEquityWorkingCapitalContributions[2])
 assert.ok(Math.abs(engineInput.periodTerminalOtherIncomeByPeriod?.[16] - 13735466.82) < 0.02,
  'COMFAR terminal other income must be marked separately while retaining the valuation-date period')
 assert.equal(engineInput.periodTerminalOtherIncomeByPeriod?.[17], 0)
 assert.ok(Math.abs(engineOutput.rows?.[0]?.equityFreeCashFlow - (-8905157.30)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.equityFreeCashFlow - (-4186827.70)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.equityFreeCashFlow - 6238373.52) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.equityWorkingCapitalContribution - 3309144.53) < 0.02,
  'The 1405 shareholder working-capital contribution must reach the actual engine row.')
 assert.ok(Math.abs(engineOutput.rows?.[0]?.projectFreeCashFlow - (-13907805.03)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.projectFreeCashFlow - (-8093664.03)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[0]?.capitalizedInterest - 1186151.73) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.capitalizedInterest - 2112481.33) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.projectFreeCashFlow - 9602342.59) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[16]?.projectFreeCashFlow - 28443491.36) < 0.05)
 assert.ok(Math.abs((engineOutput.rows?.[17]?.revenue ?? 0) - 591725.812685827) < 0.05,
  'The final calendar period must retain the at-cost liquidation proceeds for the remaining finished goods.')
 assert.ok(Math.abs((engineOutput.rows?.[17]?.costOfGoodsSold ?? 0) - 591725.812685827) < 0.05,
  'At-cost finished-goods liquidation must carry its matching cost of sales in the terminal period.')
 assert.ok(Math.abs(engineOutput.rows?.[17]?.projectFreeCashFlow ?? 0) < 0.05,
  'At-cost terminal inventory liquidation must not create incremental project profit or NPV.')
 assert.ok(Math.abs(engineOutput.rows?.[17]?.equityFreeCashFlow ?? 0) < 0.05,
  'At-cost terminal inventory liquidation must not create incremental shareholder profit or NPV.')
 assert.ok(Math.abs(engineOutput.totalAutomaticEquity ?? Number.NaN) < 0.05,
  'Capitalized construction interest must not be funded a second time with automatic shareholder equity.')
 assert.ok(Math.abs(engineOutput.peakFundingGap ?? Number.NaN) < 0.05,
  'Separately capitalized construction interest must not create a duplicate construction funding gap.')
 assert.equal(engineOutput.warnings?.length, 0, 'The HRCR200 base case must not retain unfunded construction warnings after capitalized interest is separated.')
 assert.equal(statements.length, 18, 'All 18 HRCR200 periods must produce linked financial statements')
 // Independent COMFAR report controls for actual periodic-engine output (not source-to-source arithmetic).
 const close = (actual, expected, label, tolerance = 0.02) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
   label + ': expected ' + expected + ', received ' + actual)
 // COMFAR III Expert HRCR200: P&L pages 82-85; balance sheet pages 89-93.
 // The report publishes 15 operating-year P&L periods (1405-1419) and
 // 17 balance-sheet periods (1403-1419); it does not publish a 1420 P&L/BS.
 const expectedInterestByOperatingYear = [2399043.44,2099148.40,1706047.18,1190771.67,515350.59,
  ...Array(10).fill(0)]
 const expectedNwc = [0,0,3309144.53,3718360.61,4159528.10,4600695.60,...Array(12).fill(4595370.36)]
 const expectedRevenue = [43581720,49807680,56033640,...Array(12).fill(62259600)]
 const expectedVariableCost = [30130083.97,34288130.79,38446177.61,...Array(12).fill(42604224.43)]
 const expectedDepreciation = [1432554.34,1432554.34,1432554.34,1425537.64,1365962.59,
  1316912.59,1316912.59,1316912.59,1316912.59,98840.49,98840.49,98840.49,94540.41,60745.69,52751.46]
 const expectedTax = [477888.91,596279.32,719330.04,848840.31,885590.12,
  4569050.75,4569050.75,4569050.75,4569050.75,4873568.77,4873568.77,4873568.77,
  4874643.79,4883092.47,4885091.03]
 const expectedAssets = [13907805.03,22001469.06,33425577.30,43490063.78,55499412.72,
  69454181.27,83431775.07,97138927.31,110846079.55,124553231.78,138260384.02,
  152881090.33,167501796.65,182122502.96,196746434.33,211395711.74,226050984.82]
 const expectedDebt = [5002647.73,8909484.06,7944558.42,6679737.75,5021815.87,2848618.47,...Array(11).fill(0)]
 const expectedNetWorth = [8905157.30,13091985.00,25481018.88,36810326.03,50477596.85,
  66605562.80,83431775.07,97138927.31,110846079.55,124553231.78,138260384.02,
  152881090.33,167501796.65,182122502.96,196746434.33,211395711.74,226050984.82]
 const expectedNetFixedAssets = [13907805.03,22001469.06,20568914.72,19136360.38,17703806.05,
  16278268.41,14912305.82,13595393.24,12278480.65,10961568.06,9644655.48,9545814.99,
  9446974.50,9348134.02,9253593.61,9192847.92,9140096.46]
 const expectedCurrentAssets = [0,0,12856662.58,24353703.40,37795606.68,53175912.86,
  68519469.25,83543534.07,98567598.90,113591663.72,128615728.54,143335275.34,
  158054822.14,172774368.94,187492840.72,202202863.82,216910888.36]
 const expectedPaidInCapital = [8905157.30,13091985.00,...Array(15).fill(16401129.53)]
 const expectedRetainedEarnings = [0,0,9079889.35,20409196.50,34076467.32,50204433.27,
  67030645.54,80737797.78,94444950.02,108152102.25,121859254.49,136479960.80,
  151100667.12,165721373.43,180345304.80,194994582.21,209649855.29]
 const expectedProfitBeforeTax = [9557778.26,11925586.47,14386600.87,16976806.26,17711802.39,
  18276202.98,18276202.98,18276202.98,18276202.98,19494275.08,19494275.08,19494275.08,
  19498575.16,19532369.88,19540364.11]
 const expectedNetIncome = [9079889.35,11329307.15,13667270.83,16127965.95,16826212.27,
  13707152.24,13707152.24,13707152.24,13707152.24,14620706.31,14620706.31,14620706.31,
  14623931.37,14649277.41,14655273.08]
 for (let index = 0; index < 18; index++) {
  close(engineOutput.rows?.[index]?.closingWorkingCapital, expectedNwc[index],
   'Engine closing NWC ' + (1403 + index))
 }
 for (let index = 0; index < 15; index++) {
  const row = engineOutput.rows?.[index + 2]
  const year = 1405 + index
  close(row?.revenue, expectedRevenue[index], 'Engine revenue ' + year)
  close(row?.variableCost, expectedVariableCost[index], 'Engine variable cost ' + year)
  close(row?.fixedCost, 62260, 'Engine fixed operating cost ' + year)
  close(row?.depreciation, expectedDepreciation[index], 'Engine depreciation ' + year)
  close(row?.tax, expectedTax[index], 'Engine tax ' + year)
  close(row?.interestExpense, expectedInterestByOperatingYear[index],
   'Engine P&L financing cost ' + year)
  close((statements[index + 2]?.incomeStatement?.profitBeforeTax ?? Number.NaN),
   (row?.ebit ?? Number.NaN) - expectedInterestByOperatingYear[index],
   'Engine P&L profit before tax bridge (EBIT less financing cost) ' + year, 0.05)
  close((statements[index + 2]?.incomeStatement?.netIncome ?? Number.NaN),
   expectedProfitBeforeTax[index] - expectedTax[index],
   'Engine P&L net income bridge (PBT less income tax) ' + year, 0.05)
 }
 const expectedPrincipal = [964925.63,1264820.67,1657921.89,2173197.39,2848618.47]
 const expectedInterest = [2399043.44,2099148.40,1706047.18,1190771.67,515350.59]
 const expectedCfads = [9602342.59,14451793.80,16364704.85,18303107.76,18712850.68]
 const expectedEquityCashFlow = [6238373.52,11087824.73,13000735.78,14939138.70,15348881.62]
 // Extend source-backed coverage from the five debt-service years to all 18 project periods.
 // CFADS is reconstructed from COMFAR net sales (p.29), cash operating costs/marketing
 // (pp.59-62), tax schedule (pp.59-62), and the NWC movement (working-capital report).
 const expectedPrincipal18 = [0,0,964925.63,1264820.67,1657921.89,2173197.39,2848618.47,...Array(11).fill(0)]
 const expectedInterest18 = [0,0,2399043.44,2099148.40,1706047.18,1190771.67,515350.59,...Array(11).fill(0)]
 const expectedDrawdown18 = [3816496,1794355,...Array(16).fill(0)]
 const expectedCapitalizedInterest18 = [1186151.73,2112481.33,...Array(16).fill(0)]
 const expectedLoanClosing18 = [5002647.73,8909484.06,7944558.42,6679737.75,5021815.87,2848618.47,...Array(12).fill(0)]
 const expectedDebtRoundingAdjustment18 = [0,0,0.01,0,-0.01,0.01,...Array(12).fill(0)]
 const expectedOperatingCashFlow18 = [0,0,...expectedNetIncome.map((income,index) =>
  income + expectedDepreciation[index] - (expectedNwc[index+2] - expectedNwc[index+1])),13735466.82]
 const expectedInvestingCashFlow18 = [-12721653.30,-5981182.70,...Array(16).fill(0)]
 const expectedFinancingCashFlow18 = [12721653.30,5981182.70,2344218.90,-1264820.67,-1657921.89,-2173197.39,-2848618.47,...Array(11).fill(0)]
 const expectedClosingCash18 = [0,0,9547518.05,20635342.79,33636078.58,48575217.28,
  63924098.91,78948163.73,93972228.55,108996293.37,124020358.19,138739904.99,
  153459451.79,168178998.59,182897470.37,197607493.47,212315518.00,226050984.82]
 const expectedPage104Coverage = [3.83817058103926,4.296054303495722,4.864701345188052,5.440926308638523,5.562729726771031]
 const loanScheduleEntries = Object.values(engineOutput.loanSchedules ?? {})
 assert.equal(loanScheduleEntries.length,1,'HRCR200 must expose exactly one source-backed long-term loan schedule')
 const loanRows18 = loanScheduleEntries[0]
 assert.equal(loanRows18.length,18,'The loan ledger must align to all 18 HRCR200 calendar periods')
 const fullPeriodReconciliation = []
 for (let index = 0; index < 18; index++) {
  const year = 1403 + index
  const row = engineOutput.rows?.[index]
  const loan = loanRows18[index]
  const openingNwc = index === 0 ? 0 : expectedNwc[index - 1]
  const nwcMovement = expectedNwc[index] - openingNwc
  close(row?.changeInWorkingCapital,nwcMovement,'Engine NWC movement ' + year)
  close(row?.equityWorkingCapitalContribution,index === 2 ? 3309144.53 : 0,
   'One-time shareholder WC funding ' + year)
  close(row?.debtDrawdown,expectedDrawdown18[index],'Engine loan drawdown ' + year)
  close(row?.capitalizedInterest,expectedCapitalizedInterest18[index],'Engine capitalized interest ' + year)
  close(row?.principal,expectedPrincipal18[index],'Engine principal repayment ' + year)
  close(row?.interestExpense,expectedInterest18[index],'Engine cash interest ' + year)
  close(loan.drawdown,expectedDrawdown18[index],'Loan-ledger drawdown ' + year)
  close(loan.capitalizedInterest,expectedCapitalizedInterest18[index],'Loan-ledger capitalized interest ' + year)
  close(loan.principal,expectedPrincipal18[index],'Loan-ledger principal ' + year)
  close(loan.interestExpense,expectedInterest18[index],'Loan-ledger interest ' + year)
  close(loan.closingBalance,expectedLoanClosing18[index],'Loan-ledger closing balance ' + year,0.005)
  const debtChecks = statements[index]?.movementChecks
  close(debtChecks?.debtRoundingAdjustment,expectedDebtRoundingAdjustment18[index],
   'Independent loan cent-rounding adjustment ' + year,0.000001)
  close(debtChecks?.debtSchedule,0,'Balance-sheet debt equals authoritative loan closing balance ' + year,0.000001)
  close((debtChecks?.debt ?? Number.NaN) + (debtChecks?.debtRoundingAdjustment ?? Number.NaN),0,
   'Debt movement residual is fully explained by loan cent rounding ' + year,0.000001)
  close(loan.debtService,expectedPrincipal18[index]+expectedInterest18[index],'Loan-ledger debt service ' + year)
  close(row?.debtService,expectedPrincipal18[index]+expectedInterest18[index],'Engine debt service ' + year)
  const expectedCfads = index >= 2 && index <= 16
   ? expectedRevenue[index-2] - expectedVariableCost[index-2] - 62260 - expectedTax[index-2] - nwcMovement
   : 0
  close(row?.cfads,expectedCfads,'COMFAR-derived CFADS ' + year,0.03)
  const debtService = expectedPrincipal18[index] + expectedInterest18[index]
  if (debtService > 0) {
   const expectedDscr = expectedCfads / debtService
   close(row?.dscr,expectedDscr,'Standard CFADS DSCR ' + year,0.00002)
   if (index >= 2 && index <= 6) {
    const page104 = (expectedCfads + (index === 2 ? 3309144.53 : 0)) / debtService
    close(page104,expectedPage104Coverage[index-2],'Reconstructed COMFAR page-104 ratio ' + year,0.00002)
   }
  } else {
   assert.equal(row?.dscr,null,'DSCR must be undefined when no contractual debt service exists in ' + year)
  }
  fullPeriodReconciliation.push({
   year,nwc:expectedNwc[index],nwcMovement,cfads:row?.cfads,
   principal:row?.principal,interest:row?.interestExpense,debtService:row?.debtService,
   dscr:row?.dscr,closingDebt:loan.closingBalance,
  })
 }
 console.log('HRCR200 18-period CFADS/DSCR/debt reconciliation:',JSON.stringify(fullPeriodReconciliation))
 for (let index = 0; index < 5; index++) {
  const row = engineOutput.rows?.[index + 2]
  const year = 1405 + index
  close(row?.principal, expectedPrincipal[index], 'Engine principal ' + year)
  close(row?.interestExpense, expectedInterest[index], 'Engine interest ' + year)
  close(row?.cfads, expectedCfads[index], 'Engine CFADS ' + year, 0.02)
  close(row?.equityFreeCashFlow, expectedEquityCashFlow[index],
   'Engine shareholder free cash flow retains the full NWC movement ' + year, 0.05)
 }
 // Independent reconstruction of COMFAR III Expert HRCR200 page 104.
 // Page-104 coverage is NOT the standard DSCR: it includes the one-time
 // shareholder-funded opening NWC contribution in the 1405 numerator only.
 const initialWorkingCapitalEquity = 3309144.53
 const firstOperatingRow = engineOutput.rows?.[2]
 const page104DebtService = firstOperatingRow?.principal + firstOperatingRow?.interestExpense
 const page104Numerator = firstOperatingRow?.cfads + firstOperatingRow?.equityWorkingCapitalContribution
 const page104CoverageRatio = page104Numerator / page104DebtService
 const standardDscr = firstOperatingRow?.cfads / page104DebtService
 close(firstOperatingRow?.equityWorkingCapitalContribution, initialWorkingCapitalEquity,
  'Page-104 opening working-capital equity contribution is counted once in 1405')
 close(page104Numerator, 12911487.12, 'COMFAR page-104 numerator 1405')
 close(page104DebtService, 3363969.07, 'COMFAR page-104 debt service 1405')
 close(page104CoverageRatio, 3.83817, 'COMFAR page-104 coverage ratio 1405', 0.00002)
 close(standardDscr, 2.85447, 'Standard operating DSCR 1405', 0.00002)
 for (let index = 1; index < 5; index++) {
  const year = 1405 + index
  const row = engineOutput.rows?.[index + 2]
  close(row?.equityWorkingCapitalContribution, 0,
   'Opening working-capital equity contribution must not repeat in ' + year, 0.02)
  close(engineInput.annualEquityWorkingCapitalContributions?.[index + 2], 0,
   'Mapped opening working-capital equity funding must not repeat in ' + year, 0.02)
 }
 console.log('HRCR200 COMFAR page-104 ratio audit:', JSON.stringify({
  year: 1405, numerator: page104Numerator, debtService: page104DebtService,
  page104CoverageRatio, standardDscr,
  oneTimeWorkingCapitalEquity: initialWorkingCapitalEquity,
  laterYearContributions: engineOutput.rows?.slice(3, 7).map(row => row?.equityWorkingCapitalContribution),
 }))
 for (let index = 0; index < 17; index++) {
  const year = 1403 + index
  close(statements[index]?.balanceSheet?.totalAssets, expectedAssets[index],
   'Engine balance-sheet total assets ' + year, 0.05)
  close(statements[index]?.balanceSheet?.totalLiabilitiesAndEquity, expectedAssets[index],
   'Engine balance-sheet liabilities and equity ' + year, 0.05)
  close(statements[index]?.balanceSheet?.debt, expectedDebt[index],
   'Engine balance-sheet long-term debt ' + year, 0.005)
  close(statements[index]?.balanceSheet?.totalLiabilities, expectedDebt[index],
   'Engine balance-sheet total liabilities ' + year, 0.005)
  close((statements[index]?.balanceSheet?.totalLiabilities ?? Number.NaN) -
   (statements[index]?.balanceSheet?.debt ?? Number.NaN), 0,
   'Engine balance-sheet current liabilities (COMFAR reports zero) ' + year, 0.05)
  close(statements[index]?.balanceSheet?.totalEquity, expectedNetWorth[index],
   'Engine balance-sheet total equity / COMFAR net worth ' + year, 0.05)
  close(statements[index]?.balanceSheet?.paidInCapital, expectedPaidInCapital[index],
   'Engine balance-sheet paid-in capital ' + year, 0.05)
  close(statements[index]?.balanceSheet?.retainedEarnings, expectedRetainedEarnings[index],
   'Engine balance-sheet retained earnings ' + year, 0.05)
  close((statements[index]?.balanceSheet?.paidInCapital ?? 0) +
   (statements[index]?.balanceSheet?.retainedEarnings ?? 0) +
   (statements[index]?.balanceSheet?.grants ?? 0), expectedNetWorth[index],
   'Engine balance-sheet equity component roll-up ' + year, 0.05)
  close((statements[index]?.balanceSheet?.netFixedAssets ?? 0) +
   (statements[index]?.balanceSheet?.deferredPreOperatingAssets ?? 0), expectedNetFixedAssets[index],
   'Engine balance-sheet net fixed assets plus deferred pre-operating assets ' + year, 0.05)
  close((statements[index]?.balanceSheet?.cash ?? 0) +
   (statements[index]?.balanceSheet?.netWorkingCapital ?? 0), expectedCurrentAssets[index],
   'Engine balance-sheet current assets ' + year, 0.05)
 }
 for (let index = 0; index < 15; index++) {
  const year = 1405 + index
  close(statements[index + 2]?.incomeStatement?.profitBeforeTax, expectedProfitBeforeTax[index],
   'Engine P&L profit before tax ' + year, 0.05)
  close(statements[index + 2]?.incomeStatement?.netIncome, expectedNetIncome[index],
   'Engine P&L net income ' + year, 0.05)
 }
 for (let index = 0; index < 17; index++) {
  const year = 1403 + index
  const bs = statements[index]?.balanceSheet
  console.log('HRCR200 COMFAR balance-sheet detail:', JSON.stringify({
   year, totalAssets: bs?.totalAssets, cash: bs?.cash, netWorkingCapital: bs?.netWorkingCapital,
   netFixedAssets: bs?.netFixedAssets, deferredPreOperatingAssets: bs?.deferredPreOperatingAssets,
   currentAssets: (bs?.cash ?? 0) + (bs?.netWorkingCapital ?? 0),
   longTermDebt: bs?.debt, totalEquity: bs?.totalEquity,
   paidInCapital: bs?.paidInCapital, retainedEarnings: bs?.retainedEarnings,
   totalLiabilitiesAndEquity: bs?.totalLiabilitiesAndEquity,
  }))
 }
 for (let index = 0; index < 15; index++) {
  const year = 1405 + index
  const pnl = statements[index + 2]?.incomeStatement
  console.log('HRCR200 COMFAR P&L detail:', JSON.stringify({
   year, revenue: pnl?.revenue, otherIncome: pnl?.otherIncome, ebitda: pnl?.ebitda,
   depreciation: pnl?.depreciation, ebit: pnl?.ebit, interest: pnl?.interest,
   profitBeforeTax: pnl?.profitBeforeTax, tax: pnl?.tax, netIncome: pnl?.netIncome,
  }))
 }
 // Independently reconcile every period's three cash-flow sections to the COMFAR-derived
 // P&L, tax, working-capital, construction investment and financing schedules.
 for (let index = 0; index < 18; index++) {
  const year = 1403 + index
  const cashFlow = statements[index]?.cashFlowStatement
  const expectedNetChange = expectedClosingCash18[index] - (index ? expectedClosingCash18[index-1] : 0)
  close(cashFlow?.operatingCashFlow,expectedOperatingCashFlow18[index],
   'COMFAR operating cash flow ' + year,0.05)
  close(cashFlow?.investingCashFlow,expectedInvestingCashFlow18[index],
   'COMFAR investing cash flow ' + year,0.05)
  close(cashFlow?.financingCashFlow,expectedFinancingCashFlow18[index],
   'COMFAR financing cash flow ' + year,0.05)
  close(cashFlow?.netChangeInCash,expectedNetChange,
   'COMFAR net change in cash ' + year,0.05)
  close(cashFlow?.closingCash,expectedClosingCash18[index],
   'COMFAR closing cash roll-forward ' + year,0.05)
 }
 close(statements[16]?.cashFlowStatement?.closingCash, 212315518.00,
  'COMFAR closing cash before terminal liquidation in 1419', 0.05)
 close(statements[17]?.cashFlowStatement?.closingCash, 226050984.82,
  'COMFAR terminal cash after liquidation in 1420', 0.05)
 // No COMFAR 1420 P&L/BS statement is available; terminal proceeds are tested only as a separate valuation cash flow.
 console.log('HRCR200 three-statement diagnostics:', JSON.stringify(statements.map(row=>({period:row.period,balanceDifference:row.balanceSheet.balanceDifference,reconciled:row.balanceSheet.reconciled,movementChecks:row.movementChecks,closingCash:row.cashFlowStatement.closingCash,totalAssets:row.balanceSheet.totalAssets,totalLiabilitiesAndEquity:row.balanceSheet.totalLiabilitiesAndEquity}))))
 assert.ok(statements.every(row => row.balanceSheet.reconciled && Math.abs(row.balanceSheet.balanceDifference) < 0.05 && Object.values(row.movementChecks).every(value => Math.abs(value) < 0.05)),
  'All 18 HRCR200 income statement, cash-flow and balance-sheet movements must reconcile within 0.05.')
 assert.ok(Math.abs(engineOutput.rows?.[16]?.otherIncome ?? 0) < 0.05,
  'Terminal liquidation proceeds must not be classified as operating other income in 1419.')
 assert.ok(Math.abs((engineOutput.rows?.[16]?.terminalOtherIncome ?? 0) - 13735466.82) < 0.05,
  'The 1420 COMFAR liquidation amount must remain a separate terminal valuation cash flow.')
 assert.ok(Math.abs((engineOutput.rows?.[16]?.cfads ?? 0) - 14708024.54) < 0.05,
  'Operating CFADS in 1419 must exclude terminal liquidation proceeds.')
 assert.ok(Math.abs(engineOutput.rows?.[17]?.otherIncome ?? 0) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[17]?.terminalOtherIncome ?? 0) < 0.05)
 assert.ok(periodicStatus?.startsWith('periodic|valid|'), 'final periodic result must be valid and aligned; status=' + periodicStatus + '; inputs=' + inputDiagnostic)
 assert.match(periodicStatus, /rows=18\|periods=18\|first=2024-03-20\|last=2042-03-20\|/, 'HRCR200 periods must match the 18 Jalali fiscal years including liquidation')
 const parse = value => Number.parseFloat(String(value).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g,'').replace(/٫/g,'.').replace(/[^0-9.+-]/g,''))
 const read = async id => parse(await page.getByTestId(id).innerText())
 const values = { projectNpv: await read('hrcr200-kpi-npv'), projectIrrPercent: await read('hrcr200-kpi-irr'), equityNpv: await read('hrcr200-kpi-equity-npv'), equityIrrPercent: await read('hrcr200-kpi-equity-irr') }
 for (const [key,value] of Object.entries(values)) assert.ok(Number.isFinite(value), key+' must come from a valid periodic result')
 assert.ok(Math.abs(engineOutput.npvProject-31399764.27)<0.02, 'engine project NPV must reconcile to COMFAR at 25% within 0.02: '+engineOutput.npvProject)
 assert.ok(Math.abs(engineOutput.irrProject-48.31)<0.025, 'engine project IRR must reconcile to COMFAR: '+engineOutput.irrProject)
 assert.ok(Math.abs(engineOutput.npvEquity-23579675.01)<0.02, 'engine equity NPV must reconcile to COMFAR at 30% within 0.02: '+engineOutput.npvEquity)
 assert.ok(Math.abs(engineOutput.irrEquity-57.99)<0.025, 'engine equity IRR must reconcile to COMFAR: '+engineOutput.irrEquity)
 assert.ok(Math.abs(values.projectNpv-Math.round(engineOutput.npvProject))<0.01, 'displayed project NPV must match the UI whole-unit rounding')
 assert.ok(Math.abs(values.equityNpv-Math.round(engineOutput.npvEquity))<0.01, 'displayed equity NPV must match the UI whole-unit rounding')
 assert.ok(Math.abs(values.projectIrrPercent-engineOutput.irrProject)<0.025, 'displayed project IRR must match the UI percentage precision')
 assert.ok(Math.abs(values.equityIrrPercent-engineOutput.irrEquity)<0.025, 'displayed equity IRR must match the UI percentage precision')
 console.log('HRCR200 periodic finance browser result:', JSON.stringify({ ...values, comfarReference: { projectNpv: 31399764.27, projectIrrPercent: 48.31, equityNpv: 23579675.01, equityIrrPercent: 57.99 }, pageErrors }))
 assert.deepEqual(pageErrors, [], 'HRCR200 wizard must not emit browser runtime errors')
} finally { await browser.close() }
