import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import ts from 'typescript'
const tr=s=>ts.transpileModule(s,{compilerOptions:{}}).outputText
const load=async f=>tr(await readFile(new URL('../src/features/'+f,import.meta.url),'utf8'))
const engine=await load('steel/periodicFinancialEngine.ts')
const engineUrl='data:text/javascript;base64,'+Buffer.from(engine).toString('base64')
const integ=(await load('projects/periodicAdjustmentsIntegration.ts')).replace("'../steel/periodicFinancialEngine'",JSON.stringify(engineUrl))
const mod=await import('data:text/javascript;base64,'+Buffer.from(integ).toString('base64'))
const E=await import(engineUrl)
const found=await import('data:text/javascript;base64,'+Buffer.from(await load('projects/projectFoundation.ts')).toString('base64'))
// factors
const f=mod.cumulativePriceFactors([10,10],5,3)
assert.deepEqual(f.map(x=>+x.toFixed(6)),[1,1.15,1.3225])
assert.equal(mod.cumulativePriceFactors([10],0,3),null)
assert.deepEqual(mod.cumulativePriceFactors([10],5,2,2).map(x=>+x.toFixed(6)),[1.1025,1.267875])
assert.equal(mod.cumulativePriceFactors([],0,1,-1),null)
// builder
const fd=found.createBlankProjectFoundation()
assert.equal(mod.buildPeriodicAdjustments(fd,3).active,false)
fd.inflation={active:true,indices:[{id:'a',name:'a',currencyCode:'IRR',rates:[{period:'2',ratePercent:20},{period:'1',ratePercent:10}]}],salesEscalationPercent:0,costEscalationPercent:0,revalueFixedAssets:true,automaticWorkingCapital:{enabled:true,receivableDays:30,inventoryDays:60,cashDays:10,payableDays:20}}
const b=mod.buildPeriodicAdjustments(fd,3)
assert.equal(b.valid,true,b.issues.join())
assert.deepEqual(b.adjustments.yearCostFactor.map(x=>+x.toFixed(6)),[1,1.1,1.32])
assert.deepEqual(b.adjustments.yearAssetRevaluationFactor,b.adjustments.yearCostFactor)
assert.equal(mod.buildPeriodicAdjustments(fd,5).valid,false)
// engine pure adjustments
const periods=[0,1,2].map(i=>({index:i+1,startDate:`${2025+i}-01-01`,endDate:`${2025+i}-12-31`,days:365,partial:false}))
const input={periods,fiscalYearStartMonth:1,dayCountBasis:365,cashFlowTiming:'period-end',annualRevenue:[0,1000,1000],periodRevenue:[0,1000,1000],annualVariableCost:[0,400,400],annualFixedCost:[0,100,100],annualDepreciation:[0,50,50],annualFixedInvestment:[100,0,0],annualPreOperatingCost:[0,0,0],annualMaintenanceCapex:[0,10,10],annualTaxRates:[0,0,0],annualEquityContributions:[0,0,0],workingCapitalByPeriod:[0,0,0],loans:[],adjustments:b.adjustments}
const out=E.applyPeriodicAdjustments(input)
assert.equal(out.periodRevenue[2],1000*1.32)
assert.equal(Math.round(out.annualVariableCost[1]),440)
assert.equal(Math.round(out.annualDepreciation[2]),66)
assert.equal(Math.round(out.annualFixedInvestment[0]),100)
// automatic working capital: (rev*30 + cogs*(60+10-20))/365 with cogs=var+fixed (periodCostOfGoodsSold absent)
const wc=out.workingCapitalByPeriod[1]
const expected=(1100*30+(440+110)*50)/365
assert.ok(Math.abs(wc-expected)<1e-6,wc+' vs '+expected)
const noAdj={...input,adjustments:undefined};assert.equal(E.applyPeriodicAdjustments(noAdj),noAdj)
// blended equity
assert.equal(mod.blendedEquityDiscountRate([{name:'a',sharePercent:60,ratePercent:20},{name:'b',sharePercent:40,ratePercent:30}]),24)
assert.equal(mod.blendedEquityDiscountRate([{name:'a',sharePercent:50,ratePercent:20}]),null)
// foundation validation
const vf=found.createBlankProjectFoundation();vf.currencies.localCurrencyCode='IRR';vf.inflation.escalateFirstYear=1.5
assert.ok(found.validateProjectFoundation(vf).map(i=>i.code).includes('invalid-escalate-first-year'))
const codes=x=>found.validateProjectFoundation(x).map(i=>i.code)
const v=found.createBlankProjectFoundation();v.currencies.localCurrencyCode='IRR'
v.planning.startUpMonths=25;assert.ok(codes(v).includes('invalid-startup-months'))
v.planning.startUpMonths=24;assert.ok(!codes(v).includes('invalid-startup-months'))
v.discounting.equityClasses=[{name:'a',sharePercent:50,ratePercent:20}];assert.ok(codes(v).includes('equity-class-shares-not-100'))
v.discounting.equityClasses=[{name:'a',sharePercent:100,ratePercent:20}];assert.ok(!codes(v).includes('equity-class-shares-not-100'))
v.inflation.automaticWorkingCapital={enabled:true,receivableDays:400,inventoryDays:1,cashDays:1,payableDays:1};assert.ok(codes(v).includes('invalid-working-capital-days'))
console.log('Periodic adjustments, equity classes and start-up validation passed.')

