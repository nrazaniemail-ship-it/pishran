import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
const read=p=>readFile(new URL(p,import.meta.url),'utf8')
const compile=t=>ts.transpileModule(t,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const b64=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64')
const mod=await import(b64(compile(await read('../src/features/projects/taxAllowanceIntegration.ts'))))
const engine=await import(b64(compile(await read('../src/features/steel/periodicFinancialEngine.ts'))))
const periods=[1,2,3].map(i=>({index:i,startDate:`202${4+i}-01-01`,endDate:`202${4+i}-12-31`,days:365,partial:false}))
const row=(id,values)=>({id,values})
const ia=mod.buildTaxAllowanceIntegration([row('a1',{type:'investment-allowance',period:'2',amount:30,currency:'IRR'}),row('a2',{type:'depreciation-allowance',period:'2',amount:99,currency:''})],[row('d1',{period:'3',origin:'local',amount:-5,currency:''}),row('d2',{period:'2026-12-31',origin:'foreign',amount:7,currency:'IRR'})],periods,'IRR')
assert.equal(ia.valid,true,ia.issues.join('; '))
assert.deepEqual(ia.taxableDeductions,[0,30,0],'only the investment allowance is applied; the depreciation allowance is not silently used')
assert.deepEqual(ia.depreciationAdjustments,[0,7,-5],'adjustments are summed algebraically by matched period')
// invalid input is reported, never guessed
assert.equal(mod.buildTaxAllowanceIntegration([row('x',{type:'investment-allowance',period:'9',amount:1,currency:''})],[],periods,'IRR').valid,false)
assert.equal(mod.buildTaxAllowanceIntegration([row('x',{type:'investment-allowance',period:'1',amount:-1,currency:''})],[],periods,'IRR').valid,false)
assert.equal(mod.buildTaxAllowanceIntegration([row('x',{type:'investment-allowance',period:'1',amount:1,currency:'USD'})],[],periods,'IRR').valid,false,'foreign currency needs an explicit conversion')
assert.equal(mod.buildTaxAllowanceIntegration([],[row('y',{period:'1',origin:'local',amount:null,currency:''})],periods,'IRR').valid,false)
assert.equal(mod.buildTaxAllowanceIntegration([row('blank',{type:null,period:'',amount:null,currency:''})],[],periods,'IRR').valid,true,'blank rows are ignored')
// depreciation schedule adjustment
const adj=mod.applyDepreciationAdjustments([10,10,10],[0,7,-5]);assert.deepEqual(adj.schedule,[10,17,5]);assert.equal(adj.issues.length,0)
assert.equal(mod.applyDepreciationAdjustments([10,10,10],[0,0,-15]).issues.length,1,'total depreciation may not become negative')
// end-to-end with the real engine: investment allowance lowers tax by allowance x rate; depreciation adjustment changes EBIT and tax
const base={periods,fiscalYearStartMonth:1,dayCountBasis:365,cashFlowTiming:'period-end',
  annualRevenue:[0,200,200],annualVariableCost:[0,50,50],annualFixedCost:[0,20,20],annualDepreciation:[0,10,10],
  annualFixedInvestment:[100,0,0],annualPreOperatingCost:[0,0,0],annualMaintenanceCapex:[0,0,0],annualTaxRates:[25,25,25],
  annualEquityContributions:[100,0,0],annualEquityWorkingCapitalContributions:[0,0,0],workingCapitalByPeriod:[0,0,0],openingWorkingCapital:0,loans:[],discountRatePercent:10}
const run=i=>engine.calculateIntegratedPeriodicFinance(i)
const r0=run(base); assert.equal(r0.valid,true,r0.warnings?.join('; '))
const r1=run({...base,taxableDeductionsByPeriod:ia.taxableDeductions}); assert.equal(r1.valid,true)
assert.ok(Math.abs((r0.rows[1].tax-r1.rows[1].tax)-30*.25)<1e-9,'investment allowance 30 at 25% saves 7.5 tax')
assert.equal(r1.rows[1].ebit,r0.rows[1].ebit,'investment allowance does not change EBIT or asset values')
const dep=mod.applyDepreciationAdjustments([0,10,10],ia.depreciationAdjustments).schedule
const r2=run({...base,periodDepreciationSchedule:dep,annualDepreciation:dep}); assert.equal(r2.valid,true,r2.warnings?.join('; '))
assert.ok(Math.abs(r2.rows[1].depreciation-17)<1e-9&&Math.abs(r2.rows[2].depreciation-5)<1e-9)
assert.ok(Math.abs((r0.rows[1].tax-r2.rows[1].tax)-7*.25)<1e-9,'extra depreciation 7 lowers tax by 1.75')
const src=await read('../src/features/projects/AdvancedFinancePanel.tsx'), forms=await read('../src/features/projects/projectModelFormDrafts.ts')
assert.match(src,/taxableDeductionsByPeriod:taxAllowances/);assert.match(src,/applyDepreciationAdjustments/)
assert.match(forms,/section\.id==='depreciation-adjustments'/)
console.log('tax allowance validation passed')
