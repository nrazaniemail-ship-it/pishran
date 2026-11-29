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
 assert.equal(Object.hasOwn(engineInput ?? {}, 'annualEquityWorkingCapitalContributions'), false,
   'No explicit equity working-capital funding schedule means the full WC change remains in shareholder cash flow')
 assert.ok(Math.abs(engineOutput.rows?.[0]?.equityFreeCashFlow - (-8905157.30)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.equityFreeCashFlow - (-4186827.70)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.equityFreeCashFlow - 6238373.52) < 0.05)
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
 console.log('HRCR200 three-statement diagnostics:', JSON.stringify(statements.map(row=>({period:row.period,balanceDifference:row.balanceSheet.balanceDifference,reconciled:row.balanceSheet.reconciled,movementChecks:row.movementChecks,closingCash:row.cashFlowStatement.closingCash,totalAssets:row.balanceSheet.totalAssets,totalLiabilitiesAndEquity:row.balanceSheet.totalLiabilitiesAndEquity}))))
 assert.ok(statements.every(row => row.balanceSheet.reconciled && Math.abs(row.balanceSheet.balanceDifference) < 0.05 && Object.values(row.movementChecks).every(value => Math.abs(value) < 0.05)),
  'All 18 HRCR200 income statement, cash-flow and balance-sheet movements must reconcile within 0.05.')
 assert.ok(Math.abs(engineOutput.rows?.[16]?.otherIncome - 13735466.82) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[17]?.otherIncome ?? 0) < 0.05)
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