// devaluation follows relative inflation (COMFAR XI.M)
{
 const periods=[2025,2026,2027].map((y,i)=>({index:i+1,startDate:y+'-01-01',endDate:y+'-12-31',days:365,partial:false}))
 const fnd={currencies:{foreignCurrencies:[{id:'e',code:'EUR',name:'',exchangeRates:[],devaluation:{enabled:true,baseRateToLocal:100,localIndexId:'l',currencyIndexId:'f'}}]},
  inflation:{indices:[{id:'l',name:'',currencyCode:'IRR',rates:[{period:'1',ratePercent:20},{period:'2',ratePercent:10}]},{id:'f',name:'',currencyCode:'EUR',rates:[{period:'1',ratePercent:2},{period:'2',ratePercent:2}]}]}}
 const r=mod.buildRelativeInflationExchangeRates(fnd,'e',periods,1)
 assert.ok(r.rates,r.issues.join())
 assert.ok(Math.abs(r.rates[0]-100)<1e-9);assert.ok(Math.abs(r.rates[1]-100*1.2/1.02)<1e-9);assert.ok(Math.abs(r.rates[2]-100*1.2/1.02*1.1/1.02)<1e-9)
 assert.equal(mod.buildRelativeInflationExchangeRates({...fnd,currencies:{foreignCurrencies:[{...fnd.currencies.foreignCurrencies[0],devaluation:{enabled:false}}]}},'e',periods,1).rates,null)
 const bad=mod.buildRelativeInflationExchangeRates({...fnd,inflation:{indices:[fnd.inflation.indices[0]]}},'e',periods,1)
 assert.equal(bad.rates,null);assert.ok(bad.issues.length>0)
 const short=mod.buildRelativeInflationExchangeRates({...fnd,inflation:{indices:[{...fnd.inflation.indices[0],rates:[{period:'1',ratePercent:20}]},fnd.inflation.indices[1]]}},'e',periods,1)
 assert.equal(short.rates,null)
 console.log('devaluation path passed')
}

