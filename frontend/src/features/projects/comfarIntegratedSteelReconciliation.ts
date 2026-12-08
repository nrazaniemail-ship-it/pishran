import type { PeriodicProjectFinanceResult } from '../steel/periodicFinancialEngine'

/**
 * Audited annual COMFAR reference for the integrated 1.2 Mt steelmaking /
 * 1.76 Mt hot-link DRI project. Currency is EUR; periods 1-4 are construction
 * and periods 5-19 are operation. Source: audited 19-period reconciliation
 * workbook, sheets تطبیق_۱۹دوره, سود_و_زیان_۵تا۱۹ and برنامه_بازپرداخت_وام.
 *
 * The source does not publish an operating P&L for construction periods.
 * Those cells are intentionally absent; they must never be treated as zero.
 */
const BALANCE_CASH_DEBT = [
  [0,0,0,9760000],
  [0,0,0,22920000],
  [0,0,0,36080000],
  [0,0,0,41740000],
  [26379475.106586,49602261.639164,101000000,40894219.695],
  [38829763.464891,55505916.210261,147380860.6875,28072798.688281],
  [92845203.152915,61869143.804261,147380860.6875,11324243.764531],
  [243466601.143084,68232371.398261,72380860.6875,3435688.840781],
  [419441303.918557,68155775.89444399,12380860.6875,1207133.917031],
  [608406678.539553,68155775.89444399,0,0],
  [797315025.224085,68155775.89444399,0,0],
  [986175884.894572,68155775.89444399,0,0],
  [1174977435.91881,68155775.89444399,0,0],
  [1363778011.68755,68155775.89444399,0,0],
  [1552576300.56543,68155775.89444399,0,0],
  [1741373723.26447,68155775.89444399,0,0],
  [1930171145.9635,68155775.89444399,0,0],
  [2118968568.66254,68155775.89444399,0,0],
  [2307765991.36158,68155775.89444399,0,0],
] as const
// Operating periods 5-19: sales, variable cost, fixed cost incl. depreciation,
// financing cost, tax, and net profit, all EUR.
const OPERATING_P_AND_L = [
  [633760000,427569064.86,71539270.46,40894219.7,4687872.25,89069572.74],
  [722490000,488650359.84,68137068.38,28072798.69,6881488.65,130748284.44],
  [811220000,549731654.82,65083616.5,11324243.76,9254024.25,175826460.67],
  [887300000,610812949.8,62344843.61,3435688.84,10535325.89,200171191.86],
  [887300000,610812949.8,59878319.79,1207133.92,53850399.12,161551197.37],
  [887300000,610812949.8,59002544.68,0,54371126.38,163113379.14],
  [887300000,610812949.8,58774432.94,0,54428154.32,163284462.95],
  [887300000,610812949.8,58584484.88,0,54475641.33,163426923.99],
  [887300000,610812949.8,58347250.3,0,54534949.98,163604849.93],
  [887300000,610812949.8,58343349.27,0,54535925.23,163607775.69],
  [887300000,610812949.8,58334201.71,0,54538212.12,163614636.37],
  [887300000,610812949.8,58330737,0,54539078.3,163617234.9],
  [887300000,610812949.8,58330737,0,54539078.3,163617234.9],
  [887300000,610812949.8,58330737,0,54539078.3,163617234.9],
  [887300000,610812949.8,58330737,0,54539078.3,163617234.9],
] as const

export type ComfarPeriodReconciliation = {
  percent: number
  matched: number
  total: number
  missing: number
  periodCount: number
  periodsMatched: number
  complete: boolean
  status: string
}

const tolerance = (reference: number) => Math.max(0.02, Math.abs(reference) * 1e-8)

export function reconcileIntegratedSteelComfar(
  result: PeriodicProjectFinanceResult | null,
): ComfarPeriodReconciliation {
  let matched = 0
  let total = 0
  let missing = 0
  let periodsMatched = 0
  const rows = result?.rows ?? []
  const usable = result?.valid === true && rows.length === 19
  for (let index = 0; index < 19; index++) {
    const [cash, workingCapital, principal, interest] = BALANCE_CASH_DEBT[index]
    const actual = usable ? rows[index] : undefined
    const checks: Array<[number, number | undefined]> = [
      [cash, actual?.closingCash],
      [workingCapital, actual?.closingWorkingCapital],
      [principal, actual?.principal],
      [interest, actual ? actual.interestExpense + actual.capitalizedInterest : undefined],
    ]
    if (index >= 4) {
      const [revenue, variableCost, fixedCostInclDep, financeCost, tax, netProfit] = OPERATING_P_AND_L[index - 4]
      checks.push(
        [revenue, actual?.revenue],
        [variableCost, actual?.variableCost],
        [fixedCostInclDep, actual ? actual.fixedCost + actual.depreciation : undefined],
        [financeCost, actual?.interestExpense],
        [tax, actual?.tax],
        [netProfit, actual ? actual.ebit - actual.interestExpense - actual.tax : undefined],
      )
    }
    let periodMatched = 0
    for (const [reference, value] of checks) {
      total++
      if (value === undefined || !Number.isFinite(value)) {
        missing++
        continue
      }
      if (Math.abs(value - reference) <= tolerance(reference)) {
        matched++
        periodMatched++
      }
    }
    if (periodMatched === checks.length) periodsMatched++
  }
  const percent = total ? Math.round(matched / total * 100) : 0
  const complete = usable && missing === 0 && matched === total
  const status = complete
    ? 'تطبیق کامل ۱۹ دوره؛ تمام کنترل‌های دارای مرجع در تلورانس هستند'
    : !usable
      ? 'خروجی معتبر ۱۹ دوره‌ای موتور برای تطبیق در دسترس نیست'
      : `تطبیق جزئی: ${matched} از ${total} کنترل؛ ${periodsMatched} دوره از ۱۹ دوره کاملاً منطبق`
  return { percent, matched, total, missing, periodCount: 19, periodsMatched, complete, status }
}
