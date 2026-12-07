import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { marketModule } = await import(new URL('defs/market.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateMarket } = await import(new URL('engines/market.ts', base))
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m} ${a} vs ${b}`)
const sample = logic.sampleInputs(marketModule)
const state = logic.run(marketModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const { result } = state.output
assert.ok(result.kpis.find(k => k.key === result.headline) && result.score >= 0 && result.score <= 100)
const out = calculateMarket(logic.cleanInputs(marketModule, sample))
const rebar = out.calcs[0]
near(rebar.contribution, (44e6 - 38e6) * 11500, 'contribution'); near(rebar.marginPct, 6 / 44 * 100, 'margin')
near(rebar.share, 11500 / 95000 * 100, 'share'); near(rebar.competitorAvg, (43.5e6 + 44.8e6) / 2, 'comp avg')
near(rebar.priceIndex, 44e6 / ((43.5e6 + 44.8e6) / 2) * 100, 'price index')
// scenario +3%: volume x (1 - 1.4*0.03)
near(rebar.scenarioVolume, 11500 * (1 - 1.4 * 0.03), 'scenario volume'); near(rebar.scenarioPrice, 44e6 * 1.03)
near(rebar.scenarioDelta, (44e6 * 1.03 - 38e6) * 11500 * (1 - 0.042) - 6e6 * 11500, 'scenario delta')
// mix: unit margins 6,6,5,1 (M): demand caps min(cap, market*25%) = 14000, 10000, 8000, 3000 ; capacity 28000
const mix = out.mix
near(mix.reduce((s, m) => s + m.allocated, 0), 28000, 'capacity fully used')
assert.ok(mix.every((m, i) => i === 0 || mix[i - 1].unitMargin >= m.unitMargin), 'sorted by unit margin')
assert.ok(mix.every(m => m.allocated <= m.demandCap + 1e-9))
assert.equal(mix[mix.length - 1].allocated, 0, 'lowest margin product gets nothing when capacity is short')
// optimal mix never worse than a feasible current plan
assert.ok(mix.reduce((s, m) => s + m.contribution, 0) >= out.calcs.reduce((s, c) => s + c.contribution, 0) - 1e-3)
assert.equal(result.visuals.find(v => v.kind === 'scatter').points.length, 4)
// incomplete / invalid reference / volume over capacity / Persian digits
assert.equal(logic.run(marketModule, logic.emptyInputs(marketModule)).state, 'incomplete')
const bad = structuredClone(sample); bad.tables.competitors[0].product = 'ناموجود'
assert.equal(logic.run(marketModule, bad).state, 'error')
const over = structuredClone(sample); over.tables.products[0].volume = '99999'
assert.equal(logic.run(marketModule, over).state, 'error')
const fa = structuredClone(sample); fa.values.totalCapacity = '۲۸٬۰۰۰'; fa.tables.products[0].price = '۴۴٬۰۰۰٬۰۰۰'
const faState = logic.run(marketModule, fa); assert.equal(faState.state, 'ok')
near(faState.output.result.kpis.find(k => k.key === 'cm').value, state.output.result.kpis.find(k => k.key === 'cm').value, 'persian digits give same cm')
console.log('MOD-09 market studio validation passed.')
