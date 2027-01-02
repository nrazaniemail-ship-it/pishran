import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
const read=p=>readFile(new URL(p,import.meta.url),'utf8')
const compile=t=>ts.transpileModule(t,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const b64=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64')
const fees=await import(b64(compile(await read('../src/features/steel/loanFees.ts'))))
const engineUrl=b64(compile(await read('../src/features/steel/periodicFinancialEngine.ts')))
const engine=await import(engineUrl)
const periods=[2025,2026,2027,2028].map((y,i)=>({index:i+1,startDate:y+'-01-01',endDate:y+'-12-31',days:y%4===0?366:365,partial:false}))
const draws=[{date:'2025-07-01',amount:1000},{date:'2026-04-01',amount:500}]
const base={annualRatePercent:10,drawdowns:[1000,500,0,0],repaymentMethod:'equal-principal',repaymentStartPeriod:3,gracePeriods:0,termPeriods:2,
  interestConvention:'actual-365',capitalizeInterest:false,rateConversion:'effective-annual-by-actual-days',periodsPerYear:1,openingBalance:0,datedDrawdowns:draws}
const sched=engine.calculatePeriodicLoanSchedule(base,periods,365)
assert.equal(sched.valid,true,sched.issues?.join('; '))
const ev=(spec)=>fees.buildLoanFeeEvents(spec,periods,sched.rows,draws,365,0)
// agency: 1% of each disbursement at its own date
const agency=ev([{type:'agency',ratePercent:1}])
assert.deepEqual(agency.map(e=>[e.date,e.amount]),[['2025-07-01',10],['2026-04-01',5]])
// other: 0.1% of total loan at first disbursement
assert.deepEqual(ev([{type:'other',ratePercent:.1}]).map(e=>[e.date,e.amount]),[['2025-07-01',1.5]])
// guarantee: rate x (opening + drawdown + capitalised interest) x days/365, at period end, before current repayment
const g=ev([{type:'guarantee',ratePercent:.5}])
const expectG=sched.rows.map((r,i)=>(r.openingBalance+r.drawdown+r.capitalizedInterest)*.005*periods[i].days/365).filter(v=>v>0)
assert.equal(g.length,expectG.length)
g.forEach((e,i)=>assert.ok(Math.abs(e.amount-expectG[i])<1e-9,'guarantee '+i))
assert.equal(g[0].amount,1000*.005) // first period: drawdown 1000 counts fully
// commitment: undisbursed balance-days. 2025: 1500 undisbursed for 181 days (Jan1..Jun30) then 500 for 184 days
const c=ev([{type:'commitment',ratePercent:1}])
const d25=1500*181+500*184, d26=500*90, expect26=d26/365*.01
assert.ok(Math.abs(c[0].amount-d25/365*.01)<1e-9,'commitment 2025 '+c[0].amount)
assert.ok(Math.abs(c[1].amount-expect26)<1e-9,'commitment 2026 '+c[1].amount)
assert.equal(c.length,2,'no commitment fee once fully disbursed')
assert.equal(fees.undisbursedBalanceDays(periods[2],draws,1500),0)
// zero / null rates and missing types are ignored
assert.equal(ev([{type:'agency',ratePercent:0},{type:null,ratePercent:5},{type:'other',ratePercent:null}]).length,0)
// all events are expense-treated and within the calendar
for(const e of [...agency,...g,...c]){assert.equal(e.treatment,'expense');assert.ok(e.date>='2025-01-01'&&e.date<='2028-12-31')}
// the engine accepts them and reports them as financing fees, increasing debt service without changing the balance
const withFees=engine.calculatePeriodicLoanSchedule({...base,fees:[...agency,...g,...c,...ev([{type:'other',ratePercent:.1}])]},periods,365)
assert.equal(withFees.valid,true,withFees.issues?.join('; '))
sched.rows.forEach((r,i)=>{
  assert.ok(Math.abs(withFees.rows[i].closingBalance-r.closingBalance)<1e-9,'balance unchanged by expensed fees, period '+i)
  assert.ok(withFees.rows[i].financingFeeExpense>=r.financingFeeExpense-1e-9)
  assert.ok(Math.abs(withFees.rows[i].debtService-r.debtService-(withFees.rows[i].financingFeeExpense-r.financingFeeExpense))<1e-6,'fees enter debt service, period '+i)
})
const totalFees=withFees.rows.reduce((s,r)=>s+r.financingFeeExpense,0)
const expected=[...agency,...g,...c,...ev([{type:'other',ratePercent:.1}])].reduce((s,e)=>s+e.amount,0)
assert.ok(Math.abs(totalFees-expected)<1e-6,'total fees '+totalFees+' vs '+expected)
const integ=await read('../src/features/projects/projectLoanDraftIntegration.ts')
assert.match(integ,/buildLoanFeeEvents/);assert.doesNotMatch(integ,/fee rates need explicit fee amounts/)
console.log('loan fee validation passed',{agency:agency.map(e=>e.amount),guarantee:g.map(e=>+e.amount.toFixed(4)),commitment:c.map(e=>+e.amount.toFixed(4)),totalFees:+totalFees.toFixed(4)})
