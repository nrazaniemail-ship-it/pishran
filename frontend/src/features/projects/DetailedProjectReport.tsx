import { useMemo, type ReactNode } from 'react'
import { buildPeriodicThreeFinancialStatements, type PeriodicFinancialStatement, type PeriodicProjectFinanceResult } from '../steel/periodicFinancialEngine'
import type { FixedInvestmentItem, ProjectFoundation } from './projectFoundation'
import type { ProjectModelFinancialFormDrafts } from './projectModelFormDrafts'
import './detailedReport.css'

/**
 * Detailed project report (COMFAR-style): every one of the ten operational steps is reported with all the
 * information entered in it, followed by the periodic results (production cost, investment, financing, cash flow,
 * income statement, balance sheet) and the closing notes. It is a read-only view over the saved model.
 */

type ReportRow = { name: string; quantity: number; unit: string; unitPrice: number; source: string; valueText?: string; flowType?: 'input' | 'output' }

export type DetailedReportModel = {
  projectCategory: string
  analysisMode: string
  partners: { id: string; name: string; sharePercent: number; capitalContribution: number; profitSharePercent: number; origin?: 'local' | 'foreign' }[]
  scope: Record<string, boolean | string>
  foundation: ProjectFoundation
  financialForms: ProjectModelFinancialFormDrafts
  fixedInvestmentItems: FixedInvestmentItem[]
  project: { name: string; location: string; owner: string; startYear: number; constructionYears: number; operatingYears: number; currency: string; fxRate: number }
  products: ReportRow[]
  capacity: { nameplate: number; operatingDays: number; hoursPerDay: number; availability: number; yield: number; ramp: number[] }
  process: { technology: string; route: string; equipment: string; bottleneck: number; notes: string }
  technical: ReportRow[]
  balance: ReportRow[]
  utilities: ReportRow[]
  market: { demand: number; domesticProduction: number; imports: number; exports: number; targetShare: number; domesticPrice: number; exportPrice: number; domesticShare: number; growth: number }
  capex: ReportRow[]
  opex: ReportRow[]
  finance: { equity: number; debt: number; equityCost: number; debtCost: number; tax: number; manualRate: number; method: string; depreciationYears: number; workingCapital: number; financeRate: number; reinvestmentRate: number }
  risks: ReportRow[]
}

type Props = {
  language: 'fa' | 'en'
  projectName: string
  model: DetailedReportModel
  stageName: string
  result: PeriodicProjectFinanceResult | null
  displayNpv: number | null
  displayIrr: number | null
  wacc: number
  stepTitles: { id: string; label: string; done: boolean }[]
  sourceReport?: { reportFile: string; reportTitle: string; description?: string } | null
  missingSourceDetails?: string[]
  indicators: { label: string; value: string }[]
}

const isEnglish = () => typeof document !== 'undefined' && document.documentElement.lang === 'en'
const locale = () => (isEnglish() ? 'en-US' : 'fa-IR')
export const num = (value: number | null | undefined, digits = 0): string =>
  value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const text = (value: unknown): string => (value === null || value === undefined || value === '' ? '—' : String(value))
const yesNo = (value: unknown, en: boolean) => (value ? (en ? 'Yes' : 'بله') : (en ? 'No' : 'خیر'))

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="dr-section" id={'dr-' + id}><h3 className="dr-title">{title}</h3>{children}</section>
}

export function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="dr-kv">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

export function Table({ head, rows, foot }: { head: string[]; rows: ReactNode[][]; foot?: ReactNode[] }) {
  if (!rows.length) return <p className="dr-empty">—</p>
  return <div className="dr-scroll"><table className="dr-table">
    <thead><tr>{head.map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
    {foot && <tfoot><tr>{foot.map((cell, index) => <th key={index}>{cell}</th>)}</tr></tfoot>}
  </table></div>
}

export type MatrixRow = { label: string; values: (number | null | undefined)[]; strong?: boolean; digits?: number; noTotal?: boolean }
export function Matrix({ periods, rows, totalLabel }: { periods: string[]; rows: MatrixRow[]; totalLabel?: string }) {
  if (!periods.length) return <p className="dr-empty">—</p>
  return <div className="dr-scroll"><table className="dr-table dr-matrix" data-fixed={totalLabel ? 2 : 1}>
    <thead><tr><th>{''}</th>{totalLabel && <th>{totalLabel}</th>}{periods.map(period => <th key={period}>{period}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.label} className={row.strong ? 'dr-strong' : undefined}>
      <th scope="row">{row.label}</th>
      {totalLabel && <td>{row.noTotal ? '' : num(row.values.reduce<number>((sum, value) => sum + (Number.isFinite(value as number) ? (value as number) : 0), 0), row.digits ?? 0)}</td>}
      {periods.map((period, index) => <td key={period}>{num(row.values[index], row.digits ?? 0)}</td>)}
    </tr>)}</tbody>
  </table></div>
}