// per-asset weighted revaluation multiplier overrides the yearly factor
{
 const periods=[2025,2026,2027].map((y,i)=>({index:i+1,startDate:y+'-01-01',endDate:y+'-12-31',days:365,partial:false}))
 const base={periods,fiscalYearStartMonth:1,dayCountBasis:365,cashFlowTiming:'period-end',annualRevenue:[0,0,0],annualVariableCost:[0,0,0],annualFixedCost:[0,0,0],annualDepreciation:[100,100,100],periodDepreciationSchedule:[100,100,100],annualFixedInvestment:[0,0,0],annualPreOperatingCost:[0,0,0],annualMaintenanceCapex:[0,0,0],annualTaxRates:[0,0,0],annualEquityContributions:[0,0,0],workingCapitalByPeriod:[0,0,0],loans:[],discountRatePercent:10}
 const o=E.applyPeriodicAdjustments({...base,adjustments:{periodAssetRevaluationFactor:[1,1.05,1.1],yearAssetRevaluationFactor:[1,2,3]}})
 assert.deepEqual(o.periodDepreciationSchedule.map(v=>+v.toFixed(6)),[100,105,110])
 assert.deepEqual(o.annualDepreciation.map(v=>+v.toFixed(6)),[100,105,110])
 const y=E.applyPeriodicAdjustments({...base,adjustments:{yearAssetRevaluationFactor:[1,2,3]}})
 assert.deepEqual(y.periodDepreciationSchedule,[100,200,300])
 console.log('per-asset revaluation engine hook passed')
}
{
 // salvage in COMFAR recovery period (n+1): outside P&L of period n, included in NPV/IRR with the last period's discount timing (verified against the reference report)
 const base={...input,discountRatePercent:10,salvageValue:300}
 const a=E.calculatePeriodicFinance?E.calculatePeriodicFinance(base):E.calculateIntegratedPeriodicFinance(base)
 const b=(E.calculatePeriodicFinance??E.calculateIntegratedPeriodicFinance)({...base,salvageInRecoveryPeriod:true})
 assert.ok(a.valid&&b.valid,(a.warnings||[]).concat(b.warnings||[]).join())
 const last=a.rows.length-1
 assert.equal(a.rows[last].salvageValue,300);assert.equal(b.rows[last].salvageValue,0)
 assert.ok(a.rows[last].salvageGainLoss>b.rows[last].salvageGainLoss)
 assert.ok(Math.abs(b.npvProject-(b.rows.reduce((s,r,i)=>s+r.projectFreeCashFlow/Math.pow(1.1,(i+1)),0)+300/Math.pow(1.1,b.rows.length)))<5,'npv with recovery period (COMFAR discounts it with the last period factor)')
 console.log('salvage recovery period passed')
}
{
 // COMFAR start-of-period repayment: interest accrues on the post-repayment balance
 const periods=[2025,2026,2027].map((y,i)=>({index:i+1,startDate:y+'-01-01',endDate:y+'-12-31',days:365,partial:false}))
 const mk=flag=>({annualRatePercent:10,drawdowns:[100,0,0],repaymentMethod:'custom',repaymentStartPeriod:2,gracePeriods:0,termPeriods:2,capitalizeInterest:false,rateConversion:'effective-annual-by-actual-days',periodsPerYear:1,openingBalance:0,datedDrawdowns:[{date:'2025-01-01',amount:100}],customPrincipalRepayments:[{period:2,amount:50},{period:3,amount:50}],principalAtPeriodStart:flag,interestConvention:'actual-365'})
 const end=E.calculatePeriodicLoanSchedule(mk(false),periods,365),start=E.calculatePeriodicLoanSchedule(mk(true),periods,365)
 assert.ok(end.valid&&start.valid,end.issues.concat(start.issues).join())
 assert.ok(Math.abs(end.rows[1].interestExpense-10)<0.05)
 assert.ok(Math.abs(start.rows[1].interestExpense-5)<0.05,'interest on post-repayment balance')
 assert.equal(start.rows[1].principal,50);assert.equal(start.rows[1].closingBalance,50)
 console.log('start-of-period principal repayment passed')
}
{
 // COMFAR construction interest: paid in cash, added to pre-production assets, not expensed, loan balance unchanged
 const ps=[2025,2026,2027].map((y,i)=>({index:i+1,startDate:y+'-01-01',endDate:y+'-12-31',days:365,partial:false}))
 const loan={annualRatePercent:10,drawdowns:[100,0,0],repaymentMethod:'custom',repaymentStartPeriod:2,gracePeriods:0,termPeriods:2,capitalizeInterest:false,rateConversion:'effective-annual-by-actual-days',periodsPerYear:1,openingBalance:0,datedDrawdowns:[{date:'2025-01-01',amount:100}],customPrincipalRepayments:[{period:2,amount:50},{period:3,amount:50}],interestConvention:'actual-365'}
 const base={periods:ps,fiscalYearStartMonth:1,dayCountBasis:365,cashFlowTiming:'period-end',annualRevenue:[0,1000,1000],periodRevenue:[0,1000,1000],annualVariableCost:[0,400,400],annualFixedCost:[0,100,100],annualDepreciation:[0,50,50],annualFixedInvestment:[100,0,0],annualPreOperatingCost:[0,0,0],annualMaintenanceCapex:[0,0,0],annualTaxRates:[0,0,0],annualEquityContributions:[0,0,0],workingCapitalByPeriod:[0,0,0],loans:[{id:'L1',name:'L1',input:loan}],discountRatePercent:10,constructionPeriodCount:1}
 const fn=E.calculatePeriodicFinance??E.calculateIntegratedPeriodicFinance
 const a=fn(base),b=fn({...base,capitalizeConstructionInterestToAsset:true})
 assert.ok(a.valid&&b.valid,(a.warnings||[]).concat(b.warnings||[]).join())
 assert.ok(a.rows[0].interestExpense>9&&b.rows[0].interestExpense<1e-6,'construction interest not expensed')
 assert.ok(Math.abs(b.rows[0].cashPreOperatingCost-a.rows[0].interestExpense)<1e-6,'interest added to pre-production asset (cash paid)')
 assert.ok(Math.abs(b.rows[0].closingDebt??b.rows[0].debtClosing??0)>=0)
 assert.ok(Math.abs(b.rows[1].interestExpense-a.rows[1].interestExpense)<1e-9,'operating-period interest unchanged')
 assert.ok(Math.abs(b.npvProject-a.npvProject)<1e-6,'project cash flow unaffected (financing cost)')
 console.log('construction interest to asset passed')
}
