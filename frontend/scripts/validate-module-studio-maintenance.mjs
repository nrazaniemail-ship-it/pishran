import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { maintenanceModule } = await import(new URL('defs/maintenance.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateMaintenance, reliability } = await import(new URL('engines/maintenance.ts', base))
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`)
const sample = logic.sampleInputs(maintenanceModule)
const state = logic.run(maintenanceModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const { result } = state.output
assert.ok(result.kpis.find(k => k.key === result.headline) && result.score >= 0 && result.score <= 100)
const out = calculateMaintenance(logic.cleanInputs(maintenanceModule, sample))
const a = out.assets[0], t = out.totals
// EAF: MTBF=7800/9, MTTR=150/9, inherent = MTBF/(MTBF+MTTR)
near(a.mtbf, 7800 / 9); near(a.mttr, 150 / 9); near(a.inherent, (7800 / (7800 + 150)) * 100)
near(a.pmCompliance, (58 / 62) * 100); near(a.plannedRatio, (620 / 830) * 100)
near(a.downCost, 230 * 1800000000); near(a.costPctRav, (29000000000 / 900000000000) * 100)
// fleet
const op = out.assets.reduce((s, x) => s + x.opHours, 0), fl = out.assets.reduce((s, x) => s + x.failures, 0), rp = out.assets.reduce((s, x) => s + x.repairHours, 0)
near(t.inherent, (op / fl / (op / fl + rp / fl)) * 100); near(t.inherent, (op / (op + rp)) * 100)
const w = out.assets.reduce((s, x) => s + x.inherent * { A: 3, B: 2, C: 1 }[x.crit], 0) / out.assets.reduce((s, x) => s + { A: 3, B: 2, C: 1 }[x.crit], 0)
near(t.weightedAvailability, w)
near(reliability(168, 7800 / 9), Math.exp(-168 / (7800 / 9))); assert.equal(reliability(10, Number.NaN), 1)
assert.equal(result.visuals[0].kind, 'pareto'); assert.equal(result.visuals.find(v => v.kind === 'line').x.length, 11)
// annualisation: 6-month period doubles cost/RAV
const half = structuredClone(sample); half.values.periodMonths = '6'
near(calculateMaintenance(logic.cleanInputs(maintenanceModule, half)).assets[0].costPctRav, a.costPctRav * 2)
// zero-failure asset -> 100% availability, no crash
const zero = structuredClone(sample); Object.assign(zero.tables.assets[5], { failures: '0', downHours: '0', repairHours: '0' })
const zs = logic.run(maintenanceModule, zero); assert.equal(zs.state, 'ok'); near(calculateMaintenance(logic.cleanInputs(maintenanceModule, zero)).assets[5].inherent, 100)
// incomplete + invalid references
assert.equal(logic.run(maintenanceModule, logic.emptyInputs(maintenanceModule)).state, 'incomplete')
const bad1 = structuredClone(sample); bad1.tables.assets[0].woDone = '99'; assert.equal(logic.run(maintenanceModule, bad1).state, 'error')
const bad2 = structuredClone(sample); bad2.tables.assets[1].name = bad2.tables.assets[0].name; assert.equal(logic.run(maintenanceModule, bad2).state, 'error')
const bad3 = structuredClone(sample); bad3.tables.assets[0].repairHours = '999'; assert.equal(logic.run(maintenanceModule, bad3).state, 'error')
const bad4 = structuredClone(sample); bad4.tables.assets[0].failures = '2.5'; assert.equal(logic.run(maintenanceModule, bad4).state, 'error')
// Persian digits
const fa = structuredClone(sample); fa.values.missionHours = '۱۶۸'; fa.tables.assets[0].rav = '۹۰۰٬۰۰۰٬۰۰۰٬۰۰۰'
assert.equal(logic.run(maintenanceModule, fa).state, 'ok')
console.log('MOD-06 maintenance studio validation passed.')
