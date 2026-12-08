import assert from 'node:assert/strict'
const base = new URL('../src/features/modules/studio/', import.meta.url)
const { costModule } = await import(new URL('defs/cost.ts', base))
const logic = await import(new URL('logic.ts', base))
const { calculateCost } = await import(new URL('engines/cost.ts', base))
const sample = logic.sampleInputs(costModule)
const state = logic.run(costModule, sample)
assert.equal(state.state, 'ok', JSON.stringify(state.issues ?? state.errors))
const { result } = state.output
const out = calculateCost(logic.cleanInputs(costModule, sample))
const t = out.totals
// plan + variances = actual (no residual)
const bridge = t.planProfit + t.volumeVar + t.priceVar + t.usageVar + t.rateVar + t.overheadVar
assert.ok(Math.abs(bridge - t.actualProfit) < 1e-3 * Math.max(1, Math.abs(t.actualProfit)), `${bridge} vs ${t.actualProfit}`)
// overhead fully absorbed
assert.ok(Math.abs(out.calcs.reduce((s, c) => s + c.overhead, 0) - t.overhead) < 1e-3)
// hand check one product: std cost/t = 1.08*24e6 + 520*18000 + 2.2e6
const rebar = out.calcs[0]
assert.ok(Math.abs(rebar.stdCostPerT - (1.08 * 24e6 + 520 * 18000 + 2.2e6)) < 1e-6)
assert.ok(result.kpis.find(k => k.key === 'profit') && result.score >= 0 && result.score <= 100)
assert.equal(result.visuals[0].kind, 'waterfall')
// validation: incomplete and bad product reference
const empty = logic.run(costModule, logic.emptyInputs(costModule))
assert.equal(empty.state, 'incomplete')
const bad = structuredClone(sample); bad.tables.lines[0].product = 'ناموجود'
assert.equal(logic.run(costModule, bad).state, 'error')
// Persian digits typed by the user
const fa = structuredClone(sample); fa.values.overheadActual = '۶۲٬۰۰۰٬۰۰۰٬۰۰۰'
assert.equal(logic.run(costModule, fa).state, 'ok')
console.log('MOD-02 cost studio validation passed.')
