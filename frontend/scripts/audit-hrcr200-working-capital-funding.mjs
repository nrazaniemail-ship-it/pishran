import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const projectSource = await readFile(new URL('../src/features/projects/comfarProjectInputData.ts', import.meta.url), 'utf8')
const panelSource = await readFile(new URL('../src/features/projects/AdvancedFinancePanel.tsx', import.meta.url), 'utf8')
const sourceJs = ts.transpileModule(projectSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const sourceModule = await import('data:text/javascript;base64,' + Buffer.from(sourceJs).toString('base64'))
const project = sourceModule.COMFAR_PROJECT_INPUTS['comfar-hr-coil-200k']
assert.ok(project, 'HRCR200 COMFAR source data must exist')

const periods = project.workingCapital.map(row => ({
  year: Number(row.period),
  closing: row.inventory + row.cash - (row.payables ?? 0),
}))
assert.equal(periods.length, 18, 'HRCR200 source working-capital schedule must contain 18 annual rows')
assert.equal(periods[0].year, 1403)
assert.equal(periods[1].year, 1404)
assert.equal(periods[2].year, 1405)
assert.ok(Math.abs(periods[1].closing) < 0.01, '1404 opening comparison balance must be zero')
assert.ok(Math.abs(periods[2].closing - 3309144.53) < 0.01,
  '1405 COMFAR closing working capital must equal inventory + cash - payables')

const schedules = sourceModule.buildComfarProjectEngineSchedules('comfar-hr-coil-200k', 1403, 18)
assert.ok(schedules, 'HRCR200 engine schedules must be buildable')
assert.ok(Array.isArray(schedules.equityContributionsByPeriod),
  'ordinary COMFAR shareholder contributions must be mapped')

// Important audit finding: the source schedule exists, but the adapter currently
// does not expose it as periodic working capital. The panel therefore obtains
// working capital from drafts, scalar inputs, or its operating-cycle estimate.
assert.equal(Object.hasOwn(schedules, 'workingCapitalByPeriod'), false,
  'Audit expectation: COMFAR working-capital source is not currently mapped by the schedule adapter')
assert.match(panelSource, /workingCapitalDraftSchedule\s*\?/)
assert.match(panelSource, /scalarWorkingCapitalSchedule\s*\?/)
assert.match(panelSource, /estimatedWorkingCapitalByPeriod/)
assert.match(panelSource, /workingCapitalByPeriod:\s*periodicWorkingCapitalByPeriod/)
assert.match(panelSource, /equityWorkingCapitalContributions\s*=\s*props\.projectId===['"]comfar-hr-coil-200k['"]/)

console.log('HRCR200 audit passed: 18-period COMFAR working-capital source is present; adapter mapping gap and UI fallback path are confirmed.')
