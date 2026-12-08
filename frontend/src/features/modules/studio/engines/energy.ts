import type { Bi, EngineOutput, Inputs, Insight, Kpi, ModuleResult, Visual } from '../types.ts'
import { bi, clamp, liveRows, npv, payback, r, statusFromScore, statusHigh, statusLow, sum, v } from '../util.ts'

const both = (b: Bi) => b.fa + ' / ' + b.en

export type CarrierCalc = { name: string; unit: string; quantity: number; gjPerUnit: number; price: number; gj: number; cost: number; share: number; intensity: number }
export type MeasureCalc = { name: string; carrier: string; capex: number; savingQty: number; life: number; savingGj: number; savingCost: number; payback: number; npv: number; pi: number; secDelta: number }

export function calculateEnergy(inputs: Inputs): { errors: Bi[] } | {
  carriers: CarrierCalc[]; measures: MeasureCalc[]; production: number; totalGj: number; totalCost: number; sec: number
  baseSec: number; enpi: number; improvement: number; secAfter: number; programmeCapex: number; programmeGj: number; programmeSaving: number; programmeNpv: number; programmePayback: number
  rate: number; targetSec: number; benchSec: number
} {
  const cRows = liveRows(inputs.tables.carriers), mRows = liveRows(inputs.tables.measures)
  const production = v(inputs.values, 'production'), baseProd = v(inputs.values, 'baseProduction'), baseEnergy = v(inputs.values, 'baseEnergy')
  const rate = v(inputs.values, 'discountRate') / 100, targetSec = v(inputs.values, 'targetSec'), benchSec = v(inputs.values, 'benchSec')
  const errors: Bi[] = []
  if (!(production > 0)) errors.push(bi('تولید سالانه باید مثبت باشد.', 'Annual production must be positive.'))
  if (!(baseProd > 0) || !(baseEnergy > 0)) errors.push(bi('تولید و انرژی سال پایه باید مثبت باشد.', 'Baseline production and energy must be positive.'))
  const names = cRows.map(x => x.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام حامل‌های انرژی باید یکتا باشد.', 'Energy carrier names must be unique.'))
  for (const m of mRows) {
    if (!names.includes(m.carrier)) errors.push(bi(`اقدام «${m.name.trim()}» به حامل انرژی نامعتبر اشاره می‌کند.`, `Measure "${m.name.trim()}" refers to an unknown carrier.`))
  }
  if (errors.length) return { errors }
  for (const c of cRows) if (!(r(c, 'gjPerUnit') > 0)) errors.push(bi(`ارزش حرارتی «${c.name.trim()}» باید مثبت باشد.`, `Energy content of "${c.name.trim()}" must be positive.`))
  const carriers: CarrierCalc[] = cRows.map(c => {
    const quantity = r(c, 'quantity'), gjPerUnit = r(c, 'gjPerUnit'), price = r(c, 'price')
    return { name: c.name.trim(), unit: (c.unit ?? '').trim(), quantity, gjPerUnit, price, gj: quantity * gjPerUnit, cost: quantity * price, share: 0, intensity: quantity * gjPerUnit / production }
  })
  const totalGj = sum(carriers.map(c => c.gj)), totalCost = sum(carriers.map(c => c.cost))
  if (!(totalGj > 0)) errors.push(bi('جمع مصرف انرژی باید مثبت باشد.', 'Total energy use must be positive.'))
  for (const c of carriers) c.share = c.gj / totalGj
  const measures: MeasureCalc[] = []
  for (const m of mRows) {
    const car = carriers.find(c => c.name === m.carrier)
    if (!car) continue
    const savingQty = r(m, 'savingQty'), capex = r(m, 'capex'), life = Math.round(r(m, 'life'))
    if (savingQty > car.quantity) { errors.push(bi(`صرفه‌جویی «${m.name.trim()}» از مصرف کل «${car.name}» بیشتر است.`, `Saving of "${m.name.trim()}" exceeds total use of "${car.name}".`)); continue }
    const savingCost = savingQty * car.price
    const flows = [-capex, ...Array.from({ length: life }, () => savingCost)]
    const n = npv(rate, flows)
    measures.push({ name: m.name.trim(), carrier: car.name, capex, savingQty, life, savingGj: savingQty * car.gjPerUnit, savingCost, payback: savingCost > 0 ? capex / savingCost : Number.NaN, npv: n, pi: capex > 0 ? n / capex : Number.NaN, secDelta: savingQty * car.gjPerUnit / production })
  }
  const names2 = mRows.map(x => x.name.trim())
  if (new Set(names2).size !== names2.length) errors.push(bi('نام اقدام‌ها باید یکتا باشد.', 'Measure names must be unique.'))
  const perCarrier = (n: string) => sum(measures.filter(m => m.carrier === n).map(m => m.savingQty))
  for (const c of carriers) if (perCarrier(c.name) > c.quantity) errors.push(bi(`جمع صرفه‌جویی‌های «${c.name}» از مصرف آن بیشتر است.`, `Combined savings on "${c.name}" exceed its use.`))
  if (errors.length) return { errors }
  const sec = totalGj / production, baseSec = baseEnergy / baseProd
  const programmeGj = sum(measures.map(m => m.savingGj)), programmeCapex = sum(measures.map(m => m.capex)), programmeSaving = sum(measures.map(m => m.savingCost))
  const flowsAll = Array.from({ length: Math.max(0, ...measures.map(m => m.life)) + 1 }, (_, t) => t === 0 ? -programmeCapex : sum(measures.filter(m => t <= m.life).map(m => m.savingCost)))
  return { carriers, measures, production, totalGj, totalCost, sec, baseSec, enpi: sec / baseSec, improvement: (1 - sec / baseSec) * 100, secAfter: (totalGj - programmeGj) / production,
    programmeCapex, programmeGj, programmeSaving, programmeNpv: sum(measures.map(m => m.npv)), programmePayback: programmeSaving > 0 ? payback(flowsAll) : Number.NaN, rate, targetSec, benchSec }
}

export function computeEnergy(inputs: Inputs): EngineOutput {
  const out = calculateEnergy(inputs)
  if ('errors' in out) return { ok: false, errors: out.errors }
  const { carriers, measures, sec, baseSec, enpi, improvement, secAfter, targetSec, benchSec } = out
  const secStatus = statusLow(sec, targetSec, targetSec * 1.1)
  const kpis: Kpi[] = [
    { key: 'sec', label: bi('مصرف ویژه انرژی (SEC)', 'Specific energy consumption (SEC)'), value: sec, fmt: 'ratio', digits: 2, unit: bi('گیگاژول/تن', 'GJ/t'), status: secStatus, note: bi(`هدف ${targetSec} و بهترین عملکرد ${benchSec}`, `Target ${targetSec}, best practice ${benchSec}`) },
    { key: 'enpi', label: bi('شاخص عملکرد انرژی (EnPI = SEC ÷ پایه)', 'Energy performance indicator (EnPI = SEC ÷ baseline)'), value: enpi, fmt: 'ratio', digits: 3, status: statusLow(enpi, 0.95, 1), note: bi('کمتر از ۱ یعنی بهبود نسبت به سال پایه', 'Below 1 means improvement vs baseline') },
    { key: 'improvement', label: bi('بهبود نسبت به سال پایه', 'Improvement vs baseline'), value: improvement, fmt: 'pct', digits: 1, status: statusHigh(improvement, 5, 0) },
    { key: 'totalEnergy', label: bi('کل انرژی مصرفی', 'Total energy use'), value: out.totalGj, fmt: 'num', digits: 0, unit: bi('گیگاژول', 'GJ'), status: 'neutral' },
    { key: 'energyCost', label: bi('هزینه سالانه انرژی', 'Annual energy cost'), value: out.totalCost, fmt: 'money', status: 'neutral' },
    { key: 'secAfter', label: bi('SEC پس از اجرای اقدام‌ها', 'SEC after measures'), value: secAfter, fmt: 'ratio', digits: 2, unit: bi('گیگاژول/تن', 'GJ/t'), status: statusLow(secAfter, targetSec, targetSec * 1.1) },
    { key: 'programmeNpv', label: bi('ارزش فعلی خالص برنامه', 'Programme NPV'), value: out.programmeNpv, fmt: 'money', status: out.programmeNpv > 0 ? 'good' : 'bad' },
    { key: 'programmePayback', label: bi('بازگشت سرمایه برنامه', 'Programme payback'), value: Number.isFinite(out.programmePayback) ? out.programmePayback : 0, fmt: 'num', digits: 1, unit: bi('سال', 'yr'), status: Number.isFinite(out.programmePayback) ? statusLow(out.programmePayback, 3, 6) : 'neutral' },
  ]
  const score = Math.round(clamp(benchSec / sec * 100, 0, 100))
  const byNpv = [...measures].sort((a, b) => b.npv - a.npv)
  let run = sec
  const wf: { label: string; value: number; type: 'total' | 'delta' }[] = [{ label: 'SEC فعلی / Current', value: sec, type: 'total' }]
  for (const m of byNpv) wf.push({ label: m.name, value: -m.secDelta, type: 'delta' }), (run -= m.secDelta)
  wf.push({ label: 'SEC پس از اقدام‌ها / After', value: run, type: 'total' })
  const visuals: Visual[] = [
    { kind: 'gauge', title: bi('SEC نسبت به محدوده هدف', 'SEC vs target range'), value: sec, min: 0, max: Math.max(benchSec, baseSec, sec, targetSec) * 1.5, bands: [{ to: targetSec, status: 'good' }, { to: targetSec * 1.1, status: 'warn' }, { to: Math.max(benchSec, baseSec, sec, targetSec) * 1.5, status: 'bad' }], fmt: 'ratio', digits: 2, caption: bi('گیگاژول بر تن؛ کمتر بهتر است', 'GJ per tonne; lower is better') },
    { kind: 'donut', title: bi('سهم حامل‌های انرژی', 'Energy carrier mix'), fmt: 'num', digits: 0, items: carriers.map(c => ({ label: c.name, value: c.gj })), centre: { value: sec.toFixed(2), label: bi('GJ/t', 'GJ/t') } },
    { kind: 'bars', title: bi('SEC: پایه، فعلی، پس از اقدام‌ها، هدف و بهترین', 'SEC: baseline, current, after measures, target, best practice'), fmt: 'ratio', digits: 2,
      items: [{ label: 'سال پایه / Baseline', value: baseSec, status: 'neutral' }, { label: 'فعلی / Current', value: sec, status: secStatus }, { label: 'پس از اقدام‌ها / After', value: secAfter, status: statusLow(secAfter, targetSec, targetSec * 1.1) }, { label: 'هدف / Target', value: targetSec, status: 'accent' }, { label: 'بهترین عملکرد / Best practice', value: benchSec, status: 'accent' }] },
    { kind: 'waterfall', title: bi('آبشار کاهش SEC با اقدام‌ها', 'SEC reduction waterfall'), fmt: 'ratio', digits: 2, items: wf },
    { kind: 'bars', title: bi('ارزش فعلی خالص هر اقدام', 'NPV per measure'), fmt: 'money', items: byNpv.map(m => ({ label: m.name, value: m.npv, status: m.npv > 0 ? 'good' : 'bad' })) },
    { kind: 'scatter', title: bi('بازگشت سرمایه در برابر ارزش فعلی (اندازه = صرفه‌جویی انرژی)', 'Payback vs NPV (size = energy saved)'), xLabel: bi('بازگشت (سال)', 'Payback (yr)'), yLabel: bi('NPV', 'NPV'), xFmt: 'num', yFmt: 'money',
      points: measures.filter(m => Number.isFinite(m.payback)).map(m => ({ label: m.name, x: m.payback, y: m.npv, size: m.savingGj, status: m.npv > 0 ? 'good' as const : 'bad' as const })) },
  ].filter(x => x.kind !== 'scatter' || ('points' in x && Array.isArray(x.points) && x.points.length > 0)) as Visual[]
  const insights: Insight[] = []
  const topC = [...carriers].sort((a, b) => b.gj - a.gj)[0]
  insights.push({ level: 'info', text: bi(`بزرگ‌ترین حامل «${topC.name}» با ${(topC.share * 100).toFixed(0)}٪ کل انرژی است.`, `Largest carrier is "${topC.name}" at ${(topC.share * 100).toFixed(0)}% of total energy.`) })
  insights.push({ level: sec <= targetSec ? 'good' : sec <= targetSec * 1.1 ? 'warn' : 'bad', text: bi(sec <= targetSec ? `SEC ${sec.toFixed(2)} به هدف ${targetSec} رسیده است.` : `SEC ${sec.toFixed(2)} گیگاژول بر تن است و ${(sec - targetSec).toFixed(2)} بالاتر از هدف ${targetSec} قرار دارد.`, sec <= targetSec ? `SEC of ${sec.toFixed(2)} meets the ${targetSec} target.` : `SEC is ${sec.toFixed(2)} GJ/t, ${(sec - targetSec).toFixed(2)} above the ${targetSec} target.`) })
  insights.push({ level: improvement > 0 ? 'good' : 'bad', text: bi(improvement > 0 ? `EnPI برابر ${enpi.toFixed(3)}: ${improvement.toFixed(1)}٪ بهبود نسبت به سال پایه.` : `EnPI برابر ${enpi.toFixed(3)}: مصرف ویژه نسبت به سال پایه بدتر شده است.`, improvement > 0 ? `EnPI ${enpi.toFixed(3)}: ${improvement.toFixed(1)}% better than baseline.` : `EnPI ${enpi.toFixed(3)}: specific consumption has worsened vs baseline.`) })
  const good = byNpv.filter(m => m.npv > 0), bad = byNpv.filter(m => m.npv <= 0)
  if (good.length) insights.push({ level: 'good', text: bi(`${good.length} اقدام ارزش فعلی مثبت دارند؛ بهترین «${good[0].name}» با بازگشت ${f1(good[0].payback)} سال.`, `${good.length} measures have positive NPV; best is "${good[0].name}" with ${f1(good[0].payback)} yr payback.`) })
  if (bad.length) insights.push({ level: 'warn', text: bi(`${bad.length} اقدام در نرخ تنزیل ${(out.rate * 100).toFixed(0)}٪ اقتصادی نیست: ${bad.map(m => m.name).join('، ')}.`, `${bad.length} measures are uneconomic at ${(out.rate * 100).toFixed(0)}% discount rate: ${bad.map(m => m.name).join(', ')}.`) })
  if (secAfter > targetSec) insights.push({ level: 'warn', text: bi(`حتی با همهٔ اقدام‌ها SEC ${secAfter.toFixed(2)} از هدف بالاتر می‌ماند؛ اقدام‌های بیشتری لازم است.`, `Even with all measures SEC stays at ${secAfter.toFixed(2)}, above target; more measures are needed.`) })
  const result: ModuleResult = {
    kpis, headline: 'sec', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('حامل‌های انرژی', 'Energy carriers'), columns: [
        { key: 'n', label: bi('حامل', 'Carrier'), fmt: 'text' }, { key: 'u', label: bi('واحد', 'Unit'), fmt: 'text' }, { key: 'q', label: bi('مقدار سالانه', 'Annual quantity'), fmt: 'num', digits: 0 }, { key: 'gj', label: bi('گیگاژول', 'GJ'), fmt: 'num', digits: 0 },
        { key: 's', label: bi('سهم', 'Share'), fmt: 'pct', digits: 1 }, { key: 'i', label: bi('شدت (GJ/t)', 'Intensity (GJ/t)'), fmt: 'ratio', digits: 2 }, { key: 'c', label: bi('هزینه', 'Cost'), fmt: 'money' }],
        rows: [...carriers.map(c => ({ n: c.name, u: c.unit, q: c.quantity, gj: c.gj, s: c.share * 100, i: c.intensity, c: c.cost })), { n: 'Σ', u: '', q: '', gj: out.totalGj, s: 100, i: sec, c: out.totalCost }] },
      { title: bi('اقدام‌های صرفه‌جویی', 'Saving measures'), columns: [
        { key: 'n', label: bi('اقدام', 'Measure'), fmt: 'text' }, { key: 'k', label: bi('سرمایه‌گذاری', 'Capex'), fmt: 'money' }, { key: 'g', label: bi('صرفه‌جویی (GJ)', 'Saving (GJ)'), fmt: 'num', digits: 0 }, { key: 's', label: bi('صرفه‌جویی سالانه', 'Annual saving'), fmt: 'money' },
        { key: 'p', label: bi('بازگشت (سال)', 'Payback (yr)'), fmt: 'num', digits: 1 }, { key: 'v', label: bi('NPV', 'NPV'), fmt: 'money' }, { key: 'pi', label: bi('شاخص سودآوری', 'Profitability idx'), fmt: 'ratio', digits: 2 }],
        rows: byNpv.map(m => ({ n: m.name, k: m.capex, g: m.savingGj, s: m.savingCost, p: Number.isFinite(m.payback) ? m.payback : '—', v: { text: Math.round(m.npv).toLocaleString('en-US'), status: m.npv > 0 ? 'good' as const : 'bad' as const }, pi: Number.isFinite(m.pi) ? m.pi : '—' })),
        note: bi('NPV با جریان سالانهٔ ثابت صرفه‌جویی در طول عمر اقدام و نرخ تنزیل ورودی محاسبه می‌شود.', 'NPV uses a flat annual saving over the measure life at the entered discount rate.') },
    ],
  }
  return { ok: true, result }
}
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '—')
void both
