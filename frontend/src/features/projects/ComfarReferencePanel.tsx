import type { ComfarReferenceBaseline } from '../../core/projects/projectRepository'
import type { ComfarPeriodReconciliation } from './comfarIntegratedSteelReconciliation'

type ActualFinance = {
  investmentNpv: number | null
  investmentIrr: number | null
  investmentMirr: number | null
  equityNpv: number | null
  equityIrr: number | null
  equityMirr: number | null
}
type Props = { baseline: ComfarReferenceBaseline; language?: 'fa' | 'en'; actual?: ActualFinance; periodicReconciliation?: ComfarPeriodReconciliation }

export default function ComfarReferencePanel({ baseline, language = 'fa', actual, periodicReconciliation }: Props) {
  const en = language === 'en'
  const integratedSteel = baseline.reportTitle.includes('مجتمع فولادسازی')
  const number = (value: number) => new Intl.NumberFormat(en ? 'en-US' : 'fa-IR', { maximumFractionDigits: 2 }).format(value)
  const money = (value: number) => number(value) + ' ' + baseline.currency
  const t = (fa: string, english: string) => en ? english : fa
  const metric = (fa: string, english: string, value: string) => ({ label: t(fa, english), value })
  const investment = [
    metric('هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment', money(baseline.fixedInvestment)),
    metric('مخارج پیش از تولید', 'Pre-production expenditure', money(baseline.preproductionTotal)),
    metric('بهره سرمایه‌ای‌شده', 'Capitalized interest', money(baseline.capitalizedInterest)),
    metric('افزایش خالص سرمایه در گردش', 'Net working-capital increase', money(baseline.workingCapital)),
    metric('کل هزینه‌های سرمایه‌گذاری', 'Total investment cost', money(baseline.totalInvestment)),
  ]
  const funding = [
    metric('حقوق صاحبان سهام', 'Equity', money(baseline.equity)),
    metric('وام بلندمدت', 'Long-term loans', money(baseline.longTermDebt)),
    metric('وام کوتاه‌مدت', 'Short-term loans', money(baseline.shortTermDebt)),
    metric('کل منابع تأمین مالی گزارش', 'Total financing sources in report', money(baseline.totalFunding)),
    metric('اختلاف کل سرمایه‌گذاری و منابع گزارش', 'Difference between total investment and reported financing', money(baseline.totalInvestment - baseline.totalFunding)),
  ]
  const operations = [
    metric('درآمد فروش', 'Sales revenue', `${number(baseline.firstYearRevenue)} / ${number(baseline.referenceRevenue)} / ${number(baseline.lastYearRevenue)} ${baseline.currency}`),
    metric('هزینه تولید کارخانه', 'Factory production cost', `${number(baseline.firstYearFactoryCost)} / ${number(baseline.referenceFactoryCost)} / ${number(baseline.lastYearFactoryCost)} ${baseline.currency}`),
  ]
  const returns = [
    metric('خالص ارزش فعلی کل سرمایه', 'Investment NPV', `${money(baseline.investmentNpv)} · ${number(baseline.investmentNpvRate)}٪`),
    metric('نرخ بازده داخلی سرمایه‌گذاری', 'Investment IRR', `${number(baseline.investmentIrr)}٪`),
    metric('IRR تعدیل‌شده سرمایه‌گذاری', 'Investment MIRR', `${number(baseline.investmentMirr)}٪`),
    metric('خالص ارزش فعلی حقوق صاحبان سهام', 'Equity NPV', `${money(baseline.equityNpv)} · ${number(baseline.equityNpvRate)}٪`),
    metric('نرخ بازده داخلی حقوق صاحبان سهام', 'Equity IRR', `${number(baseline.equityIrr)}٪`),
    metric('IRR تعدیل‌شده حقوق صاحبان سهام', 'Equity MIRR', `${number(baseline.equityMirr)}٪`),
  ]
  const compareRows = [
    { label: t('NPV کل سرمایه', 'Total-investment NPV'), reference: baseline.investmentNpv, actual: actual?.investmentNpv ?? null, unit: baseline.currency },
    { label: t('IRR کل سرمایه', 'Total-investment IRR'), reference: baseline.investmentIrr, actual: actual?.investmentIrr ?? null, unit: '%' },
    { label: t('MIRR کل سرمایه', 'Total-investment MIRR'), reference: baseline.investmentMirr, actual: actual?.investmentMirr ?? null, unit: '%' },
    { label: t('NPV حقوق صاحبان سهام', 'Equity NPV'), reference: baseline.equityNpv, actual: actual?.equityNpv ?? null, unit: baseline.currency },
    { label: t('IRR حقوق صاحبان سهام', 'Equity IRR'), reference: baseline.equityIrr, actual: actual?.equityIrr ?? null, unit: '%' },
    { label: t('MIRR حقوق صاحبان سهام', 'Equity MIRR'), reference: baseline.equityMirr, actual: actual?.equityMirr ?? null, unit: '%' },
  ]
  const comparisonAvailable = !!actual && compareRows.some(row => row.actual !== null)
  const comparisonClose = actual?.investmentNpv != null && actual?.investmentIrr != null &&
    Math.abs(actual.investmentNpv - baseline.investmentNpv) <= 2.5 &&
    Math.abs(actual.investmentIrr - baseline.investmentIrr) <= 0.02
  const delta = (value: number | null, reference: number) => value === null
    ? t('محاسبه نشده', 'Not calculated')
    : (value - reference > 0 ? '+' : '') + number(value - reference) + (value === null ? '' : '')
  const groups = [
    { title: t('هزینه‌های سرمایه‌گذاری', 'Investment costs'), rows: investment },
    { title: t('منابع تأمین مالی', 'Financing sources'), rows: funding },
    { title: t('درآمد و هزینه عملیاتی', 'Operating revenue and costs'), rows: operations },
    { title: t('شاخص‌های اقتصادی و مالی گزارش', 'Financial and economic indicators'), rows: returns },
  ]
  return <section className="comfar-reference-panel" aria-label={t('اطلاعات مرجع گزارش کامفار', 'COMFAR report reference')}>
    <div className="comfar-reference-head">
      <div>
        <span className="comfar-reference-kicker">{t('پرونده واردشده از گزارش مرجع', 'Imported reference report')}</span>
        <h2>{t('خلاصه اطلاعات گزارش کامفار', 'COMFAR report summary')}</h2>
        <p>{baseline.reportTitle} · {baseline.description}</p>
      </div>
      <span className="comfar-reference-source">{t('منبع', 'Source')}: {baseline.reportFile}</span>
    </div>
    <div className="comfar-reference-meta">
      <span>{t('تاریخ ورود داده', 'Input date')}: <b>{baseline.inputDate}</b></span>
      <span>{t('دوره ساخت', 'Construction')}: <b>{baseline.constructionStart} تا {baseline.constructionEnd} · {number(baseline.constructionYears)} {t('سال', 'years')}</b></span>
      <span>{t('دوره بهره‌برداری', 'Operation')}: <b>{baseline.operationStart} تا {baseline.operationEnd} · {number(baseline.operatingYears)} {t('سال', 'years')}</b></span>
      <span>{t('ظرفیت', 'Capacity')}: <b>{baseline.capacityDescription}</b></span>
      <span>{t('واحد پول حسابداری', 'Accounting currency')}: <b>{baseline.currency}</b></span>
      <span>{t('تاریخ ارزش‌گذاری', 'Valuation date')}: <b>{baseline.valuationDate}</b></span>
    </div>
    <div className="comfar-reference-groups">
      {periodicReconciliation&&<div className="comfar-reference-group comfar-reference-comparison">
        <h3>{t('تطبیق دوره‌ای با مرجع COMFAR','Period-by-period COMFAR reconciliation')}</h3>
        <dl>
          <div><dt>{t('درصد کنترل‌های منطبق','Matched control percentage')}</dt><dd>{number(periodicReconciliation.percent)}٪</dd></div>
          <div><dt>{t('کنترل‌های منطبق','Matched checks')}</dt><dd>{number(periodicReconciliation.matched)} / {number(periodicReconciliation.total)}</dd></div>
          <div><dt>{t('دوره‌های کاملاً منطبق','Fully matched periods')}</dt><dd>{number(periodicReconciliation.periodsMatched)} / {number(periodicReconciliation.periodCount)}</dd></div>
          <div><dt>{t('داده‌های محاسباتی مفقود','Missing engine values')}</dt><dd>{number(periodicReconciliation.missing)}</dd></div>
        </dl>
        <p>{periodicReconciliation.status}</p>
      </div>}
      {comparisonAvailable&&<div className="comfar-reference-group comfar-reference-comparison">
        <h3>{t('مقایسه خروجی پیشران با COMFAR', 'Pishran vs COMFAR reconciliation')}</h3>
        <dl>{compareRows.map(row=><div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{number(row.reference)} {row.unit} <span>({t('مرجع','COMFAR')})</span></dd>
          <dd>{row.actual===null?t('محاسبه نشده','Not calculated'):number(row.actual)+' '+row.unit} <span>({t('پیشران','Pishran')})</span></dd>
          <dd>{delta(row.actual,row.reference)} {row.unit}</dd>
        </div>)}</dl>
        <p>{t('این مقایسه فقط شاخص‌های خلاصه NPV و IRR را نشان می‌دهد و جایگزین تطبیق دوره‌ای صورت‌های مالی نیست. وضعیت تطبیق دوره‌ای در بخش کنترل‌های ۱۹ دوره‌ای گزارش شده است.','This comparison covers headline NPV and IRR only; it is not a substitute for period-by-period statement reconciliation. See the 19-period control status below.')}</p>
      </div>}
      {groups.map(group => <div className="comfar-reference-group" key={group.title}>
        <h3>{group.title}</h3>
        <dl>{group.rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
      </div>)}
    </div>
    <p className="comfar-reference-note">{t(
      integratedSteel ? 'برای این پروژه، ریزاقلام CAPEX، مواد اولیه، انرژی، ترکیب فروش، نیروی انسانی و سه تسهیلات از فایل‌های پیوست وارد شده‌اند. مقایسه بالا خروجی واقعی موتور دوره‌ای پیشران را در برابر شاخص‌های گزارش COMFAR نشان می‌دهد. محل اجرا، مشخصات دقیق متالورژیکی/بازده فرایند و عمر مفید تفکیکی دارایی‌ها در پیوست‌ها کامل نیستند؛ برنامه استهلاک سالانه COMFAR به‌جای ساخت عمر مفید فرضی استفاده می‌شود. جریان سود خط نورد موجود در فایل Cash flow.xlsx خارج از مرز ارزش‌گذاری مستقل COMFAR نگه داشته شده است.' : 'این ارقام عیناً به‌عنوان اطلاعات مرجع گزارش ثبت شده‌اند؛ به معنی بازتولید محاسبات گزارش در مدل مالی پیشران نیستند. برای جلوگیری از ساخت فرضیات، جزئیات فنی و ریزجریان‌های سالانه‌ای که در خلاصه گزارش درج نشده‌اند باید از جداول تفصیلی همان گزارش تکمیل و تطبیق داده شوند. این اختلاف لزوماً کسری تأمین مالی نیست؛ سرمایه در گردش در طول دوره بهره‌برداری به‌تدریج افزایش می‌یابد و باید با جریان‌های نقدی سالانه و برنامه تأمین مالی تطبیق داده شود.',
      integratedSteel ? 'For this project, detailed CAPEX, raw materials, utilities, product mix, staffing and three loan facilities have been imported from the attached files. The comparison above shows Pishran’s periodic-engine outputs against COMFAR. The site location, detailed metallurgical yields/process specifications and asset-level useful lives are not fully documented; COMFAR’s annual depreciation schedule is used instead of inventing useful lives. Existing rolling-mill profits shown in Cash flow.xlsx are excluded from the standalone COMFAR valuation boundary.' : 'These figures are stored as report reference data; they do not mean the report calculations have been reproduced in Pishran’s financial model. Detailed technical inputs and annual schedules not shown in the summary must be completed and reconciled against the detailed tables in the same report. This difference is not necessarily a financing shortfall; working capital increases over the operating period and must be reconciled against annual cash flows and the financing schedule.'
    )}</p>
  </section>
}
