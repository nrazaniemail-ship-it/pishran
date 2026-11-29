import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { chromium } from 'playwright'
const baseUrl = process.env.PISHRA_HRCR200_BASE_URL ?? 'http://127.0.0.1:4178/'
const sourceText=await readFile(new URL('../src/features/projects/comfarProjectInputData.ts',import.meta.url),'utf8')
const sourceCode=ts.transpileModule(sourceText,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const sourceModule=await import('data:text/javascript;base64,'+Buffer.from(sourceCode).toString('base64'))
const source=sourceModule.COMFAR_PROJECT_INPUTS['comfar-hr-coil-200k']
const near=(actual,expected,tolerance=0.05,label='value')=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,`${label}: expected ${expected}, received ${actual}, tolerance ${tolerance}`)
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
 await page.getByTestId('hrcr200-three-statement-diagnostic').waitFor({state:'attached',timeout:30000})
 const statementDiagnostic=JSON.parse((await page.getByTestId('hrcr200-three-statement-diagnostic').textContent())??'{}')
 console.log('HRCR200 periodic input diagnostics:', inputDiagnostic)
 console.log('HRCR200 periodic engine output rows:', outputDiagnostic)
 assert.equal(engineInput?.dayCountBasis, 365, 'COMFAR annual IRR must use the 365-day basis')
 assert.equal(engineInput?.valuationDate, '2026-03-20', '12/1404 must resolve to the end of the Jalali month')
 assert.equal(engineInput?.discountRatePercent, 25)
 assert.equal(engineInput?.equityDiscountRatePercent, 30)
 assert.equal(engineInput?.annualVariableCost?.[2], 29106327.74,
   'The COMFAR P&L variable-cost row must not absorb fixed factory cash costs')
 near(engineInput?.annualFixedCost?.[2],1086016.23,0.01,
   'Fixed cash costs must include fixed factory costs plus marketing, excluding depreciation')
 assert.ok(Array.isArray(engineInput?.annualEquityWorkingCapitalContributions),
   'The source-backed working-capital equity contribution must reach the periodic engine')
 near(engineInput.annualEquityWorkingCapitalContributions[2],3309144.53,0.01,'1405 equity working-capital contribution')
 assert.equal(engineInput?.statementPeriodCount,17,
   'COMFAR publishes operating balance sheets through 1419; 1420 is terminal cash-flow-only')
 near(engineInput?.annualTaxRates?.[2],5,0.001,'1405 effective tax rate')
 near(engineInput?.annualTaxRates?.[7],25,0.001,'1410 effective tax rate')
 near(engineInput?.annualDepreciation?.[10],1316912.59,0.01,'1413 depreciation timing')
 near(engineInput?.annualDepreciation?.[11],98840.49,0.01,'1414 depreciation timing')
 assert.equal(engineInput?.preOperatingCostIncludesCapitalizedInterest, true,
   'HRCR200 source pre-production cost already includes its capitalized interest')
 assert.deepEqual(engineInput?.preOperatingCapitalizedInterestByPeriod?.slice(0,3),[1186151.73,2112481.33,0])
 assert.ok(Math.abs((engineOutput.rows?.[0]?.preOperatingCashCost ?? 0) - 71948.10) < 0.05)
 assert.ok(Math.abs((engineOutput.rows?.[1]?.preOperatingCashCost ?? 0) - 167878.90) < 0.05)
 assert.ok(Math.abs((engineOutput.rows?.[0]?.preOperatingAssetAddition ?? 0) - 1258099.83) < 0.05)
 assert.ok(Math.abs((engineOutput.rows?.[1]?.preOperatingAssetAddition ?? 0) - 2280360.23) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[0]?.closingCash ?? 0) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.closingCash ?? 0) < 0.05)
 assert.ok(Math.abs(engineOutput.peakFundingGap ?? 0) < 0.05,
   'The construction-period capitalized interest must not create an unfunded cash gap')
 assert.ok(Math.abs(engineOutput.totalAutomaticEquity ?? 0) < 0.05,
   'The source-backed equity schedule must not be supplemented by duplicate automatic equity')
 assert.ok(Math.abs(engineOutput.rows?.[0]?.equityFreeCashFlow - (-8905157.30)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.equityFreeCashFlow - (-4186827.70)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.equityFreeCashFlow - 6238373.52) < 0.05)
 near(engineOutput.rows?.[2]?.closingCash,9547518.05,0.1,'1405 project cash after working-capital equity funding')
 assert.ok(Math.abs(engineOutput.rows?.[0]?.projectFreeCashFlow - (-13907805.03)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[1]?.projectFreeCashFlow - (-8093664.03)) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[2]?.projectFreeCashFlow - 9602342.59) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[16]?.projectFreeCashFlow - 28443491.36) < 0.05)
 assert.ok(Math.abs(engineOutput.rows?.[17]?.projectFreeCashFlow ?? 0) < 0.05,
  'The terminal calendar period must not fabricate a sale of unsold finished-goods inventory.')
 near(engineInput?.finishedGoodsInventoryByPeriod?.[17],engineInput?.finishedGoodsInventoryByPeriod?.[16],0.01,'terminal finished-goods inventory carry-forward')
 near(engineOutput.rows?.[16]?.otherIncome,13735466.82,0.05,'valuation-only salvage timing')
 near(engineOutput.rows?.[16]?.cashFlowOtherIncome,0,0.01,'no premature salvage cash receipt')
 near(engineOutput.rows?.[17]?.otherIncome,0,0.01,'no duplicate valuation salvage')
 near(engineOutput.rows?.[17]?.cashFlowOtherIncome,13735466.82,0.05,'actual terminal cash proceeds')
 near(engineOutput.rows?.[16]?.cfads,14708024.54,0.1,'1419 CFADS without premature salvage')
 near(engineOutput.rows?.[17]?.cfads,13735466.82,0.1,'1420 terminal CFADS')
 assert.equal(engineOutput.rows?.[17]?.dscr,null,'No debt service remains in terminal 1420')
 near(engineOutput.rows?.[16]?.closingCash,212315518.00,0.2,'1419 closing cash matched to COMFAR balance sheet')
 near(engineOutput.rows?.[17]?.closingCash,226050984.82,0.2,'1420 cash after actual terminal proceeds')
 assert.equal(statementDiagnostic.statementCount,17,'Only source-backed 1403–1419 periods receive full statements')
 assert.equal(statementDiagnostic.rows?.length,17)
 assert.equal(statementDiagnostic.terminalRows?.length,1,'1420 must be reported as a terminal cash-flow-only period')
 near(statementDiagnostic.terminalRows?.[0]?.cashFlowOtherIncome,13735466.82,0.05,'terminal cash flow diagnostic')
 assert.ok(periodicStatus?.startsWith('periodic|valid|'), 'final periodic result must be valid and aligned; status=' + periodicStatus + '; inputs=' + inputDiagnostic)
 assert.match(periodicStatus, /rows=18\|periods=18\|first=2024-03-20\|last=2042-03-20\|/, 'HRCR200 periods must match the 18 Jalali fiscal years including liquidation')

 const incomeByYear=new Map((source.incomeStatementSchedule??[]).map(row=>[Number(row.period),row]))
 const taxByYear=new Map((source.taxAmountSchedule??[]).map(row=>[Number(row.period),row.amount]))
 const rateByYear=new Map((source.effectiveTaxRateSchedule??[]).map(row=>[Number(row.period),row.ratePercent]))
 const depreciationByYear=new Map((source.depreciationSchedule??[]).map(row=>[Number(row.period),row.totalDepreciation]))
 const opexByYear=new Map((source.cashFlowOperatingCostSchedule??[]).map(row=>[Number(row.period),row.amount]))
 const otherIncomeByYear=new Map((source.otherIncomeSchedule??[]).map(row=>[Number(row.period),row.amount]))
 const workingCapitalByYear=new Map((source.workingCapital??[]).map(row=>[Number(row.period),(row.inventory??0)+(row.cash??0)-(row.payables??0)]))
 const fixedInvestmentByYear=new Map()
 for(const asset of source.fixedInvestment??[]) for(const item of asset.periods??[]) fixedInvestmentByYear.set(Number(item.period),(fixedInvestmentByYear.get(Number(item.period))??0)+item.amount)
 const preproductionNetByYear=new Map((source.preproduction??[]).map(row=>[Number(row.period),row.net]))
 const equityByYear=new Map((source.equityCashFlowOutflowSchedule??[]).map(row=>[Number(row.period),row.amount]))
 const workingCapitalEquityByYear=new Map((source.equityWorkingCapitalContributionSchedule??[]).map(row=>[Number(row.period),row.amount]))
 const financingByYear=new Map((source.financingSchedule??[]).map(row=>[Number(row.period),row]))
 const marketingCost=source.operatingCostRows?.find(row=>row.name.includes('بازاریابی'))?.amount??0
 for(const sourcePnl of source.incomeStatementSchedule??[]){
   const index=Number(sourcePnl.period)-1403
   const row=engineOutput.rows[index]
   near(row.revenue,sourcePnl.revenue,0.05,sourcePnl.period+' revenue')
   near(row.variableCost,sourcePnl.variableCost,0.05,sourcePnl.period+' variable cost')
   near(row.fixedCost+row.depreciation,sourcePnl.fixedCost,0.05,sourcePnl.period+' total fixed cost incl. depreciation')
   near(row.depreciation,sourcePnl.depreciation,0.05,sourcePnl.period+' depreciation')
   near(row.ebit,sourcePnl.operatingProfit,0.05,sourcePnl.period+' EBIT')
   near(row.interestExpense,sourcePnl.interestExpense,0.05,sourcePnl.period+' interest expense')
   near(row.tax,sourcePnl.tax,0.05,sourcePnl.period+' tax')
   near(row.taxRatePercent,rateByYear.get(Number(sourcePnl.period)),0.001,sourcePnl.period+' effective tax rate')
   near(row.ebit-row.interestExpense,sourcePnl.profitBeforeTax,0.05,sourcePnl.period+' profit before tax')
   near(row.ebit-row.interestExpense-row.tax,sourcePnl.netIncome,0.05,sourcePnl.period+' net income')
 }
 for(const sourceBs of source.balanceSheetSchedule??[]){
   const index=Number(sourceBs.period)-1403
   const statement=statementDiagnostic.rows[index]
   const bs=statement.balanceSheet
   const cf=statement.cashFlowStatement
   near(bs.totalAssets,sourceBs.totalAssets,0.15,sourceBs.period+' total assets')
   near(bs.cash+bs.netWorkingCapital,sourceBs.currentAssets,0.15,sourceBs.period+' current assets')
   near(bs.netFixedAssets+bs.deferredPreOperatingAssets,sourceBs.fixedAssetsNet,0.15,sourceBs.period+' net fixed and deferred assets')
   near(bs.debt,sourceBs.longTermDebt,0.15,sourceBs.period+' closing debt')
   near(bs.paidInCapital,sourceBs.paidInCapital,0.15,sourceBs.period+' paid-in capital')
   near(bs.retainedEarnings,sourceBs.retainedEarnings,0.15,sourceBs.period+' retained earnings')
   near(bs.totalEquity,sourceBs.totalEquity,0.15,sourceBs.period+' total equity')
   near(bs.totalLiabilitiesAndEquity,sourceBs.totalAssets,0.15,sourceBs.period+' liabilities and equity')
   assert.equal(bs.reconciled,true,sourceBs.period+' three-statement balance sheet must reconcile')
   const year=Number(sourceBs.period)
   const sourceNwc=workingCapitalByYear.get(year)??0
   near(cf.closingCash,sourceBs.currentAssets-sourceNwc,0.15,sourceBs.period+' cash-flow closing cash')
   const priorNwc=workingCapitalByYear.get(year-1)??0
   const deltaNwc=sourceNwc-priorNwc
   const pnl=incomeByYear.get(year)
   const expectedOperating=(pnl?.netIncome??0)+(depreciationByYear.get(year)??0)-deltaNwc
   const loan=financingByYear.get(year)
   const expectedInvesting=-(fixedInvestmentByYear.get(year)??0)-(preproductionNetByYear.get(year)??0)
   const expectedFinancing=(loan?.loanDisbursement??0)+(equityByYear.get(year)??0)+(workingCapitalEquityByYear.get(year)??0)-(loan?.principalRepayment??0)
   near(cf.operatingCashFlow,expectedOperating,0.15,sourceBs.period+' operating cash flow')
   near(cf.investingCashFlow,expectedInvesting,0.15,sourceBs.period+' investing cash flow')
   near(cf.financingCashFlow,expectedFinancing,0.15,sourceBs.period+' financing cash flow')
   near(cf.netChangeInCash,expectedOperating+expectedInvesting+expectedFinancing,0.15,sourceBs.period+' net change in cash')
   const openingCash=index===0?0:(statementDiagnostic.rows[index-1]?.cashFlowStatement?.closingCash??0)
   near(cf.closingCash,openingCash+cf.netChangeInCash,0.15,sourceBs.period+' cash-flow roll-forward')
 }
 const loanRows=Object.values(engineOutput.loanSchedules??{}).flat()
 assert.equal(loanRows.length,18,'The debt schedule must span all 18 project periods')
 for(const sourceLoan of source.financingSchedule??[]){
   const index=Number(sourceLoan.period)-1403
   const loan=loanRows[index]
   near(loan.drawdown,sourceLoan.loanDisbursement,0.05,sourceLoan.period+' loan drawdown')
   near(loan.capitalizedInterest,sourceLoan.capitalizedInterest,0.05,sourceLoan.period+' capitalized interest')
   near(loan.interestExpense,sourceLoan.interestExpense,0.05,sourceLoan.period+' loan interest')
   near(loan.principal,sourceLoan.principalRepayment,0.05,sourceLoan.period+' principal repayment')
   near(loan.closingBalance,sourceLoan.closingDebt,0.05,sourceLoan.period+' closing loan balance')
   near(loan.debtService,sourceLoan.interestExpense+sourceLoan.principalRepayment,0.05,sourceLoan.period+' debt service')
 }
 for(let index=0;index<18;index++){
   const year=1403+index
   const row=engineOutput.rows[index]
   const cashOpex=opexByYear.get(year)??0
   const marketing=cashOpex>0?marketingCost:0
   const deltaNwc=(workingCapitalByYear.get(year)??0)-(workingCapitalByYear.get(year-1)??0)
   const expectedCfads=(incomeByYear.get(year)?.revenue??0)+(otherIncomeByYear.get(year)??0)-cashOpex-marketing-(taxByYear.get(year)??0)-deltaNwc
   near(row.cfads,expectedCfads,0.15,year+' CFADS from source operating cash flow')
   const debtService=(row.interestExpense??0)+(row.principal??0)
   if(debtService>0) near(row.dscr,expectedCfads/debtService,0.00001,year+' DSCR')
   else assert.equal(row.dscr,null,year+' DSCR must be unavailable without debt service')
   near(row.depreciation,depreciationByYear.get(year)??0,0.05,year+' source depreciation')
 }
 const parse = value => Number.parseFloat(String(value).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g,'').replace(/٫/g,'.').replace(/[^0-9.+-]/g,''))
 const read = async id => parse(await page.getByTestId(id).innerText())
 const values = { projectNpv: await read('hrcr200-kpi-npv'), projectIrrPercent: await read('hrcr200-kpi-irr'), equityNpv: await read('hrcr200-kpi-equity-npv'), equityIrrPercent: await read('hrcr200-kpi-equity-irr') }
 for (const [key,value] of Object.entries(values)) assert.ok(Number.isFinite(value), key+' must come from a valid periodic result')
 assert.ok(Math.abs(values.projectNpv-31399764.27)<1, 'project NPV must reconcile to COMFAR at 25% after removing phantom inventory sale: '+values.projectNpv)
 assert.ok(Math.abs(values.projectIrrPercent-48.31)<0.05, 'project IRR must match COMFAR: '+values.projectIrrPercent)
 assert.ok(Math.abs(values.equityNpv-23579675.01)<1, 'equity NPV must reconcile to COMFAR at 30% after removing phantom inventory sale: '+values.equityNpv)
 assert.ok(Math.abs(values.equityIrrPercent-57.99)<0.05, 'equity IRR must match COMFAR: '+values.equityIrrPercent)
 console.log('HRCR200 periodic finance browser result:', JSON.stringify({ ...values, comfarReference: { projectNpv: 31399764.27, projectIrrPercent: 48.31, equityNpv: 23579675.01, equityIrrPercent: 57.99 }, pageErrors }))
 assert.deepEqual(pageErrors, [], 'HRCR200 wizard must not emit browser runtime errors')
} finally { await browser.close() }