const rowTotal = (row: ReportRow) => (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0)

function RowsTable({ rows, en, currency }: { rows: ReportRow[]; en: boolean; currency: string }) {
  const total = rows.reduce((sum, row) => sum + rowTotal(row), 0)
  return <Table
    head={[en ? 'Item' : 'عنوان', en ? 'Quantity' : 'مقدار', en ? 'Unit' : 'واحد', en ? 'Unit price' : 'نرخ واحد', en ? 'Amount (' + currency + ')' : 'مبلغ (' + currency + ')', en ? 'Source / remark' : 'منبع / توضیح']}
    rows={rows.map(row => [row.name, num(row.quantity, 4), text(row.unit), num(row.unitPrice, 4), num(rowTotal(row)), text(row.valueText ? row.valueText : row.source)])}
    foot={rows.length ? [en ? 'Total' : 'جمع', '', '', '', num(total), ''] : undefined}/>
}

export default function DetailedProjectReport({ language, projectName, model, stageName, result, displayNpv, displayIrr, wacc, stepTitles, sourceReport, missingSourceDetails, indicators }: Props) {
  const en = language === 'en'
  const t = (fa: string, english: string) => (en ? english : fa)
  const currency = model.project.currency
  const forms = model.financialForms
  const statements = useMemo<PeriodicFinancialStatement[]>(() => (result?.valid ? buildPeriodicThreeFinancialStatements(result, {}, 0.02) : []), [result])
  const rows = result?.valid ? result.rows : []
  const periodLabels = rows.map(row => String(row.period))
  const col = (pick: (row: (typeof rows)[number]) => number | null | undefined) => rows.map(pick)
  const stm = (section: 'incomeStatement' | 'cashFlowStatement' | 'balanceSheet', key: string): number[] =>
    statements.map(statement => (statement[section] as unknown as Record<string, number>)[key])

  const fixedTotal = model.fixedInvestmentItems.reduce((sum, item) => sum + item.acquisitions.reduce((inner, a) => inner + (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0), 0), 0)
  const fixedPeriods = Array.from(new Set(model.fixedInvestmentItems.flatMap(item => item.acquisitions.map(a => a.period)))).sort()
  const salesPeriods = Array.from(new Set(forms.sales.flatMap(product => product.periods.map(period => period.period)))).sort((a, b) => Number(a) - Number(b))
  const productName = (id: string) => {
    if (id.endsWith('-main-product')) return model.products[0]?.name ?? id
    if (id.includes('-byproduct-')) return model.products[1]?.name ?? t('محصول جانبی', 'By-product') + ' (' + id.split('-byproduct-')[1] + ')'
    return id
  }
  const costTotal = (item: (typeof forms.productionCosts)[number]) => item.standardTotal ?? ((item.standardQuantity ?? 0) * (item.standardUnitPrice ?? 0))
  const assetClassLabel: Record<string, [string, string]> = {
    land: ['زمین', 'Land'], site: ['محوطه‌سازی', 'Site preparation'], buildings: ['ساختمان و عمران', 'Buildings & civil'], machinery: ['ماشین‌آلات و تجهیزات', 'Machinery & equipment'],
    infrastructure: ['تجهیزات خدماتی و زیربنایی', 'Auxiliary & infrastructure'], vehicles: ['وسایل نقلیه', 'Vehicles'], office: ['اداری و آموزشی', 'Office'], intangible: ['دارایی نامشهود', 'Intangible'],
    preproduction: ['هزینه‌های پیش از بهره‌برداری', 'Pre-production'], other: ['سایر', 'Other'],
  }
  const assetLabel = (key: string) => (assetClassLabel[key] ?? [key, key])[en ? 1 : 0]

  return <div className="dr-root" dir={en ? 'ltr' : 'rtl'}>
    <header className="dr-cover">
      <p className="dr-eyebrow">{t('گزارش تفصیلی امکان‌سنجی', 'Detailed Feasibility Report')}</p>
      <h2>{projectName}</h2>
      <KeyValues rows={[
        [t('موقعیت', 'Location'), text(model.project.location)],
        [t('سرمایه‌گذار / مجری', 'Investor / operator'), text(model.project.owner)],
        [t('مرحله / محصول', 'Stage / product'), stageName],
        [t('واحد پولی', 'Currency'), currency],
        [t('سال شروع', 'Start year'), num(model.project.startYear)],
        [t('دوره ساخت / بهره‌برداری (سال)', 'Construction / operation (years)'), num(model.project.constructionYears, 2) + ' / ' + num(model.project.operatingYears, 2)],
        ...(sourceReport ? [[t('گزارش مرجع', 'Reference report'), sourceReport.reportFile] as [string, ReactNode]] : []),
      ]}/>
      <nav className="dr-toc" aria-label={t('فهرست گزارش', 'Report contents')}>
        <b>{t('فهرست', 'Contents')}</b>
        <ol>
          <li><a href="#dr-summary">{t('برگه خلاصه نتایج', 'Summary sheet')}</a></li>
          {stepTitles.map((step, index) => <li key={step.id}><a href={'#dr-step-' + step.id}>{num(index + 1)}. {step.label}</a></li>)}
          <li><a href="#dr-periodic">{t('جداول دوره‌ای نتایج', 'Periodic result tables')}</a></li>
          <li><a href="#dr-notes">{t('منابع، ملاحظات و داده‌های ناقص', 'Sources, remarks and missing data')}</a></li>
        </ol>
      </nav>
    </header>

    <Section id="summary" title={t('برگه خلاصه نتایج', 'Summary sheet')}>
      <div className="dr-kpis">
        {indicators.map(item => <article key={item.label}><small>{item.label}</small><b>{item.value}</b></article>)}
        <article><small>NPV</small><b>{num(displayNpv)} {currency}</b></article>
        <article><small>IRR</small><b>{displayIrr !== null && Number.isFinite(displayIrr) ? num(displayIrr, 2) + '٪' : '—'}</b></article>
        <article><small>WACC</small><b>{num(wacc * 100, 2)}٪</b></article>
        {result?.valid && <>
          <article><small>{t('NPV پروژه', 'Project NPV')}</small><b>{num(result.npvProject)}</b></article>
          <article><small>{t('IRR پروژه', 'Project IRR')}</small><b>{result.irrProject === null ? '—' : num(result.irrProject, 2) + '٪'}</b></article>
          <article><small>{t('NPV سهام‌دار', 'Equity NPV')}</small><b>{num(result.npvEquity)}</b></article>
          <article><small>{t('IRR سهام‌دار', 'Equity IRR')}</small><b>{result.irrEquity === null ? '—' : num(result.irrEquity, 2) + '٪'}</b></article>
          <article><small>{t('دوره بازگشت ساده (سال)', 'Simple payback (years)')}</small><b>{num(result.simplePaybackYears, 2)}</b></article>
          <article><small>{t('دوره بازگشت تنزیل‌شده (سال)', 'Discounted payback (years)')}</small><b>{num(result.dynamicPaybackYears, 2)}</b></article>
          <article><small>{t('کل تسهیلات دریافتی', 'Total debt drawdown')}</small><b>{num(result.totalDebtDrawdown)}</b></article>
          <article><small>{t('کل آورده سهام‌داران', 'Total equity contribution')}</small><b>{num(result.totalEquityContribution)}</b></article>
          <article><small>{t('بهره سرمایه‌ای‌شده', 'Capitalised interest')}</small><b>{num(result.totalCapitalizedInterest)}</b></article>
          <article><small>{t('اوج سرمایه در گردش', 'Peak working capital')}</small><b>{num(result.peakWorkingCapital)}</b></article>
        </>}
      </div>
      {!result?.valid && <p className="dr-warning">{t('نتایج دوره‌ای هنوز قابل محاسبه نیستند؛ فقط ورودی‌های گام‌ها گزارش می‌شوند.', 'Periodic results are not available yet; only the step inputs are reported.')}</p>}
    </Section>

    <Section id="step-profile" title={'1. ' + (stepTitles[0]?.label ?? '')}>
      <KeyValues rows={[
        [t('دسته پروژه', 'Project category'), text(model.projectCategory)],
        [t('حالت تحلیل', 'Analysis mode'), text(model.analysisMode)],
        [t('تحلیل اقتصادی', 'Economic analysis'), yesNo(model.scope.economicAnalysis, en)],
        [t('مراکز هزینه', 'Cost centres'), yesNo(model.scope.costCentreAnalysis, en)],
        [t('ارزش افزوده', 'Value added'), yesNo(model.scope.valueAddedAnalysis, en)],
        [t('اثر ارزی', 'Foreign exchange effect'), yesNo(model.scope.foreignExchangeEffect, en)],
        [t('اثرات اشتغال', 'Employment effects'), yesNo(model.scope.employmentEffects, en)],
        [t('کسب‌وکار مشترک', 'Joint venture'), yesNo(model.scope.jointVenture, en)],
      ]}/>
      <h4>{t('شرکا و سهام‌داران', 'Partners')}</h4>
      <Table head={[t('نام', 'Name'), t('منشأ', 'Origin'), t('سهم (٪)', 'Share (%)'), t('آورده', 'Capital'), t('سهم سود (٪)', 'Profit share (%)')]}
        rows={model.partners.map(partner => [partner.name, partner.origin === 'foreign' ? t('خارجی', 'Foreign') : t('داخلی', 'Local'), num(partner.sharePercent, 2), num(partner.capitalContribution), num(partner.profitSharePercent, 2)])}/>
      <h4>{t('اطلاعات بازار', 'Market information')}</h4>
      <KeyValues rows={[
        [t('تقاضای بازار', 'Market demand'), num(model.market.demand)], [t('تولید داخلی', 'Domestic production'), num(model.market.domesticProduction)],
        [t('واردات', 'Imports'), num(model.market.imports)], [t('صادرات', 'Exports'), num(model.market.exports)],
        [t('سهم هدف بازار (٪)', 'Target market share (%)'), num(model.market.targetShare, 2)], [t('قیمت داخلی', 'Domestic price'), num(model.market.domesticPrice, 2)],
        [t('قیمت صادراتی', 'Export price'), num(model.market.exportPrice, 2)], [t('سهم فروش داخلی (٪)', 'Domestic sales share (%)'), num(model.market.domesticShare, 2)],
        [t('رشد سالانه بازار (٪)', 'Annual market growth (%)'), num(model.market.growth, 2)],
      ]}/>
      <h4>{t('تقویم و واحدهای پولی', 'Calendar and currencies')}</h4>
      <KeyValues rows={[
        [t('تناوب دوره‌ها', 'Period frequency'), text(model.foundation.planning.periodFrequency)], [t('تاریخ شروع', 'Start date'), text(model.foundation.planning.projectStartDate)],
        [t('تاریخ پایان', 'End date'), text(model.foundation.planning.projectEndDate)], [t('تاریخ ارزش‌گذاری', 'Valuation date'), text(model.foundation.planning.valuationDate)],
        [t('مبنای شمارش روز', 'Day-count basis'), text(model.foundation.planning.dayCountBasis)], [t('زمان‌بندی جریان نقدی', 'Cash-flow timing'), text(model.foundation.planning.cashFlowTiming)],
        [t('ارز محلی', 'Local currency'), text(model.foundation.currencies.localCurrencyCode) + ' — ' + text(model.foundation.currencies.localCurrencyName)],
      ]}/>
    </Section>

    <Section id="step-stage" title={'2. ' + (stepTitles[1]?.label ?? '')}>
      <RowsTable rows={model.products} en={en} currency={currency}/>
      <h4>{t('ظرفیت و بهره‌برداری', 'Capacity and utilisation')}</h4>
      <KeyValues rows={[
        [t('ظرفیت اسمی', 'Nameplate capacity'), num(model.capacity.nameplate)], [t('روزهای کاری در سال', 'Operating days per year'), num(model.capacity.operatingDays)],
        [t('ساعت کار در روز', 'Hours per day'), num(model.capacity.hoursPerDay, 2)], [t('دسترس‌پذیری (٪)', 'Availability (%)'), num(model.capacity.availability, 2)],
        [t('بازده (٪)', 'Yield (%)'), num(model.capacity.yield, 2)], [t('شیب بهره‌برداری (٪)', 'Capacity ramp (%)'), model.capacity.ramp.map(value => num(value, 2)).join(' ، ')],
      ]}/>
      <h4>{t('برنامه فروش', 'Sales programme')}</h4>
      {forms.sales.length === 0 ? <p className="dr-empty">—</p> : forms.sales.map(product => <div key={product.productId}>
        <p className="dr-sub">{productName(product.productId)} · {t('واحد', 'unit')}: {text(product.unitOfMeasure)} · {t('پوشش موجودی کالای ساخته‌شده (روز)', 'Finished goods cover (days)')}: {num(product.finishedGoodsDaysCoverage)}</p>
        <Table head={[t('دوره', 'Period'), t('مقدار فروش', 'Sales quantity'), t('قیمت خالص واحد', 'Net unit price'), t('درآمد فروش', 'Sales revenue'), t('مالیات فروش (٪)', 'Sales tax (%)')]}
          rows={product.periods.filter(period => (period.salesQuantity ?? 0) !== 0 || (period.netUnitPrice ?? 0) !== 0).map(period => [period.period, num(period.salesQuantity, 2), num(period.netUnitPrice, 2), num((period.salesQuantity ?? 0) * (period.netUnitPrice ?? 0)), num(period.salesTaxPercent, 2)])}/>
      </div>)}
    </Section>

    <Section id="step-process" title={'3. ' + (stepTitles[2]?.label ?? '')}>
      <KeyValues rows={[
        [t('فناوری', 'Technology'), text(model.process.technology)], [t('مسیر فرآیند', 'Process route'), text(model.process.route)],
        [t('تجهیزات اصلی', 'Main equipment'), text(model.process.equipment)], [t('گلوگاه (٪ ظرفیت)', 'Bottleneck (% capacity)'), num(model.process.bottleneck, 2)],
        [t('ملاحظات', 'Notes'), text(model.process.notes)],
      ]}/>
      <h4>{t('مواد و موازنه فنی', 'Materials and technical balance')}</h4>
      <RowsTable rows={model.technical} en={en} currency={currency}/>
    </Section>

    <Section id="step-balance" title={'4. ' + (stepTitles[3]?.label ?? '')}>
      <h4>{t('مصارف زیربنایی و مواد مصرفی', 'Utilities and consumables')}</h4>
      <RowsTable rows={model.utilities} en={en} currency={currency}/>
      <h4>{t('موازنه مواد', 'Material balance')}</h4>
      <RowsTable rows={model.balance} en={en} currency={currency}/>
    </Section>

    <Section id="step-capex" title={'5. ' + (stepTitles[4]?.label ?? '')}>
      <p className="dr-sub">{t('سرمایه‌گذاری ثابت و هزینه‌های پیش از بهره‌برداری به تفکیک قلم و دوره', 'Fixed investment and pre-production costs by item and period')}</p>
      <Table head={[t('قلم', 'Item'), t('طبقه', 'Class'), t('منشأ', 'Origin'), t('ارز', 'Currency'), t('استهلاک', 'Depreciation'), ...fixedPeriods, t('جمع', 'Total')]}
        rows={model.fixedInvestmentItems.map(item => {
          const byPeriod = new Map(fixedPeriods.map(period => [period, 0]))
          item.acquisitions.forEach(a => byPeriod.set(a.period, (byPeriod.get(a.period) ?? 0) + (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0)))
          const total = Array.from(byPeriod.values()).reduce((sum, value) => sum + value, 0)
          const dep = item.depreciation.method === 'none' ? t('بدون استهلاک', 'None') : item.depreciation.method + (item.depreciation.ratePercent !== null ? ' · ' + num(item.depreciation.ratePercent, 2) + '٪' : item.depreciation.lengthYears !== null ? ' · ' + num(item.depreciation.lengthYears, 1) + t(' سال', ' yrs') : '')
          return [item.description, assetLabel(item.assetClass), item.origin === 'foreign' ? t('خارجی', 'Foreign') : t('داخلی', 'Local'), item.currencyCode, dep, ...fixedPeriods.map(period => num(byPeriod.get(period))), num(total)]
        })}
        foot={model.fixedInvestmentItems.length ? [t('جمع کل', 'Grand total'), '', '', '', '', ...fixedPeriods.map(period => num(model.fixedInvestmentItems.reduce((sum, item) => sum + item.acquisitions.filter(a => a.period === period).reduce((inner, a) => inner + (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0), 0), 0))), num(fixedTotal)] : undefined}/>
      <h4>{t('خلاصه به تفکیک طبقه دارایی', 'Summary by asset class')}</h4>
      <Table head={[t('طبقه', 'Class'), t('جمع', 'Total'), t('سهم (٪)', 'Share (%)')]}
        rows={Object.keys(assetClassLabel).map(key => {
          const total = model.fixedInvestmentItems.filter(item => item.assetClass === key).reduce((sum, item) => sum + item.acquisitions.reduce((inner, a) => inner + (Number(a.quantity) || 0) * (Number(a.unitPrice) || 0), 0), 0)
          return [assetLabel(key), num(total), fixedTotal ? num((total / fixedTotal) * 100, 2) : '—']
        }).filter(row => row[1] !== '0' && row[1] !== '۰')}/>
      {model.capex.length > 0 && <><h4>{t('ردیف‌های برآورد اولیه', 'Preliminary estimate rows')}</h4><RowsTable rows={model.capex} en={en} currency={currency}/></>}
    </Section>

    <Section id="step-opex" title={'6. ' + (stepTitles[5]?.label ?? '')}>
      <h4>{t('هزینه‌های تولید (سال مرجع)', 'Production costs (reference year)')}</h4>
      <Table head={[t('قلم', 'Item'), t('طبقه', 'Class'), t('ماهیت', 'Nature'), t('مقدار', 'Quantity'), t('نرخ', 'Unit price'), t('جمع', 'Total'), t('ثابت (٪)', 'Fixed (%)'), t('متغیر (٪)', 'Variable (%)')]}
        rows={forms.productionCosts.map(item => [item.metadata.description || item.id, text(item.classification), text(item.costNature), num(item.standardQuantity, 4), num(item.standardUnitPrice, 4), num(costTotal(item)), num(item.fixedPercent, 2), num(item.variablePercent, 2)])}
        foot={forms.productionCosts.length ? [t('جمع', 'Total'), '', '', '', '', num(forms.productionCosts.reduce((sum, item) => sum + costTotal(item), 0)), '', ''] : undefined}/>
      {model.opex.length > 0 && <><h4>{t('سایر هزینه‌های بهره‌برداری', 'Other operating costs')}</h4><RowsTable rows={model.opex} en={en} currency={currency}/></>}
      <h4>{t('سرمایه در گردش', 'Working capital')}</h4>
      <Table head={[t('جزء', 'Component'), t('طبقه', 'Category'), t('پوشش (روز)', 'Cover (days)'), t('ضریب گردش', 'Turnover'), t('مبنای ارزش‌گذاری', 'Valuation basis'), t('بیشینه مانده', 'Peak balance')]}
        rows={forms.workingCapital.map(component => [component.name, text(component.category), num(component.minimumDaysCoverage), num(component.turnoverCoefficient, 3), text(component.valuationBasis), num(Math.max(0, ...component.periodBalances.map(period => period.amount ?? 0)))])}/>
    </Section>

    <Section id="step-finance" title={'7. ' + (stepTitles[6]?.label ?? '')}>
      <KeyValues rows={[
        [t('سهم آورده (٪)', 'Equity share (%)'), num(model.finance.equity, 2)], [t('سهم تسهیلات (٪)', 'Debt share (%)'), num(model.finance.debt, 2)],
        [t('هزینه آورده (٪)', 'Cost of equity (%)'), num(model.finance.equityCost, 2)], [t('هزینه تسهیلات (٪)', 'Cost of debt (%)'), num(model.finance.debtCost, 2)],
        [t('روش نرخ تنزیل', 'Discount-rate method'), text(model.foundation.discounting.method)], [t('نرخ تنزیل مالی (٪)', 'Financial discount rate (%)'), num(model.foundation.discounting.financialRatePercent, 2)],
        [t('نرخ تنزیل اقتصادی (٪)', 'Economic discount rate (%)'), num(model.foundation.discounting.economicRatePercent, 2)], [t('نظام مالیاتی', 'Tax system'), text(model.foundation.taxation.system)],
        [t('نرخ مالیات (٪)', 'Tax rate (%)'), num(model.finance.tax, 2)], [t('انتقال زیان', 'Loss carry-forward'), yesNo(model.foundation.taxation.lossCarryForward, en)],
      ]}/>
      <h4>{t('تسهیلات مالی', 'Loan facilities')}</h4>
      {forms.loans.length === 0 ? <p className="dr-empty">—</p> : forms.loans.map(loan => <div key={loan.id}>
        <p className="dr-sub">{loan.name} · {text(loan.currencyCode)} · {t('نرخ', 'rate')} {num(loan.annualRatePercent, 2)}٪ · {t('تنفس', 'grace')} {num(loan.gracePeriods)} · {text(loan.loanType)}</p>
        <Table head={[t('دوره', 'Period'), t('دریافت', 'Drawdown'), t('اصل بازپرداخت', 'Principal'), t('بهره دوره', 'Interest'), t('بهره سرمایه‌ای‌شده', 'Capitalised interest'), t('مانده پایان', 'Closing balance')]}
          rows={(loan.manualPeriodSchedule ?? []).map(row => [row.period, num(row.drawdown, 2), num(row.principal, 2), num(row.interestExpense, 2), num(row.capitalizedInterest, 2), num(row.closingBalance, 2)])}/>
      </div>)}
      <h4>{t('مالیات بر درآمد — مبالغ مستند', 'Income tax — documented amounts')}</h4>
      <Table head={[t('دوره', 'Period'), t('مبلغ', 'Amount'), t('منبع', 'Source')]}
        rows={(forms.tax.documentedAmounts ?? []).map(row => [row.period, num(row.amount, 2), text(row.sourceReference)])}/>
    </Section>

    <Section id="step-cashflow" title={'8. ' + (stepTitles[7]?.label ?? '')}>
      {rows.length === 0 ? <p className="dr-warning">{t('جریان نقدی دوره‌ای هنوز محاسبه نشده است.', 'The periodic cash flow has not been calculated yet.')}</p> : <>
        <Matrix periods={periodLabels} totalLabel={t('جمع', 'Total')} rows={[
          { label: t('درآمد فروش', 'Sales revenue'), values: col(r => r.revenue) },
          { label: t('سایر درآمدها', 'Other income'), values: col(r => r.otherIncome) },
          { label: t('هزینه متغیر', 'Variable cost'), values: col(r => r.variableCost) },
          { label: t('هزینه ثابت', 'Fixed cost'), values: col(r => r.fixedCost) },
          { label: t('هزینه تولید', 'Production cost'), values: col(r => r.productionCost), strong: true },
          { label: t('سرمایه‌گذاری ثابت', 'Fixed investment'), values: col(r => r.fixedInvestment) },
          { label: t('هزینه پیش از بهره‌برداری', 'Pre-operating cost'), values: col(r => r.preOperatingCost) },
          { label: t('تغییر سرمایه در گردش', 'Change in working capital'), values: col(r => r.changeInWorkingCapital) },
          { label: t('مالیات', 'Tax'), values: col(r => r.tax) },
          { label: t('جریان نقدی آزاد پروژه', 'Project free cash flow'), values: col(r => r.projectFreeCashFlow), strong: true },
          { label: t('دریافت تسهیلات', 'Debt drawdown'), values: col(r => r.debtDrawdown) },
          { label: t('بازپرداخت اصل', 'Principal repayment'), values: col(r => r.principal) },
          { label: t('هزینه بهره', 'Interest expense'), values: col(r => r.interestExpense) },
          { label: t('آورده سهام‌داران', 'Equity contribution'), values: col(r => r.equityContribution) },
          { label: t('جریان نقدی آزاد سهام‌دار', 'Equity free cash flow'), values: col(r => r.equityFreeCashFlow), strong: true },
          { label: t('نقد پایان دوره', 'Closing cash'), values: col(r => r.closingCash) },
          { label: 'DSCR', values: col(r => r.dscr), digits: 2 },
        ]}/>
        <p className="dr-sub">{t('ستون پس از آخرین دوره (ارزش باقیمانده و آزادسازی سرمایه در گردش)', 'Recovery column after the last period (residual value and working-capital release)')}: {num(result?.recoveryColumn.total)}</p>
      </>}
    </Section>

    <Section id="step-results" title={'9. ' + (stepTitles[8]?.label ?? '')}>
      <Table head={[t('گام', 'Step'), t('وضعیت', 'Status')]}
        rows={stepTitles.slice(0, 9).map((step, index) => [num(index + 1) + '. ' + step.label, step.done ? t('تکمیل اولیه', 'Initially complete') : t('نیازمند تکمیل', 'Needs completion')])}/>
      {result?.warnings?.length ? <><h4>{t('هشدارهای محاسبه', 'Calculation warnings')}</h4><ul className="dr-list">{result.warnings.map(item => <li key={item}>{item}</li>)}</ul></> : null}
    </Section>

    <Section id="periodic" title={t('جداول دوره‌ای نتایج (صورت‌های مالی)', 'Periodic result tables (financial statements)')}>
      {statements.length === 0 && rows.length > 0 && <>
        <p className="dr-warning">{t('صورت‌های مالی پیوسته (سود و زیان، جریان نقد و ترازنامه) در این پروژه قابل تولید نیستند، چون شرایط تطبیق افتتاحیه و حرکت حساب‌ها برقرار نشده است. نتایج دوره‌ای زیر مستقیماً از موتور محاسبه آمده‌اند.', 'Linked statements (income, cash flow and balance sheet) cannot be produced for this project because the opening-balance and account-movement checks are not satisfied. The periodic results below come straight from the calculation engine.')}</p>
        <Matrix periods={periodLabels} totalLabel={t('جمع', 'Total')} rows={[
          { label: t('درآمد فروش', 'Revenue'), values: col(r => r.revenue) },
          { label: t('بهای تمام‌شده کالای فروش‌رفته', 'Cost of goods sold'), values: col(r => r.costOfGoodsSold) },
          { label: t('استهلاک', 'Depreciation'), values: col(r => r.depreciation) },
          { label: t('سود قبل از بهره و مالیات (EBIT)', 'EBIT'), values: col(r => r.ebit), strong: true },
          { label: t('هزینه بهره نقدی', 'Cash interest expense'), values: col(r => r.cashInterestExpense) },
          { label: t('کارمزد تأمین مالی', 'Financing fees'), values: col(r => r.financingFeeExpense) },
          { label: t('مالیات', 'Tax'), values: col(r => r.tax) },
          { label: t('جریان نقدی آزاد پروژه', 'Project free cash flow'), values: col(r => r.projectFreeCashFlow), strong: true },
          { label: t('سرمایه در گردش پایان دوره', 'Closing working capital'), values: col(r => r.closingWorkingCapital) },
          { label: t('نقد پایان دوره', 'Closing cash'), values: col(r => r.closingCash) },
        ]}/>
      </>}
      {statements.length === 0 && rows.length === 0 ? <p className="dr-warning">{t('صورت‌های مالی دوره‌ای در دسترس نیست.', 'Periodic statements are not available.')}</p> : statements.length === 0 ? null : <>
        <h4>{t('صورت سود و زیان', 'Income statement')}</h4>
        <Matrix periods={periodLabels} totalLabel={t('جمع', 'Total')} rows={[
          { label: t('درآمد فروش', 'Revenue'), values: stm('incomeStatement', 'revenue') },
          { label: t('بهای تمام‌شده کالای فروش‌رفته', 'Cost of goods sold'), values: stm('incomeStatement', 'costOfGoodsSold') },
          { label: t('سود قبل از بهره و مالیات (EBIT)', 'EBIT'), values: stm('incomeStatement', 'ebit'), strong: true },
          { label: t('هزینه مالی', 'Financing expense'), values: stm('incomeStatement', 'interest') },
          { label: t('سود قبل از مالیات', 'Profit before tax'), values: stm('incomeStatement', 'profitBeforeTax') },
          { label: t('مالیات', 'Tax'), values: stm('incomeStatement', 'tax') },
          { label: t('سود خالص', 'Net income'), values: stm('incomeStatement', 'netIncome'), strong: true },
        ]}/>
        <h4>{t('صورت جریان وجوه نقد', 'Cash-flow statement')}</h4>
        <Matrix periods={periodLabels} totalLabel={t('جمع', 'Total')} rows={[
          { label: t('عملیاتی', 'Operating'), values: stm('cashFlowStatement', 'operatingCashFlow') },
          { label: t('سرمایه‌گذاری', 'Investing'), values: stm('cashFlowStatement', 'investingCashFlow') },
          { label: t('تأمین مالی', 'Financing'), values: stm('cashFlowStatement', 'financingCashFlow') },
          { label: t('تغییر خالص نقد', 'Net change in cash'), values: stm('cashFlowStatement', 'netChangeInCash'), strong: true },
          { label: t('نقد پایان دوره', 'Closing cash'), values: stm('cashFlowStatement', 'closingCash') },
        ]}/>
        <h4>{t('ترازنامه', 'Balance sheet')}</h4>
        <Matrix periods={periodLabels} rows={[
          { label: t('وجه نقد', 'Cash'), values: stm('balanceSheet', 'cash') },
          { label: t('سرمایه در گردش خالص', 'Net working capital'), values: stm('balanceSheet', 'netWorkingCapital') },
          { label: t('جمع دارایی‌ها', 'Total assets'), values: stm('balanceSheet', 'totalAssets'), strong: true },
          { label: t('بدهی‌ها', 'Debt'), values: stm('balanceSheet', 'debt') },
          { label: t('سرمایه پرداخت‌شده', 'Paid-in capital'), values: stm('balanceSheet', 'paidInCapital') },
          { label: t('سود انباشته', 'Retained earnings'), values: stm('balanceSheet', 'retainedEarnings') },
          { label: t('جمع حقوق صاحبان سهام', 'Total equity'), values: stm('balanceSheet', 'totalEquity') },
          { label: t('جمع بدهی و حقوق صاحبان سهام', 'Total liabilities and equity'), values: stm('balanceSheet', 'totalLiabilitiesAndEquity'), strong: true },
          { label: t('اختلاف تراز', 'Balance difference'), values: stm('balanceSheet', 'balanceDifference'), digits: 2 },
        ]}/>
      </>}
    </Section>

    <Section id="notes" title={t('منابع، ملاحظات و داده‌های ناقص', 'Sources, remarks and missing data')}>
      {sourceReport && <KeyValues rows={[[t('گزارش مرجع', 'Reference report'), sourceReport.reportFile], [t('عنوان', 'Title'), sourceReport.reportTitle], ...(sourceReport.description ? [[t('شرح', 'Description'), sourceReport.description] as [string, ReactNode]] : [])]}/>}
      {Object.entries(forms.remarks ?? {}).filter(([, value]) => value && String(value).trim()).map(([group, value]) => <p key={group}><b>{group}</b>: {String(value)}</p>)}
      {missingSourceDetails?.length ? <><h4>{t('جزئیاتی که در منابع مرجع نبوده است', 'Details not present in the reference sources')}</h4><ul className="dr-list">{missingSourceDetails.map(item => <li key={item}>{item}</li>)}</ul></> : null}
      <p className="dr-sub">{t('گزارش پیش‌نمایش مدیریتی است. اعتبار ارقام تابع کیفیت منابع، مفروضات و تکمیل مطالعات فنی و مالی است.', 'This report is a management preview. The figures are only as reliable as their sources, assumptions and completed technical and financial studies.')}</p>
    </Section>
  </div>
}
