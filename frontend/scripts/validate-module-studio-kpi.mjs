import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { kpiModule } = await import(new URL('defs/kpi.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateKpi } = await import(new URL('engines/kpi.ts', base))
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`)
const sample = logic.sampleInputs(kpiModule)
const state = logic.run(kpiModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const out = calculateKpi(logic.cleanInputs(kpiModule, sample))
// hand checks: higher-better 16.2/18, lower-better 520/548
near(out.rows[0].attainment, 16.2 / 18 * 100); near(out.rows[1].attainment, 520 / 548 * 100)
near(out.rows[5].attainment, 105) // 12.6/12 within cap 120
near(out.rows[11].attainment, 112.5)
near(out.rows[9].attainment, 120) // lower-better 1/0.8 = 125 -> capped at 120
const W = out.rows.reduce((s, c) => s + c.weight, 0)
near(out.totalWeight, W); near(out.rows.reduce((s, c) => s + c.share, 0), 1)
near(out.overall, out.rows.reduce((s, c) => s + c.attainment * c.weight, 0) / W)
const fin = out.perspectives.find(p => p.key === 'financial')
near(fin.attainment, (out.rows[0].attainment * 10 + out.rows[1].attainment * 10 + out.rows[2].attainment * 5) / 25)
const { result } = state.output
assert.ok(result.kpis.find(k => k.key === result.headline) && result.score >= 0 && result.score <= 100)
near(result.kpis.find(k => k.key === 'overall').value, out.overall)
assert.equal(result.visuals.find(x => x.kind === 'radar').axes.length, 4)
// cap changes score; actual = 0 on lower-better hits cap
const c100 = structuredClone(sample); c100.values.attainCap = '100'
assert.ok(calculateKpi(logic.cleanInputs(kpiModule, c100)).overall < out.overall)
const z = structuredClone(sample); z.tables.kpis[1].actual = '0'
near(calculateKpi(logic.cleanInputs(kpiModule, z)).rows[1].attainment, 120)
assert.equal(logic.run(kpiModule, logic.emptyInputs(kpiModule)).state, 'incomplete')
const dup = structuredClone(sample); dup.tables.kpis[1].name = dup.tables.kpis[0].name
assert.equal(logic.run(kpiModule, dup).state, 'error')
const lowCap = structuredClone(sample); lowCap.values.attainCap = '90'
assert.equal(logic.run(kpiModule, lowCap).state, 'incomplete')
const fa = structuredClone(sample); fa.tables.kpis[0].actual = '۱۶٫۲'; fa.values.attainCap = '۱۲۰'
assert.equal(logic.run(kpiModule, fa).state, 'ok')
console.log('MOD-04 KPI studio validation passed.')
