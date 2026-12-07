import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { capitalModule } = await import(new URL('defs/capital.ts', base))
const logic = await import(new URL('logic.ts', base))
const util = await import(new URL('util.ts', base))
const { calculateCapital } = await import(new URL('engines/capital.ts', base))
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`)
const sample = logic.sampleInputs(capitalModule)
const state = logic.run(capitalModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const out = calculateCapital(logic.cleanInputs(capitalModule, sample))
// hand check project 1: BAC 4200 PV 3000 EV 2700 AC 2950
const p = out.projects[0]
near(p.cpi, 2700 / 2950); near(p.spi, 0.9); near(p.eac, 4200 / (2700 / 2950)); near(p.etc, p.eac - 2950); near(p.vac, 4200 - p.eac)
near(p.tcpi, (4200 - 2700) / (4200 - 2950))
// portfolio CPI uses sums, not averaged ratios
const sEV = out.projects.reduce((s, x) => s + x.ev, 0), sAC = out.projects.reduce((s, x) => s + x.ac, 0)
near(out.totals.cpi, sEV / sAC); near(out.totals.eac, out.projects.reduce((s, x) => s + x.eac, 0))
// NPV hand check project 5 and IRR zeroes NPV
const q = out.projects[4]
let hand = -900; for (const [i, cf] of [180, 260, 290, 310, 310, 310].entries()) hand += cf / 1.22 ** (i + 1)
near(q.npv, hand); near(q.pi, (hand + 900) / 900)
for (const x of out.projects) if (Number.isFinite(x.irr)) assert.ok(Math.abs(util.npv(x.irr, x.flows)) < 1e-4, 'irr ' + x.name)
near(out.fin.npv, out.projects.reduce((s, x) => s + x.npv, 0))
// ranking: descending PI, funded capex within budget
for (let i = 1; i < out.ranking.length; i++) assert.ok(out.ranking[i - 1].pi >= out.ranking[i].pi)
assert.ok(out.funded.capex <= 12000 + 1e-9)
assert.ok(out.ranking.some(x => x.reason === 'budget' || x.reason === 'negative'), 'sample should exercise rationing')
const { result } = state.output
assert.equal(result.headline, 'cpi'); near(result.kpis.find(k => k.key === 'cpi').value, out.totals.cpi)
assert.ok(result.score >= 0 && result.score <= 100 && result.tables.length === 3 && result.visuals.length >= 6)
// invalid / incomplete
assert.equal(logic.run(capitalModule, logic.emptyInputs(capitalModule)).state, 'incomplete')
const e1 = structuredClone(sample); e1.tables.evm[0].ev = '5000'
assert.equal(logic.run(capitalModule, e1).state, 'error')
const e2 = structuredClone(sample); e2.tables.invest[0].project = 'ناموجود'
assert.equal(logic.run(capitalModule, e2).state, 'error')
const e3 = structuredClone(sample); e3.tables.invest[1].project = e3.tables.invest[0].project
assert.equal(logic.run(capitalModule, e3).state, 'error')
const e4 = structuredClone(sample); e4.tables.evm[1].name = e4.tables.evm[0].name
assert.equal(logic.run(capitalModule, e4).state, 'error')
const fa = structuredClone(sample); fa.values.discountRate = '۲۲'; fa.values.budget = '۱۲٬۰۰۰'
assert.equal(logic.run(capitalModule, fa).state, 'ok')
console.log('MOD-11 Capital studio validation passed.')
