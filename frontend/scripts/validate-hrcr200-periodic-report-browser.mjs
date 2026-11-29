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
 const fullInputDiagnostic = await page.getByTestId('hrcr200-periodic-input-diagnostic').textContent().catch(()=>null)
 const outputDiagnostic = await page.getByTestId('hrcr200-periodic-output-diagnostic').textContent()
 console.log('HRCR200 periodic input diagnostics:', inputDiagnostic)
 console.log('HRCR200 full periodic engine input:', fullInputDiagnostic)
 console.log('HRCR200 periodic engine output rows:', outputDiagnostic)
 assert.ok(periodicStatus?.startsWith('periodic|valid|'), 'final periodic result must be valid and aligned; status=' + periodicStatus + '; inputs=' + inputDiagnostic)
 assert.match(periodicStatus, /rows=18\|periods=18\|first=2024-03-20\|last=2042-03-20\|/, 'HRCR200 periods must match the 18 Jalali fiscal years including liquidation')
 const parse = value => Number.parseFloat(String(value).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[٬,]/g,'').replace(/٫/g,'.').replace(/[^0-9.+-]/g,''))
 const read = async id => parse(await page.getByTestId(id).innerText())
 const values = { projectNpv: await read('hrcr200-kpi-npv'), projectIrrPercent: await read('hrcr200-kpi-irr'), equityNpv: await read('hrcr200-kpi-equity-npv'), equityIrrPercent: await read('hrcr200-kpi-equity-irr') }
 for (const [key,value] of Object.entries(values)) assert.ok(Number.isFinite(value), key+' must come from a valid periodic result')
 console.log('HRCR200 periodic finance browser result:', JSON.stringify({ ...values, comfarReference: { projectNpv: 31399764.27, projectIrrPercent: 48.31, equityNpv: 23579675.01, equityIrrPercent: 57.99 }, pageErrors }))
 assert.deepEqual(pageErrors, [], 'HRCR200 wizard must not emit browser runtime errors')
} finally { await browser.close() }
