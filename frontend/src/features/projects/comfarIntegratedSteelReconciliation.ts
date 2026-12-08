import { buildPeriodicThreeFinancialStatements, type PeriodicProjectFinanceResult } from '../steel/periodicFinancialEngine'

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

// Annual balance-sheet summary transcribed from ترازنامه_تفصیلی_COMFAR_۱۹دوره.xlsx.
// Columns: total assets, current assets, net fixed assets, current debt,
// long-term debt, paid-in capital, closing retained earnings, total equity.
const BALANCE_SHEET = [
  [114094839.16,0,114094839.16,0,101000000,13094839.16,0,13094839.16],
  [271625905.66,0,271625905.66,0,236000000,35625905.66,0,35625905.66],
  [440799166.1,0,440799166.1,0,371000000,69799166.1,0,69799166.1],
  [570982325,0,570982325,0,431000000,139982325,0,139982325],
  [608575340.49,75981736.75,532593603.74,49523442.75,330000000,139982325,89069572.74,229051897.74],
  [591942764.24,94335679.68,497607084.56,37142582.06,195000000,139982325,219817857.18,359800182.18],
  [620388364.23,154714346.96,465674017.27,24761721.38,60000000,139982325,395644317.85,535626642.85],
  [748178695.4,311698972.54,436479722.86,12380860.69,0,139982325,595815509.71,735797834.71],
  [897349032.09,487597079.81,409751952.27,0,0,139982325,757366707.09,897349032.08],
  [1060462411.22,676562454.43,383899956.79,0,0,139982325,920480086.22,1060462411.23],
  [1223746874.17,865470801.12,358276073.05,0,0,139982325,1083764549.17,1223746874.17],
  [1387173798.16,1054331660.79,332842137.37,0,0,139982325,1247191473.16,1387173798.16],
  [1550778648.08,1243133211.81,307645436.27,0,0,139982325,1410796323.08,1550778648.09],
  [1714386423.78,1431933787.58,282452636.2,0,0,139982325,1574404098.78,1714386423.77],
  [1878001060.14,1620732076.46,257268983.68,0,0,139982325,1738018735.14,1878001060.15],
  [2041618295.05,1809529499.16,232088795.89,0,0,139982325,1901635970.05,2041618295.04],
  [2205235529.95,1998326921.86,206908608.09,0,0,139982325,2065253204.95,2205235529.95],
  [2368852764.85,2187124344.56,181728420.3,0,0,139982325,2228870439.85,2368852764.85],
  [2532469999.76,2375921767.26,156548232.5,0,0,139982325,2392487674.75,2532469999.75],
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
  currentAssetsReferenceByPeriod: number[]
  currentLiabilitiesReferenceByPeriod: number[]
  grossCurrentAccountDetailAvailable: false
  grossCurrentAccountLimitation: string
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
  const statements = usable && result ? buildPeriodicThreeFinancialStatements(result, {}, 0.02) : []
  const statementsUsable = statements.length === 19
  for (let index = 0; index < 19; index++) {
    const [cash, workingCapital, principal, interest] = BALANCE_CASH_DEBT[index]
    const actual = usable ? rows[index] : undefined
    const checks: Array<[number, number | undefined]> = [
      [cash, actual?.closingCash],
      [workingCapital, actual?.closingWorkingCapital],
      [principal, actual?.principal],
      [interest, actual ? actual.interestExpense + actual.capitalizedInterest : undefined],
    ]
    const bs = BALANCE_SHEET[index]
    const statement = statementsUsable ? statements[index]?.balanceSheet : undefined
    checks.push(
      [bs[0], statement?.totalAssets],
      [bs[2], statement ? statement.netFixedAssets + statement.deferredPreOperatingAssets : undefined],
      [bs[3] + bs[4], statement?.totalLiabilities],
      [bs[5], statement?.paidInCapital],
      [bs[6], statement?.retainedEarnings],
      [bs[7], statement?.totalEquity],
    )
    if (index >= 4) {
      const [revenue, variableCost, fixedCostInclDep, , tax, netProfit] = OPERATING_P_AND_L[index - 4]
      checks.push(
        [revenue, actual?.revenue],
        [variableCost, actual?.variableCost],
        [fixedCostInclDep, actual ? actual.fixedCost + actual.depreciation : undefined],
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
  return {
    percent, matched, total, missing, periodCount: 19, periodsMatched, complete, status,
    // These are the gross current-account totals reported by COMFAR. The engine
    // models net working capital and cash; it does not expose a source-supported
    // gross subledger, so no cash + NWC proxy is compared with gross current assets.
    currentAssetsReferenceByPeriod: BALANCE_SHEET.map(row => row[1]),
    currentLiabilitiesReferenceByPeriod: BALANCE_SHEET.map(row => row[3]),
    grossCurrentAccountDetailAvailable: false,
    grossCurrentAccountLimitation: 'COMFAR aggregate current assets/current liabilities are retained as source references; gross subaccount detail is not available in the source and is not inferred from cash plus net working capital.',
  }
}
