import { useMemo, type ReactNode } from 'react'
import { buildPeriodicThreeFinancialStatements, type PeriodicFinancialStatement, type PeriodicProjectFinanceResult } from '../steel/periodicFinancialEngine'
import { KeyValues, Matrix, Section, Table, num, text, type DetailedReportModel } from './DetailedProjectReport'
import './detailedReport.css'

/**
 * COMFAR-ordered output report. The sections follow the order of the COMFAR III "Summary sheet" printout:
 * performance summary → fixed investment → pre-production → working capital → investment costs → total investment →
 * production costs → sales programme → financial cash flow → debts → planning cash flows → discounted flows (project and equity)
 * → income statement → projected balance sheet → financial, efficiency and ratio tables.
 * Everything is derived from the saved model and the periodic engine result; nothing is re-entered.
 */

type Props = {
  language: 'fa' | 'en'
  projectName: string
  model: DetailedReportModel
  result: PeriodicProjectFinanceResult | null
  displayNpv: number | null
  displayIrr: number | null
  /** project discount rate in percent (the rate used by the periodic engine) */
  discountRatePercent: number
  equityRatePercent: number
  sourceReport?: { reportFile: string; reportTitle: string; description?: string } | null
  missingSourceDetails?: string[]
}

const sum = (values: (number | null | undefined)[]) => values.reduce<number>((a, v) => a + (Number.isFinite(v as number) ? (v as number) : 0), 0)
const pctRaw = (value: number | null | undefined, digits = 2) => (value === null || value === undefined || !Number.isFinite(value) ? '—' : num(value, digits) + '%')
const pct = (value: number | null | undefined, digits = 2) => (value === null || value === undefined || !Number.isFinite(value) ? '—' : num(value * 100, digits) + '%')
const ratio = (a: number, b: number) => (b !== 0 && Number.isFinite(a / b) ? a / b : null)
const cumulative = (values: number[]) => { let run = 0; return values.map(v => (run += v)) }

function Bars({ labels, series, names }: { labels: string[]; series: number[][]; names: string[] }) {
  const max = Math.max(1, ...labels.map((_, i) => sum(series.map(s => s[i] ?? 0))))
  return <div className="dr-bars" role="img" aria-label={names.join(' / ')}>
    {labels.map((label, i) => <div key={label} className="dr-bar-col">
      <div className="dr-bar-stack" style={{ height: '100%' }}>
        {series.map((s, k) => <span key={k} className={'dr-bar dr-bar-' + k} style={{ height: ((s[i] ?? 0) / max * 100) + '%' }} title={names[k] + ': ' + num(s[i] ?? 0)}/>)}
      </div>
      <small>{label}</small>
    </div>)}
    <ul className="dr-legend">{names.map((name, k) => <li key={name}><i className={'dr-bar-' + k}/>{name}</li>)}</ul>
  </div>
}

function LineChart({ labels, series, names, threshold, kind = 'line' }: { labels: string[]; series: number[][]; names: string[]; threshold?: number; kind?: 'line' | 'bar' }) {
  const W = 720, H = 220, padL = 56, padR = 12, padT = 12, padB = 26
  const all = series.flat().filter(Number.isFinite).concat(threshold === undefined ? [] : [threshold])
  const lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = hi - lo || 1
  const n = Math.max(1, labels.length)
  const x = (i: number) => padL + (n === 1 ? 0 : i * (W - padL - padR) / (n - 1))
  const y = (v: number) => padT + (hi - v) / span * (H - padT - padB)
  const colors = ['#2563eb', '#f59e0b', '#10b981', '#ef4444']
  const ticks = [0, .25, .5, .75, 1].map(f => lo + span * f)
  const step = Math.max(1, Math.ceil(n / 12))
  const bw = Math.max(3, (W - padL - padR) / n / (kind === 'bar' ? series.length + 1 : 1) - 2)
  return <figure className="dr-chart">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={names.join(' / ')} direction="ltr">
      {ticks.map((tv, k) => <g key={k}><line x1={padL} x2={W - padR} y1={y(tv)} y2={y(tv)} stroke="currentColor" opacity=".12"/><text x={padL - 6} y={y(tv) + 3} fontSize="9" textAnchor="end" fill="currentColor">{Math.abs(tv) >= 1e6 ? num(tv / 1e6, 1) + 'M' : Math.abs(tv) >= 1e3 ? num(tv / 1e3, 0) + 'K' : num(tv, 2)}</text></g>)}
      <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".5"/>
      {threshold !== undefined && <line x1={padL} x2={W - padR} y1={y(threshold)} y2={y(threshold)} stroke="#ef4444" strokeDasharray="4 3"/>}
      {series.map((sr, k) => kind === 'bar'
        ? sr.map((v, i) => <rect key={k + '-' + i} x={x(i) - (series.length * bw) / 2 + k * bw} y={Math.min(y(v), y(0))} width={bw} height={Math.abs(y(v) - y(0))} fill={colors[k % 4]}><title>{names[k] + ' ' + labels[i] + ': ' + num(v, 2)}</title></rect>)
        : <polyline key={k} fill="none" stroke={colors[k % 4]} strokeWidth="2" points={sr.map((v, i) => x(i) + ',' + y(Number.isFinite(v) ? v : 0)).join(' ')}/>)}
      {labels.map((l, i) => i % step === 0 ? <text key={i} x={x(i)} y={H - 8} fontSize="9" textAnchor="middle" fill="currentColor">{l}</text> : null)}
    </svg>
    <figcaption><ul className="dr-legend dr-legend-static">{names.map((name, k) => <li key={name}><i style={{ background: colors[k % 4] }}/>{name}</li>)}</ul></figcaption>
  </figure>
}

