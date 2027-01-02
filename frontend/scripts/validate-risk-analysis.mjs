import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
const read=p=>readFile(new URL(p,import.meta.url),'utf8')
const compile=t=>ts.transpileModule(t,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const b64=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64')
const engineUrl=b64(compile(await read('../src/features/steel/periodicFinancialEngine.ts')))
const risk=await import(b64(compile(await read('../src/features/steel/riskAnalysis.ts')).replace("'./periodicFinancialEngine'",JSON.stringify(engineUrl))))
const input={
 periods:[
  {index:1,startDate:'2025-01-01',endDate:'2025-12-31',days:365,partial:false},
  {index:2,startDate:'2026-01-01',endDate:'2026-12-31',days:365,partial:false},
  {index:3,startDate:'2027-01-01',endDate:'2027-12-31',days:365,partial:false},
 ],
 fiscalYearStartMonth:1,dayCountBasis:365,cashFlowTiming:'period-end',
 annualRevenue:[0,150,150],annualVariableCost:[0,50,50],annualFixedCost:[0,20,20],
 annualDepreciation:[0,0,0],annualFixedInvestment:[100,0,0],annualPreOperatingCost:[0,0,0],
 annualMaintenanceCapex:[0,0,0],annualTaxRates:[25,25,25],annualEquityContributions:[100,0,0],
 annualEquityWorkingCapitalContributions:[0,0,0],workingCapitalByPeriod:[0,0,0],openingWorkingCapital:0,
 loans:[],discountRatePercent:10,
}
const t=risk.calculateTornado(input,10)
assert.equal(t.rows.length,5)
assert.ok(Number.isFinite(t.baseNpv))
for(let i=1;i<t.rows.length;i++) assert.ok(t.rows[i-1].spread>=t.rows[i].spread,'tornado sorted by spread')
const price=t.rows.find(r=>r.driver==='price')
assert.ok(price.highNpv>t.baseNpv&&price.lowNpv<t.baseNpv,'higher price must raise NPV')
const capex=t.rows.find(r=>r.driver==='capex')
assert.ok(capex.highNpv<t.baseNpv,'higher capex must lower NPV')
// determinism & statistics
const a=risk.runMonteCarlo(input,undefined,200,7), b=risk.runMonteCarlo(input,undefined,200,7)
assert.deepEqual(a,b,'same seed must reproduce')
assert.notDeepEqual(a.mean,risk.runMonteCarlo(input,undefined,200,8).mean)
assert.ok(a.p10<=a.p50&&a.p50<=a.p90&&a.min<=a.p10&&a.p90<=a.max)
assert.equal(a.histogram.reduce((s,h)=>s+h.count,0),a.valid)
assert.ok(a.probabilityNpvPositive>=0&&a.probabilityNpvPositive<=1)
assert.ok(Math.abs(a.mean-t.baseNpv)<Math.abs(t.baseNpv)*.5,'MC mean near base NPV for symmetric ranges')
// zero ranges collapse to base
const z=risk.runMonteCarlo(input,{price:0,volume:0,variableCost:0,fixedCost:0,capex:0},50,1)
assert.ok(Math.abs(z.mean-t.baseNpv)<1e-6&&z.stdDev<1e-6)
// triangular bounds + percentile
const rng=risk.createRng(3)
for(let i=0;i<500;i++){const v=risk.triangular(rng,-5,0,5);assert.ok(v>=-5&&v<=5)}
assert.equal(risk.percentile([1,2,3,4,5],.5),3)
assert.equal(risk.percentile([10,20],.5),15)
const panel=await read('../src/features/projects/RiskAnalysisPanel.tsx'), adv=await read('../src/features/projects/AdvancedFinancePanel.tsx')
assert.match(adv,/<RiskAnalysisPanel input=\{periodicFinanceInput\}/)
assert.match(panel,/calculateTornado/);assert.match(panel,/runMonteCarlo/)
console.log('risk analysis validation passed',{baseNpv:t.baseNpv,mcMean:a.mean,p10:a.p10,p90:a.p90})
// project file + charts static checks
const repo=await read('../src/core/projects/projectRepository.ts'), view=await read('../src/features/projects/ProjectsView.tsx'), rep=await read('../src/features/projects/ComfarOutputReport.tsx'), exp=await read('../src/core/export/reportExport.ts')
assert.match(repo,/PROJECT_FILE_SCHEMA = 'pishran-project\/v1'/);assert.match(repo,/export async function duplicateProject/);assert.match(repo,/export async function importProjectFile/)
assert.match(repo,/Imports always create a new project id/)
assert.match(view,/onDuplicate/);assert.match(view,/data-testid="import-project-file"/);assert.match(view,/downloadProjectFile/)
assert.match(rep,/<Section id="charts"/);assert.match(rep,/LineChart/);assert.match(rep,/mirrProject/);assert.match(rep,/shortNpvProject/)
assert.match(exp,/'dr-charts'/)
console.log('project file + charts static checks passed')
