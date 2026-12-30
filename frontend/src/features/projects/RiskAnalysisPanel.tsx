import { useMemo, useState } from 'react'
import type { PeriodicProjectFinanceInput } from '../steel/periodicFinancialEngine'
import { calculateTornado, runMonteCarlo, DEFAULT_MC_RANGES, type MonteCarloResult, type RiskDriver } from '../steel/riskAnalysis'

const LABEL: Record<RiskDriver, [string, string]> = {
  price: ['قیمت فروش', 'Sales price'], volume: ['حجم فروش', 'Sales volume'],
  variableCost: ['هزینه متغیر', 'Variable cost'], fixedCost: ['هزینه ثابت', 'Fixed cost'], capex: ['سرمایه‌گذاری ثابت', 'Fixed investment'],
}
const fmt = (v: number|null|undefined, en: boolean) =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString(en ? 'en-US' : 'fa-IR', { maximumFractionDigits: 0 })

/** Tornado chart (±swing on each driver) and Monte Carlo NPV risk distribution, pure SVG/CSS. */
export default function RiskAnalysisPanel({ input, language }: { input: PeriodicProjectFinanceInput, language: string }) {
  const en = language === 'en'
  const t = (fa: string, e: string) => en ? e : fa
  const [swing, setSwing] = useState(10)
  const [iterations, setIterations] = useState(300)
  const [mc, setMc] = useState<MonteCarloResult|null|'none'>(null)
  const [running, setRunning] = useState(false)
  const tornado = useMemo(() => calculateTornado(input, swing), [input, swing])
  const maxSpread = Math.max(1, ...tornado.rows.map(r => r.spread))
  const base = tornado.baseNpv
  const start = () => {
    setRunning(true)
    setTimeout(() => {
      const r = runMonteCarlo(input, { ...DEFAULT_MC_RANGES, price: swing, volume: swing }, iterations)
      setMc(r ?? 'none'); setRunning(false)
    }, 30)
  }
  const maxCount = mc && mc !== 'none' ? Math.max(1, ...mc.histogram.map(h => h.count)) : 1
  return <section className="risk-panel" aria-label={t('تحلیل ریسک', 'Risk analysis')}>
    <h4>{t('۶. تحلیل ریسک (نمودار تورنادو و مونت‌کارلو)', '6. Risk analysis (tornado & Monte Carlo)')}</h4>
    <p className="fw-hint">{t('تورنادو اثر تغییر یک‌به‌یک هر متغیر بر NPV پروژه را نشان می‌دهد؛ مونت‌کارلو با توزیع مثلثی و بذر ثابت (نتایج قابل تکرار) توزیع NPV را برآورد می‌کند.',
      'Tornado shows one-at-a-time impact on project NPV; Monte Carlo uses triangular distributions with a fixed seed (reproducible).')}</p>
    <div className="fw-grid">
      <label className="fw-field"><span>{t('دامنه تغییر (±٪)', 'Swing (±%)')}</span>
        <input type="number" min={1} max={50} value={swing} onChange={e => setSwing(Math.min(50, Math.max(1, Number(e.target.value) || 10)))} /></label>
      <label className="fw-field"><span>{t('تعداد تکرار مونت‌کارلو', 'Monte Carlo iterations')}</span>
        <input type="number" min={50} max={2000} step={50} value={iterations} onChange={e => setIterations(Math.min(2000, Math.max(50, Number(e.target.value) || 300)))} /></label>
    </div>
    <div className="risk-tornado" role="img" aria-label={t('نمودار تورنادو', 'Tornado chart')}>
      {tornado.rows.map(r => {
        const lo = r.lowNpv ?? base ?? 0, hi = r.highNpv ?? base ?? 0, b = base ?? 0
        const w = (v: number) => `${Math.min(50, Math.abs(v - b) / maxSpread * 50)}%`
        return <div className="risk-row" key={r.driver}>
          <span className="risk-name">{t(LABEL[r.driver][0], LABEL[r.driver][1])}</span>
          <div className="risk-bar">
            <i className={lo < b ? 'neg' : 'pos'} style={{ [lo < b ? 'insetInlineEnd' : 'insetInlineStart']: '50%', width: w(lo) }} />
            <i className={hi < b ? 'neg' : 'pos'} style={{ [hi < b ? 'insetInlineEnd' : 'insetInlineStart']: '50%', width: w(hi) }} />
            <b />
          </div>
          <span className="risk-val">{fmt(lo, en)} … {fmt(hi, en)}</span>
        </div>
      })}
    </div>
    <p className="fw-hint">{t('NPV پایه', 'Base NPV')}: {fmt(base, en)}</p>
    <button type="button" className="secondary-button" onClick={start} disabled={running}>
      {running ? t('در حال اجرا…', 'Running…') : t('اجرای شبیه‌سازی مونت‌کارلو', 'Run Monte Carlo simulation')}</button>
    {mc === 'none' && <p className="fw-hint" role="status">{t('شبیه‌سازی نتیجه معتبر نداد.', 'Simulation produced no valid result.')}</p>}
    {mc && mc !== 'none' && <div className="risk-mc">
      <table className="fw-table"><tbody>
        <tr><th>{t('تکرار معتبر', 'Valid runs')}</th><td>{mc.valid}/{mc.iterations}</td>
          <th>{t('میانگین NPV', 'Mean NPV')}</th><td>{fmt(mc.mean, en)}</td></tr>
        <tr><th>P10</th><td>{fmt(mc.p10, en)}</td><th>P50</th><td>{fmt(mc.p50, en)}</td></tr>
        <tr><th>P90</th><td>{fmt(mc.p90, en)}</td><th>{t('انحراف معیار', 'Std. dev.')}</th><td>{fmt(mc.stdDev, en)}</td></tr>
        <tr><th>{t('احتمال NPV مثبت', 'P(NPV>0)')}</th><td>{(mc.probabilityNpvPositive * 100).toFixed(1)}%</td>
          <th>{t('میانگین IRR', 'Mean IRR')}</th><td>{mc.meanIrr === null ? '—' : mc.meanIrr.toFixed(2) + '%'}</td></tr>
      </tbody></table>
      <div className="risk-hist" role="img" aria-label={t('هیستوگرام NPV', 'NPV histogram')}>
        {mc.histogram.map((h, i) => <div key={i} className={h.to <= 0 ? 'neg' : 'pos'} title={`${fmt(h.from, en)} – ${fmt(h.to, en)}: ${h.count}`}
          style={{ height: `${h.count / maxCount * 100}%` }} />)}
      </div>
    </div>}
  </section>
}