export default function ComfarOutputReport({ language, projectName, model, result, displayNpv, displayIrr, discountRatePercent, equityRatePercent, sourceReport, missingSourceDetails }: Props) {
  const en = language === 'en'
  const t = (fa: string, english: string) => (en ? english : fa)
  const currency = model.project.currency
  const forms = model.financialForms
  const rows = result?.valid ? result.rows : []
  const statements = useMemo<PeriodicFinancialStatement[]>(() => (result?.valid ? buildPeriodicThreeFinancialStatements(result, {}, 0.02) : []), [result])
  const labels = rows.map(row => String(row.period))
  const col = (pick: (row: (typeof rows)[number]) => number | null | undefined): number[] => rows.map(row => pick(row) ?? 0)
  const colN = (pick: (row: (typeof rows)[number]) => number | null | undefined): (number | null)[] => rows.map(row => pick(row) ?? null)
  const stm = (section: 'incomeStatement' | 'cashFlowStatement' | 'balanceSheet', key: string): number[] =>
    statements.map(statement => (statement[section] as unknown as Record<string, number>)[key])
  const hasStatements = statements.length === rows.length && rows.length > 0

  // construction phase = periods before the first revenue period (COMFAR "ساخت"), production phase = the rest
  const firstProduction = Math.max(0, rows.findIndex(row => row.revenue > 0))
  const isProduction = (index: number) => rows.length > 0 && index >= firstProduction && rows[firstProduction]?.revenue > 0
  const phaseSum = (values: number[], phase: 'construction' | 'production') => sum(values.filter((_, i) => (phase === 'production') === isProduction(i)))
  const lastIndex = rows.length - 1
  const refIndex = rows.length ? Math.min(lastIndex, firstProduction + Math.floor((lastIndex - firstProduction) / 2)) : 0

  // fixed investment by asset class and period, from the entered acquisitions
  const classLabel: Record<string, [string, string]> = {
    land: ['خرید زمین', 'Land purchase'], site: ['محوطه‌سازی و بهبود زمین', 'Site preparation'], buildings: ['کارهای عمرانی، بنا و ساختمان‌ها', 'Civil works and buildings'],
    machinery: ['ماشین‌آلات و تجهیزات کارخانه', 'Plant machinery and equipment'], infrastructure: ['تجهیزات خدماتی و جانبی کارخانه', 'Auxiliary and service equipment'],
    vehicles: ['وسایل نقلیه', 'Vehicles'], office: ['تجهیزات اداری و آموزشی', 'Office equipment'], intangible: ['دارایی‌های نامشهود', 'Intangible assets'],
    preproduction: ['هزینه‌های پیش از بهره‌برداری', 'Pre-production'], other: ['سایر', 'Other'],
  }
  const acquisitionPeriods = Array.from(new Set(model.fixedInvestmentItems.flatMap(item => item.acquisitions.map(a => a.period)))).sort((a, b) => Number(a) - Number(b))
  const byClass = new Map<string, number[]>()
  const foreignByPeriod = acquisitionPeriods.map(() => 0)
  const domesticByPeriod = acquisitionPeriods.map(() => 0)
  model.fixedInvestmentItems.forEach(item => {
    const values = byClass.get(item.assetClass) ?? acquisitionPeriods.map(() => 0)
    item.acquisitions.forEach(a => {
      const index = acquisitionPeriods.indexOf(a.period)
      const amount = (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0)
      values[index] += amount
      if (item.origin === 'foreign') foreignByPeriod[index] += amount; else domesticByPeriod[index] += amount
    })
    byClass.set(item.assetClass, values)
  })
  const fixedTotals = acquisitionPeriods.map((_, i) => sum(Array.from(byClass.values()).map(v => v[i])))
  const fixedGrand = sum(fixedTotals)

  const productName = (id: string) => {
    if (id.endsWith('-main-product')) return model.products[0]?.name ?? id
    if (id.includes('-byproduct-')) return model.products[1]?.name ?? t('محصول جانبی', 'By-product')
    return id
  }
  const salesPeriods = Array.from(new Set(forms.sales.flatMap(p => p.periods.map(x => x.period)))).sort((a, b) => Number(a) - Number(b))

  // discounted flows: factor chosen so that the discounted project flow reproduces the engine NPV (period-end convention check)
  const projectFlows = col(r => r.projectFreeCashFlow)
  const equityFlows = col(r => r.equityFreeCashFlow)
  const recoveryTotal = result?.recoveryColumn?.total ?? 0
  const wacc = discountRatePercent / 100
  const equityRate = equityRatePercent / 100
  const factorAt = (rate: number, offset: number) => rows.map((_, i) => 1 / Math.pow(1 + rate, i + offset))
  const discountedSum = (flows: number[], rate: number, offset: number) => sum(flows.map((f, i) => f * factorAt(rate, offset)[i])) + recoveryTotal / Math.pow(1 + rate, rows.length - 1 + offset)
  const offset = useMemo(() => {
    if (!result?.valid || result.npvProject == null) return 1
    return [0, 1, 0.5].map(o => ({ o, err: Math.abs(discountedSum(projectFlows, wacc, o) - (result.npvProject as number)) })).sort((a, b) => a.err - b.err)[0].o
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, wacc])
  const engineFactors = result?.valid && result.discountFactors?.length === rows.length ? result.discountFactors : null
  const engineEquityFactors = result?.valid && result.equityDiscountFactors?.length === rows.length ? result.equityDiscountFactors : null
  const factors = engineFactors ?? factorAt(wacc, offset)
  const recoveryDiscounted = recoveryTotal * (factors[factors.length - 1] ?? 0)
  const discProject = projectFlows.map((f, i) => f * factors[i])
  const equityFactors = engineEquityFactors ?? factorAt(equityRate, offset)
  const discEquity = equityFlows.map((f, i) => f * equityFactors[i])

  const investmentTotal = col(r => r.fixedInvestment + r.preOperatingCost + Math.max(0, r.changeInWorkingCapital))
  const prod = (pick: (r: (typeof rows)[number]) => number) => col(pick)

  const toc = [
    ['summary', t('جدول خلاصه عملکرد پروژه', 'Project performance summary')],
    ['fixed', t('هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment costs')],
    ['preprod', t('مخارج پیش از تولید', 'Pre-production expenditure')],
    ['wc', t('سرمایه در گردش خالص مورد نیاز', 'Net working capital requirement')],
    ['invest', t('هزینه‌های سرمایه‌گذاری و کل سرمایه‌گذاری', 'Investment costs and total investment')],
    ['cost', t('بهای تمام‌شده سالانه محصولات', 'Annual product cost')],
    ['sales', t('برنامه فروش و تولید', 'Sales and production schedule')],
    ['fincash', t('جریانات نقدی مالی', 'Financial cash flow')],
    ['debt', t('بدهی‌ها و مانده بدهی', 'Debts and outstanding balance')],
    ['plan', t('جریانات نقدی برای برنامه‌ریزی مالی', 'Cash flow for financial planning')],
    ['disc', t('وجوه نقد تنزیل‌شده و خالص ارزش فعلی', 'Discounted cash flows and NPV')],
    ['equity', t('جریانات تنزیل‌شده حقوق صاحبان سهام', 'Discounted equity cash flows')],
    ['pnl', t('صورتحساب سود و زیان', 'Income statement')],
    ['bs', t('ترازنامه پیش‌بینی‌شده', 'Projected balance sheet')],
    ['ratios', t('نسبت‌های مالی و کارایی', 'Financial and efficiency ratios')],
    ['notes', t('یادداشت‌ها و منابع', 'Notes and sources')],
  ]

  const incomeFallback = (title: ReactNode) => <>
    <p className="dr-note">{title}</p>
  </>

  const summaryYears = rows.length ? [[t('سال اول بهره‌برداری', 'First production year'), firstProduction], [t('سال مرجع', 'Reference year'), refIndex], [t('سال آخر', 'Last year'), lastIndex]] as [string, number][] : []
  const lineAt = (i: number, key: 'revenue' | 'productionCost' | 'depreciation' | 'interestExpense' | 'tax') => rows[i]?.[key] ?? 0
  const netAt = (i: number) => (hasStatements ? stm('incomeStatement', 'netIncome')[i] : (rows[i]?.ebit ?? 0) - (rows[i]?.interestExpense ?? 0) - (rows[i]?.tax ?? 0))
  const grossAt = (i: number) => (rows[i]?.revenue ?? 0) - (rows[i]?.productionCost ?? 0) - (rows[i]?.depreciation ?? 0) - (rows[i]?.interestExpense ?? 0)

  return <div className="dr-root" dir={en ? 'ltr' : 'rtl'}>
    <header className="dr-cover">
      <p className="dr-eyebrow">{t('گزارش خروجی — به ترتیب گزارش کامفار', 'Output report — COMFAR order')}</p>
      <h2>{projectName}</h2>
      <KeyValues rows={[
        [t('واحد پولی', 'Currency'), currency],
        [t('سال شروع', 'Start year'), num(model.project.startYear)],
        [t('فاز ساخت', 'Construction'), num(model.project.constructionYears) + ' ' + t('سال', 'years')],
        [t('فاز بهره‌برداری', 'Operation'), num(model.project.operatingYears) + ' ' + t('سال', 'years')],
        [t('منبع مرجع', 'Reference source'), sourceReport?.reportTitle ?? '—'],
      ]}/>
      <nav className="dr-toc" aria-label={t('فهرست گزارش', 'Report contents')}>
        <ol>{toc.map(([id, label]) => <li key={id}><a href={'#dr-' + id}>{label}</a></li>)}</ol>
      </nav>
    </header>

    {!result?.valid && <p className="dr-note">{t('نتایج دوره‌ای هنوز محاسبه نشده است؛ ابتدا ورودی‌ها را در گام‌ها تکمیل کنید.', 'Periodic results are not available yet; complete the inputs in the steps first.')}</p>}

    <Section id="summary" title={'۱. ' + t('جدول خلاصه عملکرد پروژه', 'Project performance summary')}>
      <KeyValues rows={[
        [t('عنوان پروژه', 'Project title'), projectName],
        [t('محل اجرا', 'Location'), text(model.project.location)],
        [t('سرمایه‌گذار / مجری', 'Investor'), text(model.project.owner)],
        [t('فاز ساخت', 'Construction phase'), num(model.project.constructionYears) + ' ' + t('سال', 'years')],
        [t('فاز بهره‌برداری', 'Operating phase'), num(model.project.operatingYears) + ' ' + t('سال', 'years')],
        [t('واحد پولی حسابداری', 'Accounting currency'), currency],
      ]}/>
      <h4 className="dr-sub">{t('هزینه‌های سرمایه‌گذاری', 'Investment costs')}</h4>
      <Table head={['', t('فاز ساخت', 'Construction'), t('فاز تولید', 'Production'), t('کل', 'Total')]} rows={[
        [t('کل هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment'), ...[phaseSum(col(r => r.fixedInvestment), 'construction'), phaseSum(col(r => r.fixedInvestment), 'production')].map(v => num(v)), num(sum(col(r => r.fixedInvestment)))],
        [t('مخارج پیش از تولید', 'Pre-production expenditure'), ...[phaseSum(col(r => r.preOperatingCost), 'construction'), phaseSum(col(r => r.preOperatingCost), 'production')].map(v => num(v)), num(sum(col(r => r.preOperatingCost)))],
        [t('  از آن: بهره سرمایه‌ای‌شده', '  of which capitalised interest'), ...[phaseSum(col(r => r.capitalizedInterest), 'construction'), phaseSum(col(r => r.capitalizedInterest), 'production')].map(v => num(v)), num(sum(col(r => r.capitalizedInterest)))],
        [t('افزایش در سرمایه در گردش خالص', 'Increase in net working capital'), ...[phaseSum(col(r => r.changeInWorkingCapital), 'construction'), phaseSum(col(r => r.changeInWorkingCapital), 'production')].map(v => num(v)), num(sum(col(r => r.changeInWorkingCapital)))],
      ]} foot={[t('کل هزینه‌های سرمایه‌گذاری', 'Total investment costs'), num(phaseSum(investmentTotal, 'construction')), num(phaseSum(investmentTotal, 'production')), num(sum(investmentTotal))]}/>
      <h4 className="dr-sub">{t('منابع تأمین مالی', 'Sources of finance')}</h4>
      <Table head={['', t('فاز ساخت', 'Construction'), t('فاز تولید', 'Production'), t('کل', 'Total')]} rows={[
        [t('کل حقوق صاحبان سهام', 'Total equity'), num(phaseSum(col(r => r.equityContribution), 'construction')), num(phaseSum(col(r => r.equityContribution), 'production')), num(sum(col(r => r.equityContribution)))],
        [t('کل وام‌ها', 'Total loans'), num(phaseSum(col(r => r.debtDrawdown), 'construction')), num(phaseSum(col(r => r.debtDrawdown), 'production')), num(sum(col(r => r.debtDrawdown)))],
      ]} foot={[t('کل منابع', 'Total sources'), num(phaseSum(col(r => r.equityContribution + r.debtDrawdown), 'construction')), num(phaseSum(col(r => r.equityContribution + r.debtDrawdown), 'production')), num(sum(col(r => r.equityContribution + r.debtDrawdown)))]}/>
      <h4 className="dr-sub">{t('درآمد و هزینه‌های عملیاتی', 'Income and operating costs')}</h4>
      <Table head={[t('ردیف', 'Item'), ...summaryYears.map(([label, i]) => label + ' (' + (rows[i]?.period ?? '') + ')')]} rows={[
        [t('درآمد فروش', 'Sales revenue'), ...summaryYears.map(([, i]) => num(lineAt(i, 'revenue')))],
        [t('هزینه‌های تولید', 'Production costs'), ...summaryYears.map(([, i]) => num(lineAt(i, 'productionCost')))],
        [t('استهلاک', 'Depreciation'), ...summaryYears.map(([, i]) => num(lineAt(i, 'depreciation')))],
        [t('هزینه‌های تأمین مالی', 'Financing costs'), ...summaryYears.map(([, i]) => num(lineAt(i, 'interestExpense')))],
        [t('سود ناخالص', 'Gross profit'), ...summaryYears.map(([, i]) => num(grossAt(i)))],
        [t('مالیات بر درآمد', 'Income tax'), ...summaryYears.map(([, i]) => num(lineAt(i, 'tax')))],
        [t('سود خالص', 'Net profit'), ...summaryYears.map(([, i]) => num(netAt(i)))],
      ]}/>
      <h4 className="dr-sub">{t('نسبت‌ها', 'Ratios')}</h4>
      <KeyValues rows={[
        [t('نرخ تنزیل کل سرمایه', 'Discount rate (project)'), pctRaw(discountRatePercent)],
        [t('خالص ارزش فعلی کل سرمایه', 'Project NPV'), num(displayNpv)],
        [t('نرخ بازده داخلی سرمایه‌گذاری (IRR)', 'Project IRR'), pctRaw(displayIrr)],
        [t('خالص ارزش فعلی حقوق صاحبان سهام', 'Equity NPV'), num(result?.npvEquity ?? null)],
        [t('نرخ بازده داخلی حقوق صاحبان سهام (IRRE)', 'Equity IRR'), pctRaw(result?.irrEquity ?? null)],
        ...(result?.mirrProject != null ? [[t('نرخ بازده داخلی اصلاح‌شده کل سرمایه (MIRR)', 'Project MIRR'), pctRaw(result.mirrProject)] as [string, string]] : []),
        ...(result?.mirrEquity != null ? [[t('نرخ بازده داخلی اصلاح‌شده حقوق صاحبان سهام (MIRR)', 'Equity MIRR'), pctRaw(result.mirrEquity)] as [string, string]] : []),
        ...(result?.shortNpvProject != null ? [[t('NPV کوتاه‌مدت کل سرمایه', 'Project short NPV') + ' (' + num(result.shortNpvYears ?? null, 0) + ' ' + t('سال', 'years') + ')', num(result.shortNpvProject)] as [string, string]] : []),
        [t('دوره بازگشت ساده / تنزیل‌شده (سال)', 'Payback simple / discounted (years)'), num(result?.simplePaybackYears ?? null, 2) + ' / ' + num(result?.dynamicPaybackYears ?? null, 2)],
      ]}/>
    </Section>

    <Section id="fixed" title={'۲. ' + t('هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment costs') + ' (' + currency + ')'}>
      <Matrix periods={acquisitionPeriods} totalLabel={t('کل', 'Total')} rows={[
        ...Array.from(byClass.entries()).map(([key, values]) => ({ label: (classLabel[key] ?? [key, key])[en ? 1 : 0], values })),
        { label: t('کل هزینه‌های ثابت سرمایه‌گذاری', 'Total fixed investment'), values: fixedTotals, strong: true },
        { label: t('سهم خارجی (%)', 'Foreign share (%)'), values: acquisitionPeriods.map((_, i) => (fixedTotals[i] ? foreignByPeriod[i] / fixedTotals[i] * 100 : 0)), digits: 2, noTotal: true },
      ]}/>
      <h4 className="dr-sub">{t('سرمایه‌گذاری ثابت — خارجی و داخلی', 'Fixed investment — foreign and domestic')}</h4>
      <Bars labels={acquisitionPeriods} series={[foreignByPeriod, domesticByPeriod]} names={[t('خارجی', 'Foreign'), t('داخلی', 'Domestic')]}/>
      <Matrix periods={acquisitionPeriods} totalLabel={t('کل', 'Total')} rows={[
        { label: t('خارجی', 'Foreign'), values: foreignByPeriod }, { label: t('داخلی', 'Domestic'), values: domesticByPeriod },
      ]}/>
      <p className="dr-note">{t('جمع کل: ', 'Grand total: ')}{num(fixedGrand)}</p>
    </Section>

    <Section id="preprod" title={'۳. ' + t('مخارج پیش از تولید', 'Pre-production expenditure')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('مخارج پیش از تولید', 'Pre-production expenditure'), values: col(r => r.preOperatingCost) },
        { label: t('بهره سرمایه‌ای‌شده', 'Capitalised interest'), values: col(r => r.capitalizedInterest) },
        { label: t('کارمزد تأمین مالی سرمایه‌ای‌شده', 'Capitalised financing fees'), values: col(r => r.capitalizedFinancingFees) },
        { label: t('مخارج پیش از تولید (نقدی)', 'Cash pre-production'), values: col(r => r.cashPreOperatingCost), strong: true },
      ]}/>
    </Section>

    <Section id="wc" title={'۴. ' + t('سرمایه در گردش خالص مورد نیاز', 'Net working capital requirement')}>
      <Matrix periods={labels} rows={[
        { label: t('موجودی مواد اولیه', 'Raw materials'), values: col(r => r.rawMaterialsInventory), noTotal: true },
        { label: t('موجودی کالای در جریان ساخت', 'Work in progress'), values: col(r => r.workInProgressInventory), noTotal: true },
        { label: t('موجودی کالای ساخته‌شده', 'Finished goods'), values: col(r => r.finishedGoodsInventory), noTotal: true },
        { label: t('وجه نقد در دست', 'Cash in hand'), values: col(r => r.cashInHand), noTotal: true },
        { label: t('سپرده‌های کوتاه‌مدت', 'Short-term deposits'), values: col(r => r.shortTermDeposits), noTotal: true },
        { label: t('سرمایه در گردش خالص (پایان دوره)', 'Net working capital (closing)'), values: col(r => r.closingWorkingCapital), strong: true, noTotal: true },
        { label: t('افزایش در سرمایه در گردش خالص', 'Increase in net working capital'), values: col(r => r.changeInWorkingCapital), strong: true },
      ]}/>
    </Section>

    <Section id="invest" title={'۵. ' + t('هزینه‌های سرمایه‌گذاری و کل سرمایه‌گذاری', 'Investment costs and total investment')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment'), values: col(r => r.fixedInvestment) },
        { label: t('مخارج پیش از تولید', 'Pre-production'), values: col(r => r.preOperatingCost) },
        { label: t('افزایش در سرمایه در گردش خالص', 'Increase in working capital'), values: col(r => Math.max(0, r.changeInWorkingCapital)) },
        { label: t('کل هزینه‌های سرمایه‌گذاری', 'Total investment costs'), values: investmentTotal, strong: true },
        { label: t('کل سرمایه‌گذاری تجمعی', 'Cumulative total investment'), values: cumulative(investmentTotal), noTotal: true },
      ]}/>
    </Section>

    <Section id="cost" title={'۶. ' + t('بهای تمام‌شده سالانه محصولات', 'Annual product cost')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('هزینه‌های متغیر', 'Variable costs'), values: col(r => r.variableCost) },
        { label: t('هزینه‌های ثابت', 'Fixed costs'), values: col(r => r.fixedCost) },
        { label: t('هزینه‌های تولید (کارخانه)', 'Production costs (factory)'), values: col(r => r.productionCost), strong: true },
        { label: t('تغییر موجودی کالا', 'Inventory change'), values: col(r => r.inventoryChange), noTotal: true },
        { label: t('استهلاک', 'Depreciation'), values: col(r => r.depreciation) },
        { label: t('هزینه‌های تأمین مالی', 'Financing costs'), values: col(r => r.interestExpense) },
        { label: t('بهای تمام‌شده محصولات فروخته‌شده', 'Cost of goods sold'), values: col(r => r.costOfGoodsSold + r.depreciation + r.interestExpense), strong: true },
      ]}/>
      <h4 className="dr-sub">{t('اقلام هزینه تولید (استاندارد)', 'Production cost items (standard)')}</h4>
      <Table head={[t('قلم', 'Item'), t('نوع', 'Class'), t('محصول', 'Product'), t('مقدار', 'Quantity'), t('نرخ', 'Unit price'), t('جمع', 'Total'), t('ثابت %', 'Fixed %'), t('متغیر %', 'Variable %')]}
        rows={forms.productionCosts.map(item => [
          text(item.metadata?.description ?? item.id), item.classification === 'direct' ? t('مستقیم', 'Direct') : item.classification === 'indirect' ? t('غیرمستقیم', 'Indirect') : '—', item.productId ? productName(item.productId) : '—',
          num(item.standardQuantity, 4), num(item.standardUnitPrice, 4), num(item.standardTotal ?? ((item.standardQuantity ?? 0) * (item.standardUnitPrice ?? 0))), num(item.fixedPercent, 1), num(item.variablePercent, 1),
        ])}
        foot={forms.productionCosts.length ? [t('جمع', 'Total'), '', '', '', '', num(sum(forms.productionCosts.map(i => i.standardTotal ?? ((i.standardQuantity ?? 0) * (i.standardUnitPrice ?? 0))))), '', ''] : undefined}/>
    </Section>

    <Section id="sales" title={'۷. ' + t('برنامه فروش و تولید', 'Sales and production schedule')}>
      {forms.sales.map(product => <div key={product.productId}>
        <h4 className="dr-sub">{productName(product.productId)}{product.unitOfMeasure ? ' (' + product.unitOfMeasure + ')' : ''}</h4>
        <Matrix periods={salesPeriods} totalLabel={t('کل', 'Total')} rows={[
          { label: t('مقدار فروش', 'Sales quantity'), values: salesPeriods.map(p => product.periods.find(x => x.period === p)?.salesQuantity ?? 0) },
          { label: t('نرخ خالص فروش واحد', 'Net unit price'), values: salesPeriods.map(p => product.periods.find(x => x.period === p)?.netUnitPrice ?? 0), digits: 2, noTotal: true },
          { label: t('درآمد فروش', 'Sales revenue'), values: salesPeriods.map(p => { const x = product.periods.find(y => y.period === p); return (x?.salesQuantity ?? 0) * (x?.netUnitPrice ?? 0) }), strong: true },
        ]}/>
      </div>)}
      <h4 className="dr-sub">{t('کل فروش', 'Total sales')}</h4>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('درآمد فروش', 'Sales revenue'), values: col(r => r.revenue), strong: true },
        { label: t('سایر درآمدها', 'Other income'), values: col(r => r.otherIncome + r.subsidyIncome) },
      ]}/>
    </Section>

    <Section id="fincash" title={'۸. ' + t('جریانات نقدی مالی', 'Financial cash flow')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('ورودی: حقوق صاحبان سهام', 'Inflow: equity'), values: col(r => r.equityContribution) },
        { label: t('ورودی: برداشت از وام', 'Inflow: loan drawdown'), values: col(r => r.debtDrawdown) },
        { label: t('ورودی: درآمد فروش', 'Inflow: sales revenue'), values: col(r => r.revenue) },
        { label: t('ورودی: سایر درآمدها و فروش دارایی', 'Inflow: other income and asset sales'), values: col(r => r.otherIncome + r.subsidyIncome + r.assetSaleProceeds + r.salvageValue) },
        { label: t('خروجی: سرمایه‌گذاری ثابت و پیش از تولید', 'Outflow: fixed and pre-production'), values: col(r => r.fixedInvestment + r.cashPreOperatingCost + r.maintenanceCapex) },
        { label: t('خروجی: هزینه‌های عملیاتی', 'Outflow: operating costs'), values: col(r => r.productionCost) },
        { label: t('خروجی: تغییر سرمایه در گردش', 'Outflow: working-capital change'), values: col(r => r.changeInWorkingCapital) },
        { label: t('خروجی: خدمت بدهی (اصل و بهره)', 'Outflow: debt service'), values: col(r => r.debtService) },
        { label: t('خروجی: مالیات', 'Outflow: tax'), values: col(r => r.tax) },
        { label: t('وجه نقد پایان دوره', 'Closing cash'), values: col(r => r.closingCash), strong: true, noTotal: true },
      ]}/>
    </Section>

    <Section id="debt" title={'۹. ' + t('بدهی‌ها و مانده بدهی', 'Debts and outstanding balance')}>
      {result?.valid && Object.entries(result.loanSchedules).map(([loanId, schedule]) => <div key={loanId}>
        <h4 className="dr-sub">{(forms.loans.find(l => l.id === loanId)?.name) || loanId}</h4>
        <Matrix periods={schedule.map(r => String(r.period))} totalLabel={t('کل', 'Total')} rows={[
          { label: t('مانده ابتدای دوره', 'Opening balance'), values: schedule.map(r => r.openingBalance), noTotal: true },
          { label: t('برداشت', 'Drawdown'), values: schedule.map(r => r.drawdown) },
          { label: t('بهره', 'Interest'), values: schedule.map(r => r.interestExpense) },
          { label: t('اصل بازپرداخت', 'Principal'), values: schedule.map(r => r.principal) },
          { label: t('مانده پایان دوره', 'Closing balance'), values: schedule.map(r => r.closingBalance), strong: true, noTotal: true },
        ]}/>
      </div>)}
      <h4 className="dr-sub">{t('کل مانده بدهی', 'Total outstanding debt')}</h4>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('برداشت وام', 'Drawdown'), values: col(r => r.debtDrawdown) },
        { label: t('اصل بازپرداخت', 'Principal repaid'), values: col(r => r.principal) },
        { label: t('بهره و کارمزد', 'Interest and fees'), values: col(r => r.interestExpense) },
        { label: t('خدمت بدهی', 'Debt service'), values: col(r => r.debtService), strong: true },
        { label: t('مانده بدهی (تجمعی)', 'Outstanding debt (cumulative)'), values: cumulative(col(r => r.debtDrawdown + r.capitalizedInterest - r.principal)), strong: true, noTotal: true },
      ]}/>
    </Section>

    <Section id="plan" title={'۱۰. ' + t('جریانات نقدی برای برنامه‌ریزی مالی', 'Cash flow for financial planning')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('جریان نقدی قابل‌دسترس برای خدمت بدهی (CFADS)', 'CFADS'), values: col(r => r.cfads), noTotal: true },
        { label: t('نسبت پوشش خدمت بدهی (DSCR)', 'DSCR'), values: colN(r => r.dscr), digits: 2, noTotal: true },
        { label: t('خالص گردش وجوه — کل سرمایه', 'Net cash flow — project'), values: projectFlows, strong: true },
        { label: t('خالص گردش وجوه — تجمعی', 'Net cash flow — cumulative'), values: cumulative(projectFlows), noTotal: true },
        { label: t('خالص گردش وجوه — حقوق صاحبان سهام', 'Net cash flow — equity'), values: equityFlows, strong: true },
        { label: t('خالص گردش وجوه سهام — تجمعی', 'Equity net cash flow — cumulative'), values: cumulative(equityFlows), noTotal: true },
      ]}/>
      <h4 className="dr-sub">{t('کل فروش و هزینه‌های تولید', 'Total sales and production costs')}</h4>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('کل فروش', 'Total sales'), values: col(r => r.revenue) },
        { label: t('کل هزینه‌های تولید', 'Total production costs'), values: col(r => r.productionCost) },
        { label: t('تفاضل', 'Difference'), values: col(r => r.revenue - r.productionCost), strong: true },
      ]}/>
    </Section>

    <Section id="disc" title={'۱۱. ' + t('وجوه نقد تنزیل‌شده و خالص ارزش فعلی کل سرمایه', 'Discounted cash flows and project NPV')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('ضریب تنزیل در %', 'Discount factor at ') + num(discountRatePercent, 2), values: factors, digits: 4, noTotal: true },
        { label: t('خالص گردش وجوه', 'Net cash flow'), values: projectFlows },
        { label: t('وجوه نقد تنزیل‌شده', 'Discounted cash flow'), values: discProject, strong: true },
        { label: t('خالص ارزش فعلی تجمعی', 'Cumulative NPV'), values: cumulative(discProject), noTotal: true },
      ]}/>
      <KeyValues rows={[
        [t('ارزش بازیافتی + آزادسازی سرمایه در گردش (ستون بازیافت)', 'Recovery column (residual + working capital release)'), num(recoveryTotal)],
        [t('ارزش فعلی ستون بازیافت', 'Recovery column, discounted'), num(recoveryDiscounted)],
        [t('خالص ارزش فعلی = جمع وجوه تنزیل‌شده + ستون بازیافت', 'NPV = discounted flows + recovery'), num(sum(discProject) + recoveryDiscounted)],
        [t('خالص ارزش فعلی کل سرمایه (موتور محاسبه)', 'Project NPV (engine)'), num(displayNpv)],
        [t('نرخ بازده داخلی', 'Project IRR'), pctRaw(displayIrr)],
        [t('NPV / PV سرمایه‌گذاری', 'NPV ratio'), num(result?.npvrProject ?? null, 3)],
      ]}/>
      <p className="dr-note">{t('تحلیل حساسیت IRR (برگه‌ای از گزارش کامفار) در این گزارش تولید نمی‌شود؛ از ماژول تحلیل حساسیت برنامه استفاده کنید.', 'The IRR sensitivity sheet of COMFAR is not generated here; use the sensitivity module.')}</p>
    </Section>

    <Section id="equity" title={'۱۲. ' + t('جریانات نقدی تنزیل‌شده — حقوق صاحبان سهام', 'Discounted cash flows — equity')}>
      <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('آورده سهامداران', 'Equity contribution'), values: col(r => -r.equityContribution) },
        { label: t('خالص گردش وجوه سهامداران', 'Equity net cash flow'), values: equityFlows },
        { label: t('ضریب تنزیل در %', 'Discount factor at ') + num(equityRatePercent, 2), values: equityFactors, digits: 4, noTotal: true },
        { label: t('وجوه نقد تنزیل‌شده', 'Discounted equity flow'), values: discEquity, strong: true },
        { label: t('خالص ارزش فعلی تجمعی', 'Cumulative NPV'), values: cumulative(discEquity), noTotal: true },
      ]}/>
      <KeyValues rows={[
        [t('خالص ارزش فعلی حقوق صاحبان سهام', 'Equity NPV'), num(result?.npvEquity ?? null)],
        [t('ارزش فعلی ستون بازیافت', 'Recovery column, discounted'), num(recoveryTotal * (equityFactors[equityFactors.length - 1] ?? 0))],
        [t('خالص ارزش فعلی = جمع وجوه تنزیل‌شده + ستون بازیافت', 'NPV = discounted flows + recovery'), num(sum(discEquity) + recoveryTotal * (equityFactors[equityFactors.length - 1] ?? 0))],
        [t('نرخ بازده داخلی حقوق صاحبان سهام', 'Equity IRR'), pctRaw(result?.irrEquity ?? null)],
      ]}/>
    </Section>

    <Section id="pnl" title={'۱۳. ' + t('صورتحساب سود و زیان', 'Income statement')}>
      {hasStatements ? <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
        { label: t('درآمد فروش', 'Revenue'), values: stm('incomeStatement', 'revenue') },
        { label: t('سایر درآمدها', 'Other income'), values: stm('incomeStatement', 'otherIncome') },
        { label: t('بهای تمام‌شده کالای فروخته‌شده', 'Cost of goods sold'), values: stm('incomeStatement', 'costOfGoodsSold') },
        { label: t('استهلاک', 'Depreciation'), values: col(r => r.depreciation) },
        { label: t('سود عملیاتی (EBIT)', 'EBIT'), values: stm('incomeStatement', 'ebit'), strong: true },
        { label: t('هزینه‌های تأمین مالی', 'Financing costs'), values: stm('incomeStatement', 'interest') },
        { label: t('سود قبل از مالیات', 'Profit before tax'), values: stm('incomeStatement', 'profitBeforeTax'), strong: true },
        { label: t('مالیات بر درآمد', 'Income tax'), values: stm('incomeStatement', 'tax') },
        { label: t('سود خالص', 'Net profit'), values: stm('incomeStatement', 'netIncome'), strong: true },
      ]}/> : <>{incomeFallback(t('صورت‌های مالی کامل (تطبیق مانده‌ها) برای این پروژه برقرار نیست؛ جدول زیر از ردیف‌های محاسباتی ساخته شده است.', 'Fully reconciled statements are not available for this project; the table below is built from the calculation rows.'))}
        <Matrix periods={labels} totalLabel={t('کل', 'Total')} rows={[
          { label: t('درآمد فروش', 'Revenue'), values: col(r => r.revenue) },
          { label: t('هزینه‌های تولید', 'Production costs'), values: col(r => r.productionCost) },
          { label: t('استهلاک', 'Depreciation'), values: col(r => r.depreciation) },
          { label: t('سود عملیاتی (EBIT)', 'EBIT'), values: col(r => r.ebit), strong: true },
          { label: t('هزینه‌های تأمین مالی', 'Financing costs'), values: col(r => r.interestExpense) },
          { label: t('مالیات بر درآمد', 'Income tax'), values: col(r => r.tax) },
          { label: t('سود خالص', 'Net profit'), values: rows.map((_, i) => netAt(i)), strong: true },
        ]}/></>}
    </Section>

    <Section id="bs" title={'۱۴. ' + t('ترازنامه پیش‌بینی‌شده', 'Projected balance sheet')}>
      {hasStatements ? <Matrix periods={labels} rows={[
        { label: t('وجه نقد', 'Cash'), values: stm('balanceSheet', 'cash') },
        { label: t('سرمایه در گردش خالص', 'Net working capital'), values: stm('balanceSheet', 'netWorkingCapital') },
        { label: t('کل دارایی‌ها', 'Total assets'), values: stm('balanceSheet', 'totalAssets'), strong: true },
        { label: t('بدهی‌ها', 'Debt'), values: stm('balanceSheet', 'debt') },
        { label: t('سرمایه پرداخت‌شده', 'Paid-in capital'), values: stm('balanceSheet', 'paidInCapital') },
        { label: t('سود انباشته', 'Retained earnings'), values: stm('balanceSheet', 'retainedEarnings') },
        { label: t('کل حقوق صاحبان سهام', 'Total equity'), values: stm('balanceSheet', 'totalEquity'), strong: true },
        { label: t('کل بدهی‌ها و حقوق صاحبان سهام', 'Total liabilities and equity'), values: stm('balanceSheet', 'totalLiabilitiesAndEquity'), strong: true },
      ]}/> : <p className="dr-note">{t('ترازنامه تطبیق‌یافته برای این پروژه هنوز قابل ساخت نیست؛ برای ساخت آن مانده‌های افتتاحیه و تطبیق دوره‌ای لازم است.', 'A reconciled balance sheet cannot yet be built for this project; opening balances and period reconciliation are required.')}</p>}
    </Section>

    <Section id="ratios" title={'۱۵. ' + t('نسبت‌های مالی و کارایی', 'Financial and efficiency ratios')}>
      <Matrix periods={labels} rows={[
        { label: t('سود خالص به کل فروش (%)', 'Net profit / sales (%)'), values: rows.map((r, i) => (ratio(netAt(i), r.revenue) ?? 0) * 100), digits: 2, noTotal: true },
        ...(hasStatements ? [
          { label: t('سود خالص به حقوق صاحبان سهام (%)', 'Net profit / equity (%)'), values: stm('balanceSheet', 'totalEquity').map((e, i) => (ratio(netAt(i), e) ?? 0) * 100), digits: 2, noTotal: true },
          { label: t('حقوق صاحبان سهام به کل بدهی‌ها', 'Equity / total debt'), values: stm('balanceSheet', 'totalEquity').map((e, i) => ratio(e, stm('balanceSheet', 'debt')[i]) ?? 0), digits: 2 },
          { label: t('بدهی‌ها به ثروت خالص', 'Debt / net worth'), values: stm('balanceSheet', 'debt').map((d, i) => ratio(d, stm('balanceSheet', 'totalEquity')[i]) ?? 0), digits: 2 },
        ] : []),
        { label: t('نسبت پوشش خدمت بدهی (DSCR)', 'DSCR'), values: colN(r => r.dscr), digits: 2, noTotal: true },
        { label: t('نسبت فروش به سرمایه‌گذاری تجمعی', 'Sales / cumulative investment'), values: rows.map((r, i) => ratio(r.revenue, cumulative(investmentTotal)[i]) ?? 0), digits: 3, noTotal: true },
        { label: t('خالص جریان نقدی به کل فروش (%)', 'Net cash flow / sales (%)'), values: rows.map((r, i) => (ratio(projectFlows[i], r.revenue) ?? 0) * 100), digits: 2, noTotal: true },
      ]}/>
      <p className="dr-note">{t('نسبت جاری، گردش موجودی کالا و نسبت پرسنلی کامفار به داده‌های ترازنامه تفصیلی نیاز دارد و در این گزارش محاسبه نمی‌شود.', 'Current ratio, stock turnover and personnel ratios of COMFAR need a detailed balance sheet and are not computed here.')}</p>
    </Section>

    <Section id="charts" title={'۱۶. ' + t('نمودارهای مالی', 'Financial charts')}>
      <h4 className="dr-sub">{t('جریان نقد خالص تجمعی', 'Cumulative net cash flow')}</h4>
      <LineChart labels={labels} series={[cumulative(projectFlows), cumulative(equityFlows)]} names={[t('کل سرمایه', 'Total capital'), t('حقوق صاحبان سهام', 'Equity')]}/>
      <h4 className="dr-sub">{t('درآمد، هزینه تولید و سود خالص', 'Revenue, production cost and net profit')}</h4>
      <LineChart labels={labels} series={[rows.map(r => r.revenue), rows.map(r => r.productionCost), rows.map((_, i) => netAt(i))]} names={[t('درآمد فروش', 'Sales revenue'), t('هزینه تولید', 'Production cost'), t('سود خالص', 'Net profit')]}/>
      {colN(r => r.dscr).some(v => v !== null && v > 0) && <>
        <h4 className="dr-sub">{t('نسبت پوشش خدمت بدهی (DSCR)', 'Debt service coverage ratio (DSCR)')}</h4>
        <LineChart kind="bar" labels={labels} series={[colN(r => r.dscr).map(v => v ?? 0)]} names={['DSCR']} threshold={1}/>
      </>}
    </Section>

    <Section id="notes" title={'۱۷. ' + t('یادداشت‌ها و منابع', 'Notes and sources')}>
      <KeyValues rows={[
        [t('گزارش مرجع', 'Reference report'), sourceReport ? sourceReport.reportFile + ' — ' + sourceReport.reportTitle : '—'],
        [t('توضیحات', 'Description'), sourceReport?.description ?? '—'],
        [t('قرارداد تنزیل', 'Discount convention'), t('پایان دوره، با ستون بازیافت در آخرین دوره', 'End of period, recovery column in the last period')],
      ]}/>
      {(missingSourceDetails?.length ?? 0) > 0 && <><h4 className="dr-sub">{t('اطلاعات منبع که هنوز کامل نشده‌اند', 'Source details still missing')}</h4>
        <ul className="dr-list">{missingSourceDetails!.map(item => <li key={item}>{item}</li>)}</ul></>}
      {(result?.warnings?.length ?? 0) > 0 && <><h4 className="dr-sub">{t('هشدارهای محاسبه', 'Calculation warnings')}</h4>
        <ul className="dr-list">{result!.warnings.map(item => <li key={item}>{item}</li>)}</ul></>}
    </Section>
  </div>
}
