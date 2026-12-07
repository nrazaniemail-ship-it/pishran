import type { Bi, EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, liveRows, r, safeDiv, statusFromScore, statusHigh, sum, v } from '../util.ts'

export const WORLD_CLASS_OEE = 85
export const TIME_LOSSES = ['breakdown', 'setup', 'minorStops'] as const
export const LOSS_INPUT_CATEGORIES = ['breakdown', 'setup', 'minorStops', 'startupRejects'] as const
export const SIX_LOSSES = ['breakdown', 'setup', 'minorStops', 'reducedSpeed', 'startupRejects', 'productionRejects'] as const
export type SixLoss = (typeof SIX_LOSSES)[number]
export const LOSS_LABEL: Record<SixLoss, Bi> = {
  breakdown: bi('توقف خرابی تجهیز', 'Equipment breakdown'),
  setup: bi('تعویض و راه‌اندازی', 'Setup & changeover'),
  minorStops: bi('توقف‌های کوتاه', 'Minor stops'),
  reducedSpeed: bi('کاهش سرعت', 'Reduced speed'),
  startupRejects: bi('ضایعات راه‌اندازی', 'Startup rejects'),
  productionRejects: bi('ضایعات تولید', 'Production rejects'),
}
const both = (b: Bi) => b.fa + ' / ' + b.en

export type OeeLineCalc = {
  name: string; planned: number; operating: number; fullSpeedHours: number; valuableHours: number
  losses: Record<SixLoss, number>; total: number; good: number
  availability: number; performance: number; quality: number; oee: number; teep: number
}

