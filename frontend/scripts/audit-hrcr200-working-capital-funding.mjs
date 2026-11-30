import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const root = new URL('../src/features/projects/', import.meta.url)
const projectSource = await readFile(new URL('comfarProjectInputData.ts', root), 'utf8')
const wizardSource = await readFile(new URL('FeasibilityWizard.tsx', root), 'utf8')
const panelSource = await readFile(new URL('AdvancedFinancePanel.tsx', root), 'utf8')

const sourceJs = ts.transpileModule(projectSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const sourceModule = await import('data:text/javascript;base64,' + Buffer.from(sourceJs).toString('base64'))
const project = sourceModule.COMFAR_PROJECT_INPUTS['comfar-hr-coil-200k']
assert.ok(project, 'HRCR200 COMFAR source data must exist')

const sourceRows = project.workingCapital
assert.equal(sourceRows.length, 18, 'HRCR200 source working-capital schedule must contain 18 annual rows')
assert.deepEqual(sourceRows.map(row => Number(row.period)), Array.from({ length: 18 }, (_, index) => 1403 + index),
  'HRCR200 source years must be continuous from 1403 through 1420')
const expectedClosing = sourceRows.map(row => row.inventory + row.cash - (row.payables ?? 0))
assert.ok(expectedClosing.every(Number.isFinite), 'All source net working-capital balances must be finite')
assert.ok(Math.abs(expectedClosing[0]) < 0.01, '1403 source working capital must be zero')
assert.ok(Math.abs(expectedClosing[1]) < 0.01, '1404 source working capital must be zero')
assert.ok(Math.abs(expectedClosing[2] - 3309144.53) < 0.01,
  '1405 COMFAR closing working capital must equal inventory + cash - payables')

const schedules = sourceModule.buildComfarProjectEngineSchedules('comfar-hr-coil-200k', 1403, 18)
assert.ok(schedules, 'HRCR200 engine schedules must be buildable')
assert.ok(Array.isArray(schedules.equityContributionsByPeriod),
  'ordinary COMFAR shareholder contributions must remain mapped')
assert.ok(Array.isArray(schedules.workingCapitalByPeriod),
  'COMFAR net working capital must be mapped into an 18-period engine schedule')
assert.equal(schedules.workingCapitalByPeriod.length, 18)
const engineChanges = schedules.workingCapitalByPeriod.map((closing, index, balances) =>
  closing - (index === 0 ? 0 : balances[index - 1]))
const expectedChanges = expectedClosing.map((closing, index) =>
  closing - (index === 0 ? 0 : expectedClosing[index - 1]))
for (let index = 0; index < 18; index++) {
  assert.ok(Math.abs(schedules.workingCapitalByPeriod[index] - expectedClosing[index]) < 0.01,
    'Engine closing working capital must reconcile to COMFAR source in year ' + (1403 + index))
  assert.ok(Math.abs(engineChanges[index] - expectedChanges[index]) < 0.01,
    'Engine change in working capital must reconcile to COMFAR source in year ' + (1403 + index))
}

// Verify the source-to-engine handoff: wizard -> panel prop -> periodic engine input.
assert.match(wizardSource,
  /comfarWorkingCapitalByPeriod=\{projectComfarEngineSchedules\?\.workingCapitalByPeriod\}/,
  'FeasibilityWizard must pass the report-derived schedule into AdvancedFinancePanel')
assert.match(panelSource, /comfarWorkingCapitalByPeriod\?:\s*number\[\]/,
  'AdvancedFinancePanel must declare the COMFAR schedule prop')
assert.match(panelSource,
  /:props\.comfarWorkingCapitalByPeriod\?\.length===periods\.length\s*\?\[\.\.\.props\.comfarWorkingCapitalByPeriod\]/,
  'The report schedule must be used when no explicit detailed working-capital draft overrides it')
assert.ok(panelSource.indexOf(':props.comfarWorkingCapitalByPeriod?.length===periods.length') < panelSource.indexOf(':scalarWorkingCapitalSchedule'),
  'The COMFAR source schedule must take precedence over the imported scalar working-capital default')
assert.match(panelSource,
  /workingCapitalByPeriod:\s*periodicWorkingCapitalByPeriod/,
  'The selected working-capital balances must reach PeriodicProjectFinanceInput')

console.log('HRCR200 audit passed: all 18 COMFAR working-capital balances reconcile and the schedule is wired through the wizard and finance panel into the periodic engine input.')
