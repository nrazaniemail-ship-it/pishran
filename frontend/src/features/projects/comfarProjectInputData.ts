import type { FixedInvestmentAssetClass } from './projectFoundation'

export type ComfarSourceCapexItem = {
  name: string
  assetClass: FixedInvestmentAssetClass
  periods: { period: string; amount: number }[]
}
export type ComfarSourceWorkingCapitalPeriod = {
  period: string
  inventory: number
  cash: number
  payables?: number
}
export type ComfarSourceInputData = {
  fixedInvestment: ComfarSourceCapexItem[]
  // Interest included in pre-production expenditure; this is not necessarily interest
  // capitalized into loan principal. The loan schedule has its own capitalizedInterest field.
  preproduction: { period: string; net: number; capitalizedInterest: number }[]
  operatingCostYear: number
  operatingCostSchedule?: { period:string; rows:{ name:string; amount:number }[] }[]
  cashFlowOperatingCostSchedule?: { period:string; amount:number; sourceReference:string }[]
  variableCostSharePercentByPeriod?: { period:string; percent:number }[]
  salesUnitPrice?: number
  salesPriceSource?: string
  reportedTotalSalesSchedule?: { period:string; amount:number; sourceReference:string }[]
  productionSalesSchedule?: { period: string; openingInventory: number; production: number; sales: number; closingInventory: number; netUnitPrice: number; salesRevenue: number }[]
  byproductSalesSchedule?: { productName:string; period:string; openingInventory:number; production:number; sales:number; closingInventory:number; netUnitPrice:number; salesRevenue:number }[]
  financingSchedule?: { period: string; loanType?: 'long-term' | 'short-term'; loanDisbursement: number; principalRepayment: number; interestExpense: number; capitalizedInterest: number; closingDebt: number }[]
  depreciationSchedule?: { period: string; totalDepreciation: number }[]
  taxAmountSchedule?: { period:string; amount:number; sourceReference:string }[]
  equityContributionSchedule?: { period:string; amount:number }[]
  equityCashFlowOutflowSchedule?: { period:string; amount:number; sourceReference:string }[]
  otherIncomeSchedule?: { period:string; amount:number; sourceReference:string }[]
  variableCostSharePercent: number
  foreignFixedInvestmentSharePercent: number
  capacityUtilization?: number[]
  operatingCostRows: { name: string; amount: number }[]
  workingCapital: ComfarSourceWorkingCapitalPeriod[]
  missingSourceDetails: string[]
}

/**
 * Source-derived input schedules transcribed from the attached COMFAR III reports.
 * Amounts remain in each report's accounting currency; no FX conversion is inferred.
 * Missing engineering and financing assumptions are deliberately left unfilled.
 */
// Reference-project source schedules are intentionally not bundled with the blank project template.
export const COMFAR_PROJECT_INPUTS: Record<string, ComfarSourceInputData> = {}

export type ComfarProjectEngineSchedules = {
  depreciationByPeriod?: number[]
  equityContributionsByPeriod?: number[]
  taxAmountOverridesByPeriod?: number[]
  cashFlowOpexByPeriod?: number[]
  cashFlowCostOfSalesByPeriod?: number[]
  cashFlowFixedCostByPeriod?: number[]
}

/** Align report-extracted COMFAR schedules to the exact project-period sequence used by the engine. */
export function buildComfarProjectEngineSchedules(
  projectId: string,
  startYear: number,
  periodCount: number,
): ComfarProjectEngineSchedules | null {
  const source = COMFAR_PROJECT_INPUTS[projectId]
  if (!source || !Number.isInteger(startYear) || !Number.isInteger(periodCount) || periodCount < 1) return null
  const years = Array.from({ length: periodCount }, (_, index) => startYear + index)
  const byYear = <T extends { period: string }>(rows: T[] | undefined) =>
    new Map((rows ?? []).map(row => [Number(row.period), row]))
  const depreciation = byYear(source.depreciationSchedule)
  const equity = byYear(source.equityCashFlowOutflowSchedule ?? source.equityContributionSchedule)
  const tax = byYear(source.taxAmountSchedule)
  const cashFlowOpex = byYear(source.cashFlowOperatingCostSchedule)
  const marketingCost = source.operatingCostRows.find(row => row.name.includes('بازاریابی'))?.amount ?? 0
  const operatingYears = new Set([
    ...(source.operatingCostSchedule ?? []).map(row => Number(row.period)),
    ...(source.cashFlowOperatingCostSchedule ?? []).map(row => Number(row.period)),
  ])
  return {
    ...(depreciation.size ? { depreciationByPeriod: years.map(year => depreciation.get(year)?.totalDepreciation ?? 0) } : {}),
    ...(equity.size ? { equityContributionsByPeriod: years.map(year => equity.get(year)?.amount ?? 0) } : {}),
    ...(tax.size ? { taxAmountOverridesByPeriod: years.map(year => tax.get(year)?.amount ?? 0) } : {}),
    ...(cashFlowOpex.size ? {
      cashFlowOpexByPeriod: years.map(year => cashFlowOpex.get(year)?.amount ?? 0),
      cashFlowCostOfSalesByPeriod: years.map(year => cashFlowOpex.has(year)
        ? (cashFlowOpex.get(year)?.amount ?? 0) + marketingCost : 0),
    } : {}),
    // Product operating schedules already include factory production costs.
    // Keep separately reported marketing costs, but never fall back to the
    // simplified model's aggregate fixed-cost estimate when COMFAR OPEX exists.
    ...(operatingYears.size ? {
      cashFlowFixedCostByPeriod: years.map(year => operatingYears.has(year) ? marketingCost : 0),
    } : {}),
  }
}

/** Preserve the 18-period HRCR200 calendar while applying COMFAR's terminal salvage to the final operating period for valuation at 12/1404. */
export function buildComfarOtherIncomeByPeriod(_projectId:string,startYear:number,periodCount:number,rows:Array<{period:string;amount:number}>):number[]{
  return Array.from({length:periodCount},(_,index)=>rows.filter(row=>Number(row.period)===startYear+index).reduce((sum,row)=>sum+row.amount,0))
}
