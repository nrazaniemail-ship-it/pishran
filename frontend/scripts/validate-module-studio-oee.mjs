import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { oeeModule } = await import(new URL('defs/oee.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateOee } = await import(new URL('engines/oee.ts', base))
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`)
const sample = logic.sampleInputs(oeeModule)
const state = logic.run(oeeModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const out = calculateOee(logic.cleanInputs(oeeModule, sample))
// hand check line 2 (mill 1): operating 650-30-25=595; full speed 2.4*13000/60=520; OEE=2.4*12600/60/650
const m1 = out.lines[1]
near(m1.operating, 595); near(m1.availability, 595 / 650); near(m1.performance, 520 / 595); near(m1.quality, 12600 / 13000)
near(m1.oee, m1.availability * m1.performance * m1.quality); near(m1.oee, 2.4 * 12600 / 60 / 650)
near(m1.losses.reducedSpeed, 595 - 18 - 520); near(m1.losses.startupRejects, 2.4 * 150 / 60); near(m1.losses.productionRejects, 2.4 * 250 / 60)
// planned = productive + six losses on every line and plant
for (const c of [...out.lines, out.plant]) near(c.planned, c.valuableHours + Object.values(c.losses).reduce((a, b) => a + b, 0), c.name)
near(out.lines[1].teep, m1.valuableHours / 720)
near(out.plant.oee, out.lines.reduce((s, c) => s + c.valuableHours, 0) / out.lines.reduce((s, c) => s + c.planned, 0))
const { result } = state.output
assert.ok(result.kpis.find(k => k.key === result.headline) && result.score >= 0 && result.score <= 100)
assert.equal(result.visuals.find(x => x.kind === 'waterfall').items.length, 8)
// incomplete / invalid references
assert.equal(logic.run(oeeModule, logic.emptyInputs(oeeModule)).state, 'incomplete')
const bad = structuredClone(sample); bad.tables.losses[0].line = 'ناموجود'
assert.equal(logic.run(oeeModule, bad).state, 'error')
const cap = structuredClone(sample); cap.tables.lines[1].total = '16000'; cap.tables.lines[1].good = '15500'
assert.equal(logic.run(oeeModule, cap).state, 'error')
const good = structuredClone(sample); good.tables.lines[1].good = '14000'
assert.equal(logic.run(oeeModule, good).state, 'error')
const down = structuredClone(sample); down.tables.losses[3].value = '700'
assert.equal(logic.run(oeeModule, down).state, 'error')
// Persian digits
const fa = structuredClone(sample); fa.values.calendarHours = '۷۲۰'; fa.tables.lines[0].total = '۲۲٬۵۰۰'
assert.equal(logic.run(oeeModule, fa).state, 'ok')
console.log('MOD-03 OEE studio validation passed.')
