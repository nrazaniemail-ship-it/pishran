import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const sourceText = await readFile(new URL('../src/features/projects/comfarProjectInputData.ts', import.meta.url), 'utf8')
const sourceJs = ts.transpileModule(sourceText, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const sourceModule = await import('data:text/javascript;base64,' + Buffer.from(sourceJs).toString('base64'))
const project = sourceModule.COMFAR_PROJECT_INPUTS['comfar-hr-coil-200k']
assert.ok(project, 'HRCR200 COMFAR source data must exist')

const totalWorkingCapital = new Map(project.workingCapital.map(row => [
  Number(row.period),
  row.inventory + row.cash - (row.payables ?? 0),
]))
assert.equal(totalWorkingCapital.get(1404), 0)
assert.ok(Math.abs(totalWorkingCapital.get(1405) - 3309144.53) < 0.01,
  'COMFAR 1405 closing working capital must equal inventory + cash - payables')

const schedules = sourceModule.buildComfarProjectEngineSchedules('comfar-hr-coil-200k', 1403, 18)
assert.ok(schedules, 'HRCR200 engine schedules must be buildable')
assert.ok(Array.isArray(schedules.equityContributionsByPeriod),
  'COMFAR shareholder equity cash-flow schedule must be mapped')
assert.ok(Array.isArray(schedules.equityWorkingCapitalContributionsByPeriod),
  'COMFAR shareholder working-capital funding schedule must be mapped independently')
assert.ok(Math.abs(schedules.equityWorkingCapitalContributionsByPeriod[2] - 3309144.53) < 0.01,
  '1405 shareholder working-capital funding must be 3,309,144.53')
assert.equal(schedules.equityWorkingCapitalContributionsByPeriod[0], 0)
assert.equal(schedules.equityWorkingCapitalContributionsByPeriod[1], 0)

console.log('HRCR200 working-capital funding source-to-engine audit passed.')
