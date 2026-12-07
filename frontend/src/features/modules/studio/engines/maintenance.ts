import type { Bi, EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, f, liveRows, r, safeDiv, statusFromScore, statusHigh, statusLow, sum, v } from '../util.ts'

export const CRITICALITY = ['A', 'B', 'C'] as const
export type Criticality = (typeof CRITICALITY)[number]
export const CRIT_WEIGHT: Record<Criticality, number> = { A: 3, B: 2, C: 1 }

export type MaintenanceAssetCalc = {
  name: string; crit: Criticality; rav: number; opHours: number; failures: number; downHours: number; repairHours: number
  pmHours: number; cmHours: number; woDone: number; woSched: number; cost: number; lossPerH: number
  mtbf: number; mttr: number; inherent: number; operational: number; plannedRatio: number; pmCompliance: number
  downCost: number; costPctRav: number
}

export function calculateMaintenance(inputs: Inputs): { errors: Bi[] } | { assets: MaintenanceAssetCalc[]; totals: ReturnType<typeof fleetTotals>; mission: number; months: number } {
  const rows = liveRows(inputs.tables.assets)
  const months = v(inputs.values, 'periodMonths'), mission = v(inputs.values, 'missionHours')
  const errors: Bi[] = []
  if (!(months > 0 && months <= 60)) errors.push(bi('طول دوره باید بین ۱ تا ۶۰ ماه باشد.', 'Period length must be between 1 and 60 months.'))
  if (!(mission > 0)) errors.push(bi('زمان مأموریت باید بزرگ‌تر از صفر باشد.', 'Mission time must be greater than zero.'))
  const names = rows.map(x => x.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام تجهیزات باید یکتا باشد.', 'Asset names must be unique.'))
  rows.forEach(x => {
    const n = x.name.trim()
    if (!(r(x, 'opHours') > 0)) errors.push(bi(`ساعت کارکرد «${n}» باید مثبت باشد.`, `Operating hours of "${n}" must be positive.`))
    const fl = r(x, 'failures')
    if (!Number.isInteger(fl) || fl < 0) errors.push(bi(`تعداد خرابی «${n}» باید عدد صحیح نامنفی باشد.`, `Failure count of "${n}" must be a non-negative integer.`))
    if (r(x, 'repairHours') > r(x, 'downHours')) errors.push(bi(`ساعت تعمیر «${n}» نمی‌تواند از ساعت توقف بیشتر باشد.`, `Repair hours of "${n}" cannot exceed downtime hours.`))
    if (fl === 0 && (r(x, 'downHours') > 0 || r(x, 'repairHours') > 0)) errors.push(bi(`«${n}» خرابی ندارد اما توقف ثبت شده است.`, `"${n}" has no failures but downtime was recorded.`))
    if (r(x, 'woDone') > r(x, 'woSched')) errors.push(bi(`دستور کار انجام‌شده «${n}» از برنامه‌ریزی‌شده بیشتر است.`, `Completed work orders of "${n}" exceed scheduled.`))
    if (!(r(x, 'rav') > 0)) errors.push(bi(`ارزش جایگزینی «${n}» باید مثبت باشد.`, `Replacement value of "${n}" must be positive.`))
    if (!CRITICALITY.includes(x.crit as Criticality)) errors.push(bi(`حساسیت «${n}» نامعتبر است.`, `Criticality of "${n}" is invalid.`))
  })
  if (errors.length) return { errors }
  const assets: MaintenanceAssetCalc[] = rows.map(x => {
    const opHours = r(x, 'opHours'), failures = r(x, 'failures'), downHours = r(x, 'downHours'), repairHours = r(x, 'repairHours')
    const pmHours = r(x, 'pmHours'), cmHours = r(x, 'cmHours'), woDone = r(x, 'woDone'), woSched = r(x, 'woSched')
    const cost = r(x, 'costLabor') + r(x, 'costSpares') + r(x, 'costContract')
    const mtbf = failures > 0 ? opHours / failures : Number.NaN
    const mttr = failures > 0 ? repairHours / failures : 0
    const inherent = failures > 0 ? (mtbf / (mtbf + mttr)) * 100 : 100
    return {
      name: x.name.trim(), crit: x.crit as Criticality, rav: r(x, 'rav'), opHours, failures, downHours, repairHours, pmHours, cmHours, woDone, woSched, cost, lossPerH: r(x, 'lossPerH'),
      mtbf, mttr, inherent, operational: (opHours / (opHours + downHours)) * 100,
      plannedRatio: safeDiv(pmHours, pmHours + cmHours) * 100, pmCompliance: safeDiv(woDone, woSched) * 100,
      downCost: downHours * r(x, 'lossPerH'), costPctRav: ((cost * 12) / months / r(x, 'rav')) * 100,
    }
  })
  return { assets, totals: fleetTotals(assets), mission, months }
}

export function fleetTotals(assets: MaintenanceAssetCalc[]) {
  const op = sum(assets.map(a => a.opHours)), fail = sum(assets.map(a => a.failures)), down = sum(assets.map(a => a.downHours)), repair = sum(assets.map(a => a.repairHours))
  const mtbf = fail > 0 ? op / fail : Number.NaN, mttr = fail > 0 ? repair / fail : 0
  const pm = sum(assets.map(a => a.pmHours)), cm = sum(assets.map(a => a.cmHours))
  const done = sum(assets.map(a => a.woDone)), sched = sum(assets.map(a => a.woSched))
  const cost = sum(assets.map(a => a.cost)), rav = sum(assets.map(a => a.rav))
  const wSum = sum(assets.map(a => CRIT_WEIGHT[a.crit]))
  return {
    op, fail, down, repair, mtbf, mttr, pm, cm, done, sched, cost, rav,
    inherent: fail > 0 ? (mtbf / (mtbf + mttr)) * 100 : 100,
    operational: (op / (op + down)) * 100,
    plannedRatio: safeDiv(pm, pm + cm) * 100, pmCompliance: safeDiv(done, sched) * 100,
    weightedAvailability: sum(assets.map(a => a.inherent * CRIT_WEIGHT[a.crit])) / wSum,
    downCost: sum(assets.map(a => a.downCost)),
  }
}
/** exponential reliability R(t)=exp(-t/MTBF); an asset without failures is treated as R=1 */
export const reliability = (t: number, mtbf: number) => (Number.isFinite(mtbf) && mtbf > 0 ? Math.exp(-t / mtbf) : 1)

export function computeMaintenance(inputs: Inputs): EngineOutput {
  const out = calculateMaintenance(inputs)
  if ('errors' in out) return { ok: false, errors: out.errors }
  const { assets, totals: t, mission, months } = out
  const costPct = ((t.cost * 12) / months / t.rav) * 100
  const aStatus = statusHigh(t.inherent, 95, 90), pStatus = statusHigh(t.plannedRatio, 80, 60), cStatus = statusHigh(t.pmCompliance, 90, 75), rStatus = statusLow(costPct, 3, 5)
  const fleetR = reliability(mission, t.mtbf)
  const kpis: Kpi[] = [
    { key: 'availability', label: bi('دسترس‌پذیری ناوگان تجهیزات', 'Fleet availability'), value: t.inherent, fmt: 'pct', status: aStatus, note: bi('MTBF/(MTBF+MTTR)', 'MTBF/(MTBF+MTTR)') },
    { key: 'weightedAvailability', label: bi('دسترس‌پذیری وزنی حساسیت', 'Criticality-weighted availability'), value: t.weightedAvailability, fmt: 'pct', status: statusHigh(t.weightedAvailability, 95, 90) },
    { key: 'operationalAvailability', label: bi('دسترس‌پذیری عملیاتی', 'Operational availability'), value: t.operational, fmt: 'pct', status: statusHigh(t.operational, 93, 88) },
    { key: 'mtbf', label: bi('MTBF ناوگان', 'Fleet MTBF'), value: t.mtbf, fmt: 'hours', digits: 0, unit: bi('ساعت', 'h'), status: 'neutral' },
    { key: 'mttr', label: bi('MTTR ناوگان', 'Fleet MTTR'), value: t.mttr, fmt: 'hours', digits: 1, unit: bi('ساعت', 'h'), status: 'neutral' },
    { key: 'pmCompliance', label: bi('انطباق نت پیشگیرانه', 'PM compliance'), value: t.pmCompliance, fmt: 'pct', status: cStatus },
    { key: 'plannedRatio', label: bi('سهم کار برنامه‌ریزی‌شده', 'Planned work share'), value: t.plannedRatio, fmt: 'pct', status: pStatus, note: bi('هدف ≥ ۸۰٪', 'Target ≥ 80%') },
    { key: 'costPctRav', label: bi('هزینه نت به ارزش جایگزینی (سالانه)', 'Maintenance cost / RAV (annualised)'), value: costPct, fmt: 'pct', digits: 2, status: rStatus, note: bi('معیار ۲ تا ۳٪', 'Benchmark 2–3%') },
    { key: 'downCost', label: bi('هزینه توقف تولید', 'Downtime cost'), value: t.downCost, fmt: 'money', status: 'neutral' },
    { key: 'reliability', label: bi(`قابلیت اطمینان ${f(mission, 0)} ساعته`, `Reliability over ${f(mission, 0)} h`), value: fleetR * 100, fmt: 'pct', status: statusHigh(fleetR * 100, 90, 70) },
  ]
  const score = Math.round(clamp(0.35 * clamp((t.inherent - 90) * 10, 0, 100) + 0.25 * clamp((t.plannedRatio / 80) * 100, 0, 100) + 0.2 * clamp(t.pmCompliance, 0, 100) + 0.2 * (costPct <= 3 ? 100 : clamp(100 - (costPct - 3) * 20, 0, 100)), 0, 100))
  const byDown = [...assets].sort((a, b) => b.downCost - a.downCost)
  const worst = byDown.filter(a => a.failures > 0).slice(0, 3)
  const grid = Array.from({ length: 11 }, (_, i) => (mission * 2 * i) / 10)
  const visuals: Visual[] = [
    { kind: 'pareto', title: bi('تجهیزات بدکار: هزینه توقف', 'Bad actors: downtime cost'), items: byDown.filter(a => a.downCost > 0).map(a => ({ label: a.name, value: a.downCost })), fmt: 'money' },
    { kind: 'bars', title: bi('دسترس‌پذیری ذاتی هر تجهیز', 'Inherent availability per asset'), fmt: 'pct', digits: 1, target: { value: 95, label: bi('هدف ۹۵٪', 'Target 95%') }, max: 100,
      items: assets.map(a => ({ label: `${a.name} (${a.crit})`, value: a.inherent, status: statusHigh(a.inherent, 95, 90) as Status })) },
    { kind: 'line', title: bi('قابلیت اطمینان در برابر زمان (مدل نمایی)', 'Reliability vs mission time (exponential model)'), x: grid.map(g => f(g, 0)), fmt: 'pct', digits: 0,
      series: [{ name: bi('ناوگان', 'Fleet'), values: grid.map(g => reliability(g, t.mtbf) * 100) }, ...worst.map(a => ({ name: bi(a.name, a.name), values: grid.map(g => reliability(g, a.mtbf) * 100), dashed: true }))],
      subtitle: bi('محور افقی: ساعت', 'Horizontal axis: hours') },
    { kind: 'donut', title: bi('کار برنامه‌ریزی‌شده در برابر اضطراری (ساعت)', 'Planned vs reactive work (hours)'), items: [{ label: 'نت پیشگیرانه / Planned', value: t.pm }, { label: bi('تعمیرات اصلاحی / Reactive', 'تعمیرات اصلاحی / Reactive'), value: t.cm }], fmt: 'pct', centre: { value: f(t.plannedRatio, 0) + '%', label: bi('برنامه‌ریزی‌شده', 'Planned') } },
  ]
  const insights: Insight[] = []
  if (worst[0]) insights.push({ level: 'warn', text: bi(`«${worst[0].name}» بیشترین هزینه توقف را دارد (${Math.round(worst[0].downCost).toLocaleString('en-US')}) و ${f((worst[0].downCost / t.downCost) * 100, 0)}٪ کل هزینه توقف است.`, `"${worst[0].name}" is the top bad actor with ${Math.round(worst[0].downCost).toLocaleString('en-US')} downtime cost (${f((worst[0].downCost / t.downCost) * 100, 0)}% of total).`) })
  if (t.plannedRatio < 80) insights.push({ level: t.plannedRatio < 60 ? 'bad' : 'warn', text: bi(`سهم کار برنامه‌ریزی‌شده ${f(t.plannedRatio, 0)}٪ است و از معیار ۸۰٪ کمتر است؛ برنامه PM و پایش وضعیت تقویت شود.`, `Planned work is ${f(t.plannedRatio, 0)}%, below the 80% best practice; strengthen PM and condition monitoring.`) })
  if (t.pmCompliance < 90) insights.push({ level: t.pmCompliance < 75 ? 'bad' : 'warn', text: bi(`انطباق PM ${f(t.pmCompliance, 0)}٪ است؛ دستورکارهای عقب‌افتاده مرور شود.`, `PM compliance is ${f(t.pmCompliance, 0)}%; review the backlog of overdue work orders.`) })
  if (costPct > 3) insights.push({ level: costPct > 5 ? 'bad' : 'warn', text: bi(`هزینه نت ${f(costPct, 2)}٪ ارزش جایگزینی است (معیار ۲ تا ۳٪).`, `Maintenance spend is ${f(costPct, 2)}% of RAV (benchmark 2–3%).`) })
  else if (costPct < 1.5) insights.push({ level: 'info', text: bi('هزینه نت کمتر از معیار است؛ ریسک کم‌نگهداشت و خرابی‌های آینده بررسی شود.', 'Spend is below benchmark; check for under-maintenance and future failures.') })
  for (const a of assets.filter(a => a.crit === 'A' && a.inherent < 95)) insights.push({ level: 'bad', text: bi(`تجهیز حساس «${a.name}» دسترس‌پذیری ${f(a.inherent, 1)}٪ دارد.`, `Critical asset "${a.name}" has ${f(a.inherent, 1)}% availability.`) })
  if (!insights.length) insights.push({ level: 'good', text: bi('شاخص‌های قابلیت اطمینان در محدودهٔ مطلوب است.', 'Reliability indicators are within target.') })
  const result: ModuleResult = {
    kpis, headline: 'availability', score, status: statusFromScore(score), visuals, insights,
    tables: [{ title: bi('شاخص‌های قابلیت اطمینان هر تجهیز', 'Reliability indicators per asset'), columns: [
      { key: 'a', label: bi('تجهیز', 'Asset'), fmt: 'text' }, { key: 'c', label: bi('حساسیت', 'Crit.'), fmt: 'text', align: 'center' }, { key: 'f', label: bi('خرابی', 'Failures'), fmt: 'int' },
      { key: 'mtbf', label: bi('MTBF', 'MTBF'), fmt: 'hours', digits: 0 }, { key: 'mttr', label: bi('MTTR', 'MTTR'), fmt: 'hours', digits: 1 }, { key: 'av', label: bi('دسترس‌پذیری', 'Availability'), fmt: 'pct' },
      { key: 'pm', label: bi('انطباق PM', 'PM compl.'), fmt: 'pct', digits: 0 }, { key: 'pl', label: bi('برنامه‌ریزی‌شده', 'Planned'), fmt: 'pct', digits: 0 }, { key: 'cp', label: bi('هزینه/RAV', 'Cost/RAV'), fmt: 'pct', digits: 2 }, { key: 'dc', label: bi('هزینه توقف', 'Downtime cost'), fmt: 'money' }],
      rows: assets.map(a => ({ a: a.name, c: a.crit, f: a.failures, mtbf: a.mtbf, mttr: a.mttr, av: { text: f(a.inherent, 1) + '%', status: statusHigh(a.inherent, 95, 90) as Status }, pm: a.pmCompliance, pl: a.plannedRatio, cp: a.costPctRav, dc: a.downCost })),
      note: bi('هزینه/RAV سالانه‌سازی شده است؛ تجهیز بدون خرابی دسترس‌پذیری ۱۰۰٪ دارد.', 'Cost/RAV is annualised; an asset without failures has 100% availability.') }],
  }
  return { ok: true, result }
}
