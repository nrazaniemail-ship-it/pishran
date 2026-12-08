import type { Bi, EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, liveRows, opt, r, statusFromScore, statusHigh, sum } from '../util.ts'

export const PERSPECTIVES = ['financial', 'customer', 'process', 'learning'] as const
export type Perspective = (typeof PERSPECTIVES)[number]
export const PERSPECTIVE_LABEL: Record<Perspective, Bi> = {
  financial: bi('مالی', 'Financial'),
  customer: bi('مشتری', 'Customer'),
  process: bi('فرایندهای داخلی', 'Internal process'),
  learning: bi('رشد و یادگیری', 'Learning & growth'),
}
/** Short Persian axis labels (radar axes are single strings and are truncated). */
const PERSPECTIVE_AXIS: Record<Perspective, string> = { financial: 'مالی', customer: 'مشتری', process: 'فرایند', learning: 'رشد' }
export const DEFAULT_CAP = 120

export type KpiRowCalc = { name: string; perspective: Perspective; unit: string; direction: 'higher' | 'lower'; weight: number; share: number; target: number; actual: number; attainment: number; contribution: number }
export type PerspectiveCalc = { key: Perspective; count: number; weight: number; attainment: number }

export function calculateKpi(inputs: Inputs): { errors: Bi[] } | { rows: KpiRowCalc[]; perspectives: PerspectiveCalc[]; overall: number; cap: number; totalWeight: number } {
  const rows = liveRows(inputs.tables.kpis)
  const cap = opt(inputs.values, 'attainCap', DEFAULT_CAP)
  const errors: Bi[] = []
  if (!(cap >= 100)) errors.push(bi('سقف تحقق باید حداقل ۱۰۰٪ باشد.', 'Attainment cap must be at least 100%.'))
  const names = rows.map(x => x.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام شاخص‌ها باید یکتا باشد.', 'KPI names must be unique.'))
  const totalWeight = sum(rows.map(x => r(x, 'weight')))
  if (!(totalWeight > 0)) errors.push(bi('جمع وزن‌ها باید مثبت باشد.', 'Total weight must be positive.'))
  for (const x of rows) if (!(r(x, 'target') > 0)) errors.push(bi(`هدف «${x.name.trim()}» باید مثبت باشد.`, `Target of "${x.name.trim()}" must be positive.`))
  if (errors.length) return { errors }
  const calcs: KpiRowCalc[] = rows.map(x => {
    const target = r(x, 'target'), actual = r(x, 'actual'), dir = x.direction === 'lower' ? 'lower' : 'higher'
    const raw = dir === 'higher' ? actual / target * 100 : actual <= 0 ? cap : target / actual * 100
    const attainment = clamp(raw, 0, cap)
    const weight = r(x, 'weight')
    return { name: x.name.trim(), perspective: (PERSPECTIVES as readonly string[]).includes(x.perspective) ? (x.perspective as Perspective) : 'financial', unit: (x.unit ?? '').trim(), direction: dir, weight, share: weight / totalWeight, target, actual, attainment, contribution: attainment * weight / totalWeight }
  })
  const overall = sum(calcs.map(c => c.contribution))
  const perspectives: PerspectiveCalc[] = PERSPECTIVES.map(key => {
    const list = calcs.filter(c => c.perspective === key)
    const w = sum(list.map(c => c.weight))
    return { key, count: list.length, weight: w, attainment: w > 0 ? sum(list.map(c => c.attainment * c.weight)) / w : Number.NaN }
  })
  return { rows: calcs, perspectives, overall, cap, totalWeight }
}

const kpiStatus = (a: number): Status => statusHigh(a, 100, 85)

export function computeKpi(inputs: Inputs): EngineOutput {
  const out = calculateKpi(inputs)
  if ('errors' in out) return { ok: false, errors: out.errors }
  const { rows, perspectives, overall } = out
  const active = perspectives.filter(p => p.count > 0)
  const onTarget = rows.filter(c => c.attainment >= 100).length
  const critical = rows.filter(c => c.attainment < 85)
  const perspKpi: Kpi[] = perspectives.map(p => ({ key: 'p_' + p.key, label: bi('تحقق: ' + PERSPECTIVE_LABEL[p.key].fa, 'Attainment: ' + PERSPECTIVE_LABEL[p.key].en), value: Number.isFinite(p.attainment) ? p.attainment : 0, fmt: 'pct', status: Number.isFinite(p.attainment) ? kpiStatus(p.attainment) : 'neutral' }))
  const kpis: Kpi[] = [
    { key: 'overall', label: bi('امتیاز کلی کارت امتیازی متوازن', 'Overall balanced-scorecard score'), value: overall, fmt: 'pct', status: statusHigh(overall, 95, 80), note: bi('میانگین وزنی تحقق شاخص‌ها', 'Weighted mean attainment') },
    ...perspKpi,
    { key: 'onTarget', label: bi('سهم شاخص‌های رسیده به هدف', 'KPIs on target'), value: onTarget / rows.length * 100, fmt: 'pct', status: statusHigh(onTarget / rows.length * 100, 70, 50) },
    { key: 'critical', label: bi('شاخص‌های بحرانی (زیر ۸۵٪)', 'Critical KPIs (below 85%)'), value: critical.length, fmt: 'int', status: critical.length === 0 ? 'good' : critical.length <= 2 ? 'warn' : 'bad' },
    { key: 'count', label: bi('تعداد شاخص‌ها', 'KPI count'), value: rows.length, fmt: 'int', status: 'neutral' },
  ]
  const score = Math.round(clamp(overall, 0, 100))
  const visuals: Visual[] = [
    { kind: 'gauge', title: bi('امتیاز کلی', 'Overall score'), value: overall, min: 0, max: 100, bands: [{ to: 80, status: 'bad' }, { to: 95, status: 'warn' }, { to: 100, status: 'good' }], fmt: 'pct', caption: bi('هدف ۱۰۰٪', 'Target 100%') },
    { kind: 'radar', title: bi('تحقق در چهار منظر', 'Attainment across four perspectives'), axes: perspectives.map(p => PERSPECTIVE_AXIS[p.key]),
      series: [{ name: bi('تحقق واقعی', 'Actual attainment'), values: perspectives.map(p => Number.isFinite(p.attainment) ? Math.min(100, p.attainment) : 0) }, { name: bi('هدف', 'Target'), values: perspectives.map(() => 100) }] },
    { kind: 'bars', title: bi('تحقق هر شاخص', 'Attainment per KPI'), fmt: 'pct', digits: 0, target: { value: 100, label: bi('هدف', 'Target') }, max: out.cap,
      items: [...rows].sort((a, b) => a.attainment - b.attainment).map(c => ({ label: c.name, value: c.attainment, status: kpiStatus(c.attainment) })) },
    { kind: 'pareto', title: bi('شکاف وزنی (سهم از کسری امتیاز)', 'Weighted gap (share of score shortfall)'), fmt: 'pct', digits: 1,
      items: [...rows].map(c => ({ label: c.name, value: Math.max(0, (100 - c.attainment) * c.share) })).filter(x => x.value > 0).sort((a, b) => b.value - a.value) },
    { kind: 'bars', title: bi('تحقق به تفکیک منظر', 'Attainment by perspective'), fmt: 'pct', digits: 1, max: out.cap, target: { value: 100, label: bi('هدف', 'Target') },
      items: active.map(p => ({ label: PERSPECTIVE_LABEL[p.key].fa + ' / ' + PERSPECTIVE_LABEL[p.key].en, value: p.attainment, status: kpiStatus(p.attainment) })) },
  ]
  const insights: Insight[] = []
  const sorted = [...rows].sort((a, b) => a.attainment - b.attainment)
  const worst = sorted[0], best = sorted[sorted.length - 1]
  insights.push({ level: worst.attainment < 85 ? 'bad' : worst.attainment < 100 ? 'warn' : 'good', text: bi(`ضعیف‌ترین شاخص «${worst.name}» با تحقق ${worst.attainment.toFixed(0)}٪ است.`, `Weakest KPI is "${worst.name}" at ${worst.attainment.toFixed(0)}% attainment.`) })
  if (rows.length > 1) insights.push({ level: 'info', text: bi(`بهترین شاخص «${best.name}» با ${best.attainment.toFixed(0)}٪ است.`, `Best KPI is "${best.name}" at ${best.attainment.toFixed(0)}%.`) })
  const weakP = [...active].sort((a, b) => a.attainment - b.attainment)[0]
  if (active.length > 1) insights.push({ level: weakP.attainment < 85 ? 'warn' : 'info', text: bi(`ضعیف‌ترین منظر «${PERSPECTIVE_LABEL[weakP.key].fa}» با ${weakP.attainment.toFixed(1)}٪ است.`, `Weakest perspective is ${PERSPECTIVE_LABEL[weakP.key].en} at ${weakP.attainment.toFixed(1)}%.`) })
  const missing = perspectives.filter(p => p.count === 0)
  if (missing.length) insights.push({ level: 'warn', text: bi(`کارت امتیازی متوازن نیست؛ منظرهای بدون شاخص: ${missing.map(p => PERSPECTIVE_LABEL[p.key].fa).join('، ')}.`, `Scorecard is not balanced; perspectives without KPIs: ${missing.map(p => PERSPECTIVE_LABEL[p.key].en).join(', ')}.`) })
  const heavy = [...rows].sort((a, b) => b.share - a.share)[0]
  if (heavy.share > 0.3) insights.push({ level: 'warn', text: bi(`شاخص «${heavy.name}» ${(heavy.share * 100).toFixed(0)}٪ وزن کل را دارد؛ تمرکز وزن زیاد است.`, `KPI "${heavy.name}" carries ${(heavy.share * 100).toFixed(0)}% of total weight; weighting is concentrated.`) })
  insights.push({ level: overall >= 95 ? 'good' : overall >= 80 ? 'info' : 'bad', text: bi(overall >= 100 ? 'امتیاز کلی به هدف رسیده است.' : `امتیاز کلی ${overall.toFixed(1)}٪ است و ${(100 - overall).toFixed(1)} نقطه تا هدف فاصله دارد.`, overall >= 100 ? 'The overall score has reached target.' : `Overall score is ${overall.toFixed(1)}%, ${(100 - overall).toFixed(1)} points short of target.`) })
  const result: ModuleResult = {
    kpis, headline: 'overall', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('جدول شاخص‌ها', 'KPI table'), columns: [
        { key: 'n', label: bi('شاخص', 'KPI'), fmt: 'text' }, { key: 'p', label: bi('منظر', 'Perspective'), fmt: 'text' }, { key: 'w', label: bi('وزن نسبی', 'Weight share'), fmt: 'pct', digits: 1 },
        { key: 't', label: bi('هدف', 'Target'), fmt: 'num', digits: 1 }, { key: 'a', label: bi('واقعی', 'Actual'), fmt: 'num', digits: 1 }, { key: 'at', label: bi('تحقق', 'Attainment'), fmt: 'pct', digits: 0 }, { key: 'c', label: bi('سهم در امتیاز', 'Contribution'), fmt: 'num', digits: 1 }],
        rows: rows.map(c => ({ n: c.name, p: PERSPECTIVE_LABEL[c.perspective].fa, w: c.share * 100, t: c.target, a: c.actual, at: { text: c.attainment.toFixed(0) + '%', status: kpiStatus(c.attainment) }, c: c.contribution })),
        note: bi('تحقق شاخص‌های «کمتر بهتر» = هدف ÷ واقعی و برای «بیشتر بهتر» = واقعی ÷ هدف؛ با سقف تعیین‌شده محدود می‌شود.', 'Attainment is actual ÷ target for higher-is-better KPIs and target ÷ actual for lower-is-better, capped at the chosen limit.') },
      { title: bi('منظرها', 'Perspectives'), columns: [{ key: 'p', label: bi('منظر', 'Perspective'), fmt: 'text' }, { key: 'k', label: bi('تعداد شاخص', 'KPIs'), fmt: 'int' }, { key: 'w', label: bi('وزن', 'Weight'), fmt: 'num', digits: 1 }, { key: 'a', label: bi('تحقق', 'Attainment'), fmt: 'pct', digits: 1 }],
        rows: perspectives.map(p => ({ p: PERSPECTIVE_LABEL[p.key].fa + ' / ' + PERSPECTIVE_LABEL[p.key].en, k: p.count, w: p.weight, a: Number.isFinite(p.attainment) ? p.attainment : '—' })) },
    ],
  }
  return { ok: true, result }
}
