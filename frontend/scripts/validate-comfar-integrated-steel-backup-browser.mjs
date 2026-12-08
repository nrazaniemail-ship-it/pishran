import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { chromium } from 'playwright'

const baseUrl = process.env.PISHRA_INTEGRATED_STEEL_BASE_URL ?? 'http://127.0.0.1:4178/'
const fixture = JSON.parse(await readFile(new URL('./fixtures/comfar-integrated-steel-backup-2026-12-08.json', import.meta.url), 'utf8'))
assert.equal(fixture.records.length, 2, 'The fixture must contain only the two exact integrated-steel records from the 11:21 backup.')
const toDataUrl = source => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText).toString('base64')
const localStoreUrl = toDataUrl(await readFile(new URL('../src/core/storage/localStore.ts', import.meta.url), 'utf8'))
const engineUrl = toDataUrl(await readFile(new URL('../src/features/steel/periodicFinancialEngine.ts', import.meta.url), 'utf8'))
const engine = await import(engineUrl)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  const imported = await page.evaluate(async ({ storeUrl, records }) => {
    const { localStore } = await import(storeUrl)
    return localStore.replaceAll(records)
  }, { storeUrl: localStoreUrl, records: fixture.records })
  assert.equal(imported, 2, 'Both exact backup records must be imported into browser IndexedDB.')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'پروژه‌ها', exact: true }).click()
  const project = page.locator('.project-card').filter({ hasText: 'فولادسازی ۱٫۲ میلیون و احیای مستقیم هات‌لینک ۱٫۷۶ میلیون تن' })
  await project.waitFor({ state: 'visible', timeout: 20000 })
  assert.equal(await project.count(), 1, 'The integrated steel COMFAR project must be uniquely identified.')
  await project.click()
  await page.locator('.fw-steps').waitFor({ state: 'visible' })
  await page.getByRole('button', { name: 'جریان نقدی و شاخص‌های مالی' }).click()
  await page.locator('.fw-save').filter({ hasText: 'ذخیره شد' }).waitFor({ timeout: 30000 })
  await page.waitForFunction(() => {
    const marker = document.querySelector('[data-testid="integrated-steel-periodic-source"]')
    return marker?.textContent?.startsWith('periodic|valid|rows=19|periods=19|')
  }, null, { timeout: 45000 })

  await page.waitForFunction(async ({ storeUrl }) => {
    const { localStore } = await import(storeUrl)
    const saved = await localStore.get('feasibility:project:comfar-integrated-steel-dri:v1')
    return saved?.financialForms?.workingCapital?.length === 2 &&
      saved.financialForms.workingCapital.every(component =>
        component.periodBalances?.length === 19 &&
        component.periodBalances[0]?.period === '1' &&
        component.periodBalances[3]?.period === '4' &&
        component.periodBalances[4]?.period === '5' &&
        component.periodBalances[18]?.period === '19')
  }, { storeUrl: localStoreUrl }, { timeout: 30000 })
  const status = await page.getByTestId('integrated-steel-periodic-source').textContent()
  const inputDiagnostic = JSON.parse((await page.getByTestId('integrated-steel-engine-input-diagnostic').textContent()) ?? '{}')
  const output = JSON.parse((await page.getByTestId('integrated-steel-periodic-output-diagnostic').textContent()) ?? '{}')
  const input = inputDiagnostic.input
  assert.equal(input?.periods?.length, 19, 'The runtime engine must consume all 19 backup calendar periods.')
  assert.equal(input?.dayCountBasis, 360, 'The runtime engine must retain the backup 360-day basis.')
  assert.equal(input?.valuationDate, '2023-02-28', 'The runtime engine must retain the backup valuation date.')
  assert.equal(input?.loans?.length, 3, 'Exactly three saved loan facilities must enter the periodic engine.')
  assert.equal(Object.keys(input?.loanScheduleOverrides ?? {}).length, 3, 'All three manual loan schedules must be connected.')
  assert.equal(output.loanDraftIntegration?.valid, true, 'The real loan-draft integration must validate.')
  assert.equal(output.loanDraftIntegration?.loans?.length, 3, 'The integration must not substitute the stale advanced-finance loan.')
  assert.equal(input.loans.some(loan => loan.id === 'loan-1'), false, 'The legacy advanced-finance loan must not enter the engine.')

  const persisted = await page.evaluate(async ({ storeUrl }) => {
    const { localStore } = await import(storeUrl)
    return {
      project: await localStore.get('feasibility:project:comfar-integrated-steel-dri:v1'),
      advanced: await localStore.get('feasibility:advanced-finance:comfar-integrated-steel-dri'),
      info: await localStore.info(),
    }
  }, { storeUrl: localStoreUrl })
  assert.equal(persisted.info.backend, 'IndexedDB', 'The browser test must use IndexedDB, not only localStorage fallback.')
  assert.equal(persisted.project.financialForms.loans.length, 3, 'Autosave must preserve all three actual loan forms.')
  assert.equal(persisted.project.fixedInvestmentItems.length, 6, 'Autosave must preserve the six fixed-investment records.')
  const savedLoanIds = persisted.project.financialForms.loans.map(loan => loan.id)
  assert.deepEqual(input.loans.map(loan => loan.id).sort(), savedLoanIds.sort(), 'Engine loan IDs must match the saved form records exactly.')
  const wc = persisted.project.financialForms.workingCapital
  assert.equal(wc.length, 2, 'The two source working-capital components must remain distinct.')
  for (const component of wc) {
    assert.equal(component.periodBalances.length, 19, 'Autosaved working-capital component must cover all 19 periods.')
    assert.deepEqual(component.periodBalances.map(row => row.period), Array.from({ length: 19 }, (_, i) => String(i + 1)),
      'Autosave must normalize Jalali year labels 1405–1419 to project periods 5–19 and include construction periods.')
    assert.ok(component.periodBalances.slice(0, 4).every(row => row.amount === 0),
      'Only the four construction-period balances backed by the matching default component may be zero-filled.')
  }
  assert.equal(output.workingCapitalDraftSchedule?.valid, true, 'The working-capital draft schedule must validate in the real Wizard.')
  assert.equal(output.workingCapitalDraftSchedule?.closingWorkingCapital?.length, 19, 'Working capital must bind to all 19 periods.')
  assert.equal(output.result?.valid, true, 'The real Wizard periodic finance result must be valid.')
  assert.equal(output.result?.rows?.length, 19, 'The real Wizard periodic finance result must contain 19 rows.')
  assert.equal(output.statements?.length, 19, 'The real Wizard must generate 19 three-statement periods.')
  assert.ok(output.statements.every(row => row.balanceSheet.reconciled), 'All 19 live Wizard balance sheets must reconcile.')
  assert.ok(output.statements.every(row => Object.values(row.movementChecks).every(value => Math.abs(value) <= 0.02)),
    'All live Wizard statement movement checks must reconcile within 0.02.')

  const zero = engine.applyPeriodicDividendPolicyToStatements(output.statements, { retainedPercent: 100 })
  const payout80 = engine.applyPeriodicDividendPolicyToStatements(output.statements, { retainedPercent: 20 })
  assert.ok(zero && payout80, 'Both dividend policies must be generated from the actual Wizard statements.')
  assert.equal(zero.statements.length, 19)
  assert.equal(payout80.statements.length, 19)
  assert.ok(zero.statements.every(row => row.balanceSheet.reconciled), 'Zero-dividend policy must keep all 19 balance sheets reconciled.')
  assert.ok(payout80.statements.every(row => row.balanceSheet.reconciled), '80%-payout policy must keep all 19 balance sheets reconciled.')
  let cumulativeDividend = 0
  for (let index = 0; index < 19; index++) {
    const base = output.statements[index]
    const zeroRow = zero.dividends[index]
    const paidRow = payout80.dividends[index]
    assert.equal(zeroRow.totalDividend, 0, 'Zero-dividend scenario must pay nothing in period ' + (index + 1))
    const requested = Math.max(0, base.incomeStatement.netIncome) * 0.8
    assert.ok(paidRow.totalDividend <= requested + 0.01, '80% scenario cannot distribute more than 80% of positive net income.')
    assert.ok(paidRow.totalDividend <= Math.max(0, base.cashFlowStatement.closingCash - cumulativeDividend) + 0.01,
      '80% dividend payments must respect cumulative available cash.')
    cumulativeDividend += paidRow.totalDividend
    assert.ok(Math.abs(payout80.statements[index].cashFlowStatement.closingCash -
      (base.cashFlowStatement.closingCash - cumulativeDividend)) <= 0.02)
    assert.ok(Math.abs(payout80.statements[index].balanceSheet.retainedEarnings -
      (base.balanceSheet.retainedEarnings - cumulativeDividend)) <= 0.02)
  }
  assert.deepEqual(pageErrors, [], 'The integrated steel Wizard must not emit browser runtime errors.')
  console.log('INTEGRATED_STEEL_BACKUP_BROWSER_PASS', JSON.stringify({
    status, backend: persisted.info.backend, loanCount: input.loans.length,
    loanDrawdownTotal: Object.values(input.loanScheduleOverrides).flat().reduce((sum, row) => sum + row.drawdown, 0),
    workingCapitalComponents: wc.length, workingCapitalPeriods: output.workingCapitalDraftSchedule.closingWorkingCapital.length,
    periods: output.result.rows.length, balancedStatements: output.statements.filter(row => row.balanceSheet.reconciled).length,
    maxBalanceDifference: Math.max(...output.statements.map(row => Math.abs(row.balanceSheet.balanceDifference))),
    zeroDividendTotal: zero.dividends.reduce((sum, row) => sum + row.totalDividend, 0),
    payout80Requested: payout80.dividends.reduce((sum, row) => sum + row.distributable, 0),
    payout80Paid: payout80.dividends.reduce((sum, row) => sum + row.totalDividend, 0),
    payout80Shortfall: payout80.dividends.reduce((sum, row) => sum + row.cashConstrainedShortfall, 0),
    zeroDividendEndingCash: zero.statements.at(-1).cashFlowStatement.closingCash,
    payout80EndingCash: payout80.statements.at(-1).cashFlowStatement.closingCash,
    pageErrors,
  }))
} finally {
  await browser.close()
}
