import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { energyModule } = await import(new URL('defs/energy.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateEnergy } = await import(new URL('engines/energy.ts', base))
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m} ${a} vs ${b}`)
const sample = logic.sampleInputs(energyModule)
const state = logic.run(energyModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const out = calculateEnergy(logic.cleanInputs(energyModule, sample))
const gj = 270000 * 3.6 + 24000 * 35.7 + 8000 * 29.3 + 600 * 36
near(out.totalGj, gj); near(out.sec, gj / 600000); near(out.baseSec, 2150000 / 570000)
near(out.enpi, out.sec / out.baseSec); near(out.improvement, (1 - out.enpi) * 100)
near(out.carriers.reduce((s, c) => s + c.share, 0), 1)
near(out.totalCost, 270000 * 62 + 24000 * 55 + 8000 * 180 + 600 * 450)
// measure 0: VFD 6000 MWh at 62 USD, capex 450000, 10 yr, 15%
const m = out.measures[0], sv = 6000 * 62, ann = (1 - 1.15 ** -10) / 0.15
near(m.savingCost, sv); near(m.payback, 450000 / sv); near(m.savingGj, 6000 * 3.6); near(m.npv, -450000 + sv * ann)
near(m.secDelta, 6000 * 3.6 / 600000)
near(out.programmeGj, out.measures.reduce((s, x) => s + x.savingGj, 0)); near(out.secAfter, (gj - out.programmeGj) / 600000)
near(out.programmeNpv, out.measures.reduce((s, x) => s + x.npv, 0))
assert.ok(out.measures.some(x => x.npv < 0) && out.measures.some(x => x.npv > 0))
const { result } = state.output
assert.ok(result.kpis.find(k => k.key === result.headline) && result.headline === 'sec' && result.score >= 0 && result.score <= 100)
near(result.kpis.find(k => k.key === 'sec').value, out.sec)
const wf = result.visuals.find(x => x.kind === 'waterfall')
assert.equal(wf.items.length, out.measures.length + 2); near(wf.items.at(-1).value, out.secAfter)
assert.equal(logic.run(energyModule, logic.emptyInputs(energyModule)).state, 'incomplete')
const bad = structuredClone(sample); bad.tables.measures[0].carrier = 'ناموجود'
assert.equal(logic.run(energyModule, bad).state, 'error')
const over = structuredClone(sample); over.tables.measures[0].savingQty = '999999'
assert.equal(logic.run(energyModule, over).state, 'error')
const comb = structuredClone(sample); comb.tables.measures[1].savingQty = '265000'
assert.equal(logic.run(energyModule, comb).state, 'error')
const dup = structuredClone(sample); dup.tables.carriers[1].name = 'برق'
assert.equal(logic.run(energyModule, dup).state, 'error')
const fa = structuredClone(sample); fa.values.production = '۶۰۰٬۰۰۰'; fa.values.targetSec = '۳٫۳'
assert.equal(logic.run(energyModule, fa).state, 'ok')
console.log('MOD-05 energy studio validation passed.')
