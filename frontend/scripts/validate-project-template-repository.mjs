import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const storeStub = `
const __store = new Map()
export { __store }
export const localStore = {
  get: async key => __store.get(key),
  set: async (key, value) => { __store.set(key, value) },
  list: async prefix => Array.from(__store.entries()).filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value })),
  remove: async key => { __store.delete(key) },
}
`
const storeUrl = 'data:text/javascript;base64,' + Buffer.from(storeStub).toString('base64')
const source = await readFile(new URL('../src/core/projects/projectRepository.ts', import.meta.url), 'utf8')
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText.replace("from '../storage/localStore'", `from '${storeUrl}'`)
const repository = await import('data:text/javascript;base64,' + Buffer.from(output).toString('base64'))
const store = await import(storeUrl)
const ids = ['comfar-hr-coil-200k','comfar-hr-plate-250k','comfar-cold-coil-200k','comfar-integrated-steel-dri']
const project = (id, templateId='comfar-import') => ({
  id, name:'Archived imported project', industry:'فولاد و صنایع معدنی', templateId,
  sourceReport:{reportTitle:'legacy'}, capacity:'', location:'', status:'draft',
  createdAt:'2026-01-01T00:00:00.000Z', updatedAt:'2026-01-01T00:00:00.000Z'
})
await store.__store.set('projects:list:v1', [
  ...ids.map(id=>project(id)),
  {...project('user-project','raw'),name:'User project',templateId:'raw',sourceReport:undefined},
  {...project('user-comfar-project'),id:'user-comfar-project',name:'User COMFAR project'}
])
for (const id of ids) {
  await store.__store.set('feasibility:project:'+id+':v1',{sample:true})
  await store.__store.set('feasibility:advanced-finance:'+id,{sample:true})
}
const remaining = await repository.purgeRemovedCaseProjects()
assert.deepEqual(remaining.map(row=>row.id),['user-project','user-comfar-project'])
assert.equal(remaining[0].templateId,'raw')
assert.equal(remaining[0].sourceReport,undefined)
assert.equal(remaining[1].templateId,'comfar-import')
assert.deepEqual(remaining[1].sourceReport,{reportTitle:'legacy'})
for (const id of ids) {
  assert.equal(store.__store.has('feasibility:project:'+id+':v1'),false)
  assert.equal(store.__store.has('feasibility:advanced-finance:'+id),false)
}
const created = await repository.createProject({name:'New blank project',industry:'other',capacity:'',location:''})
assert.equal(created.templateId,'raw')
assert.equal(created.sourceReport,undefined)
assert.equal((await repository.listProjects()).some(row=>ids.includes(row.id)),false)

const inputSource = await readFile(new URL('../src/features/projects/comfarProjectInputData.ts', import.meta.url), 'utf8')
assert.doesNotMatch(inputSource, /comfar-hr-coil-200k|comfar-hr-plate-250k|comfar-cold-coil-200k|comfar-integrated-steel-dri/)
assert.match(inputSource, /export type ComfarSourceInputData/)
assert.match(inputSource, /export const COMFAR_PROJECT_INPUTS: Record<string, ComfarSourceInputData> = \{\}/)
const appSource = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
assert.doesNotMatch(appSource, /seedComfarReferenceProjects/)
assert.match(appSource, /purgeRemovedCaseProjects\(\)/)
assert.match(appSource, /await listProjects\(\)/)
console.log('Blank raw project creation, COMFAR input schema preservation, and legacy sample-project purge passed.')