/** All losses are expressed in hours of planned production time so that planned = Σ losses + valuable time. */
export function calculateOee(inputs: Inputs): { errors: Bi[] } | { lines: OeeLineCalc[]; plant: OeeLineCalc; calendar: number } {
  const lines = liveRows(inputs.tables.lines)
  const lossRows = liveRows(inputs.tables.losses)
  const calendar = v(inputs.values, 'calendarHours')
  const errors: Bi[] = []
  const names = lines.map(l => l.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام خطوط باید یکتا باشد.', 'Line names must be unique.'))
  for (const row of lossRows) if (!names.includes(row.line)) errors.push(bi('یک ردیف تلفات به خط نامعتبر اشاره می‌کند.', 'A loss row refers to an unknown line.'))
  if (!(calendar > 0)) errors.push(bi('ساعات تقویمی باید بزرگ‌تر از صفر باشد.', 'Calendar hours must be greater than zero.'))
  if (errors.length) return { errors }
  const calcs: OeeLineCalc[] = []
  for (const l of lines) {
    const name = l.name.trim()
    const planned = r(l, 'planned'), ideal = r(l, 'ideal'), total = r(l, 'total'), good = r(l, 'good')
    const sumCat = (cat: string) => sum(lossRows.filter(x => x.line === name && x.category === cat).map(x => r(x, 'value')))
    const breakdown = sumCat('breakdown'), setup = sumCat('setup'), minor = sumCat('minorStops'), startupQty = sumCat('startupRejects')
    if (planned > calendar) errors.push(bi(`زمان برنامه‌ریزی‌شدهٔ «${name}» از ساعات تقویمی بیشتر است.`, `Planned time of "${name}" exceeds calendar hours.`))
    if (!(ideal > 0)) errors.push(bi(`زمان سیکل ایده‌آل «${name}» باید مثبت باشد.`, `Ideal cycle time of "${name}" must be positive.`))
    if (good > total) errors.push(bi(`تولید سالم «${name}» از کل تولید بیشتر است.`, `Good count of "${name}" exceeds total count.`))
    const operating = planned - breakdown - setup
    if (operating <= 0) { errors.push(bi(`توقفات «${name}» کل زمان برنامه‌ریزی‌شده را مصرف کرده است.`, `Downtime of "${name}" consumes all planned time.`)); continue }
    const rejects = total - good
    if (startupQty > rejects + 1e-9) { errors.push(bi(`ضایعات راه‌اندازی «${name}» از کل ضایعات (کل − سالم) بیشتر است.`, `Startup rejects of "${name}" exceed total rejects (total − good).`)); continue }
    const fullSpeedHours = ideal * total / 60
    const reducedSpeed = operating - minor - fullSpeedHours
    if (reducedSpeed < -1e-9) { errors.push(bi(`تولید «${name}» با سیکل ایده‌آل در زمان کارکرد ممکن نیست (کل تولید بیش از ظرفیت).`, `Output of "${name}" is not achievable at the ideal cycle in the operating time (count exceeds capacity).`)); continue }
    const startupHours = ideal * startupQty / 60
    const productionHours = ideal * (rejects - startupQty) / 60
    const valuableHours = ideal * good / 60
    const availability = operating / planned, performance = fullSpeedHours / operating, quality = safeDiv(good, total)
    calcs.push({ name, planned, operating, fullSpeedHours, valuableHours,
      losses: { breakdown, setup, minorStops: minor, reducedSpeed: Math.max(0, reducedSpeed), startupRejects: startupHours, productionRejects: productionHours },
      total, good, availability, performance, quality, oee: valuableHours / planned, teep: valuableHours / calendar })
  }
  if (errors.length) return { errors }
  const P = sum(calcs.map(c => c.planned)), O = sum(calcs.map(c => c.operating)), F = sum(calcs.map(c => c.fullSpeedHours)), V = sum(calcs.map(c => c.valuableHours))
  const T = sum(calcs.map(c => c.total)), G = sum(calcs.map(c => c.good))
  const losses = Object.fromEntries(SIX_LOSSES.map(k => [k, sum(calcs.map(c => c.losses[k]))])) as Record<SixLoss, number>
  const plant: OeeLineCalc = { name: 'plant', planned: P, operating: O, fullSpeedHours: F, valuableHours: V, losses, total: T, good: G,
    availability: O / P, performance: F / O, quality: safeDiv(G, T), oee: V / P, teep: V / (calendar * calcs.length) }
  return { lines: calcs, plant, calendar }
}

export function computeOee(inputs: Inputs): EngineOutput {
  const out = calculateOee(inputs)
  if ('errors' in out) return { ok: false, errors: out.errors }
  const { lines, plant } = out
  const oee = plant.oee * 100, a = plant.availability * 100, p = plant.performance * 100, q = plant.quality * 100, teep = plant.teep * 100
  const lossHours = sum(SIX_LOSSES.map(k => plant.losses[k]))
  const oeeStatus: Status = statusHigh(oee, 80, 60)
  const kpis: Kpi[] = [
    { key: 'oee', label: bi('اثربخشی کلی تجهیزات (OEE)', 'Overall equipment effectiveness (OEE)'), value: oee, fmt: 'pct', status: oeeStatus, note: bi(`کلاس جهانی: ${WORLD_CLASS_OEE}٪`, `World class: ${WORLD_CLASS_OEE}%`) },
    { key: 'availability', label: bi('دسترس‌پذیری', 'Availability'), value: a, fmt: 'pct', status: statusHigh(a, 90, 80) },
    { key: 'performance', label: bi('کارایی (سرعت)', 'Performance'), value: p, fmt: 'pct', status: statusHigh(p, 95, 85) },
    { key: 'quality', label: bi('کیفیت (نرخ سالم)', 'Quality'), value: q, fmt: 'pct', status: statusHigh(q, 99, 95) },
    { key: 'teep', label: bi('TEEP (بهره‌وری کل ظرفیت تقویمی)', 'TEEP (total effective equipment performance)'), value: teep, fmt: 'pct', status: statusHigh(teep, 70, 50) },
    { key: 'gap', label: bi('فاصله تا کلاس جهانی', 'Gap to world class'), value: oee - WORLD_CLASS_OEE, fmt: 'pct', status: oee >= WORLD_CLASS_OEE ? 'good' : oee >= 70 ? 'warn' : 'bad' },
    { key: 'valuable', label: bi('زمان کاملاً مولد', 'Fully productive time'), value: plant.valuableHours, fmt: 'hours', digits: 0, unit: bi('ساعت', 'h'), status: 'neutral' },
    { key: 'lossHours', label: bi('جمع زمان تلف‌شده', 'Total lost time'), value: lossHours, fmt: 'hours', digits: 0, unit: bi('ساعت', 'h'), status: 'neutral' },
  ]
  const score = Math.round(clamp(oee / WORLD_CLASS_OEE * 100, 0, 100))
  const order = [...SIX_LOSSES].sort((x, y) => plant.losses[y] - plant.losses[x])
  const visuals: Visual[] = [
    { kind: 'gauge', title: bi('OEE کارخانه', 'Plant OEE'), value: oee, min: 0, max: 100, bands: [{ to: 60, status: 'bad' }, { to: 80, status: 'warn' }, { to: 100, status: 'good' }], fmt: 'pct', caption: bi('هدف کلاس جهانی ۸۵٪', 'World-class target 85%') },
    { kind: 'waterfall', title: bi('آبشار تلفات: زمان برنامه‌ریزی‌شده تا زمان مولد', 'Loss waterfall: planned time to productive time'), fmt: 'hours', digits: 0,
      items: [{ label: 'زمان برنامه‌ریزی / Planned', value: plant.planned, type: 'total' }, ...SIX_LOSSES.map(k => ({ label: both(LOSS_LABEL[k]), value: -plant.losses[k], type: 'delta' as const })), { label: bi('زمان مولد / Productive', 'زمان مولد / Productive'), value: plant.valuableHours, type: 'total' }] },
    { kind: 'pareto', title: bi('پارتوی شش زیان بزرگ', 'Six big losses Pareto'), fmt: 'hours', digits: 0, items: order.map(k => ({ label: both(LOSS_LABEL[k]), value: plant.losses[k] })) },
    { kind: 'bars', title: bi('OEE هر خط در برابر هدف', 'OEE per line vs target'), fmt: 'pct', digits: 1, target: { value: WORLD_CLASS_OEE, label: bi('کلاس جهانی', 'World class') }, max: 100,
      items: lines.map(c => ({ label: c.name, value: c.oee * 100, status: statusHigh(c.oee * 100, 80, 60) })) },
    { kind: 'bars', title: bi('دسترس‌پذیری، کارایی و کیفیت', 'Availability, performance and quality'), fmt: 'pct', digits: 1, max: 100,
      items: [{ label: bi('دسترس‌پذیری / Availability', 'دسترس‌پذیری / Availability'), value: a, status: statusHigh(a, 90, 80) }, { label: 'کارایی / Performance', value: p, status: statusHigh(p, 95, 85) }, { label: bi('کیفیت / Quality', 'کیفیت / Quality'), value: q, status: statusHigh(q, 99, 95) }] },
  ]
  const insights: Insight[] = []
  const top = order[0]
  if (plant.losses[top] > 0) insights.push({ level: 'warn', text: bi(`بزرگ‌ترین زیان «${LOSS_LABEL[top].fa}» با ${plant.losses[top].toFixed(0)} ساعت (${(plant.losses[top] / lossHours * 100).toFixed(0)}٪ کل تلفات) است؛ اولویت بهبود همین‌جاست.`, `Largest loss is ${LOSS_LABEL[top].en}: ${plant.losses[top].toFixed(0)} h (${(plant.losses[top] / lossHours * 100).toFixed(0)}% of all losses) — start improvement here.`) })
  const worst = [...lines].sort((x, y) => x.oee - y.oee)[0]
  if (lines.length > 1) insights.push({ level: worst.oee * 100 < 60 ? 'bad' : 'warn', text: bi(`ضعیف‌ترین خط «${worst.name}» با OEE ${(worst.oee * 100).toFixed(1)}٪ است.`, `Weakest line is "${worst.name}" with OEE ${(worst.oee * 100).toFixed(1)}%.`) })
  const factors = [{ k: 'availability', v: a, fa: 'دسترس‌پذیری', en: 'availability' }, { k: 'performance', v: p, fa: 'کارایی', en: 'performance' }, { k: 'quality', v: q, fa: 'کیفیت', en: 'quality' }].sort((x, y) => x.v - y.v)[0]
  insights.push({ level: factors.v < 90 ? 'warn' : 'info', text: bi(`ضعیف‌ترین مؤلفه ${factors.fa} (${factors.v.toFixed(1)}٪) است.`, `The weakest factor is ${factors.en} (${factors.v.toFixed(1)}%).`) })
  insights.push({ level: oee >= WORLD_CLASS_OEE ? 'good' : oee >= 60 ? 'info' : 'bad', text: bi(oee >= WORLD_CLASS_OEE ? 'OEE در سطح کلاس جهانی است.' : `OEE ${(WORLD_CLASS_OEE - oee).toFixed(1)} نقطه درصد تا کلاس جهانی فاصله دارد؛ TEEP ${teep.toFixed(1)}٪ نشان می‌دهد چه بخشی از زمان تقویمی اصلاً برنامه‌ریزی نشده است.`, oee >= WORLD_CLASS_OEE ? 'OEE is at world-class level.' : `OEE is ${(WORLD_CLASS_OEE - oee).toFixed(1)} points below world class; TEEP of ${teep.toFixed(1)}% shows how much calendar time is not scheduled at all.`) })
  const result: ModuleResult = {
    kpis, headline: 'oee', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('OEE به تفکیک خط', 'OEE by line'), columns: [
        { key: 'n', label: bi('خط', 'Line'), fmt: 'text' }, { key: 'pl', label: bi('زمان برنامه‌ریزی', 'Planned h'), fmt: 'hours', digits: 0 }, { key: 'a', label: bi('دسترس‌پذیری', 'Availability'), fmt: 'pct' }, { key: 'p', label: bi('کارایی', 'Performance'), fmt: 'pct' },
        { key: 'q', label: bi('کیفیت', 'Quality'), fmt: 'pct' }, { key: 'o', label: bi('OEE', 'OEE'), fmt: 'pct' }, { key: 't', label: bi('TEEP', 'TEEP'), fmt: 'pct' }],
        rows: lines.map(c => ({ n: c.name, pl: c.planned, a: c.availability * 100, p: c.performance * 100, q: c.quality * 100, o: { text: (c.oee * 100).toFixed(1) + '%', status: statusHigh(c.oee * 100, 80, 60) }, t: c.teep * 100 })) },
      { title: bi('شش زیان بزرگ به ساعت', 'Six big losses in hours'), columns: [{ key: 'n', label: bi('خط', 'Line'), fmt: 'text' }, ...SIX_LOSSES.map(k => ({ key: k, label: LOSS_LABEL[k], fmt: 'hours' as const, digits: 1 }))],
        rows: [...lines.map(c => ({ n: c.name, ...c.losses })), { n: 'Σ', ...plant.losses }],
        note: bi('کاهش سرعت و ضایعات تولید باقی‌ماندهٔ محاسبه‌شده‌اند: سرعت = زمان کارکرد − توقف‌های کوتاه − زمان با سیکل ایده‌آل.', 'Reduced speed and production rejects are residuals: speed = operating time − minor stops − time at ideal cycle.') },
    ],
  }
  return { ok: true, result }
}
