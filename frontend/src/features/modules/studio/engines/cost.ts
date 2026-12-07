import type { EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, liveRows, r, safeDiv, statusHigh, statusFromScore, sum, v } from '../util.ts'

export const COST_CATEGORIES = ['material', 'energy', 'labor', 'maintenance', 'other'] as const
export type CostCategory = (typeof COST_CATEGORIES)[number]
export const CATEGORY_LABEL: Record<CostCategory, { fa: string; en: string }> = {
  material: { fa: 'مواد اولیه', en: 'Raw materials' },
  energy: { fa: 'انرژی', en: 'Energy' },
  labor: { fa: 'نیروی انسانی مستقیم', en: 'Direct labour' },
  maintenance: { fa: 'تعمیرات و مصرفی', en: 'Maintenance & consumables' },
  other: { fa: 'سایر مستقیم', en: 'Other direct' },
}

export type CostProductCalc = {
  name: string; volAct: number; volPlan: number; priceAct: number; pricePlan: number
  stdCostPerT: number; actCostPerT: number; revenue: number; directCost: number; contribution: number
  overhead: number; profit: number; margin: number
  byCat: Record<CostCategory, { std: number; act: number; usage: number; rate: number }>
}

export function calculateCost(inputs: Inputs) {
  const products = liveRows(inputs.tables.products)
  const lines = liveRows(inputs.tables.lines)
  const ohBudget = v(inputs.values, 'overheadBudget'), ohActual = v(inputs.values, 'overheadActual')
  const errors = []
  const names = products.map(p => p.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام محصولات باید یکتا باشد.', 'Product names must be unique.'))
  for (const line of lines) if (!names.includes(line.product)) errors.push(bi('یک ردیف هزینه به محصول نامعتبر اشاره می‌کند.', 'A cost line refers to an unknown product.'))
  if (errors.length) return { errors }
  const totalVol = sum(products.map(p => r(p, 'volAct')))
  if (totalVol <= 0) return { errors: [bi('مجموع حجم تولید/فروش واقعی باید بزرگ‌تر از صفر باشد.', 'Total actual volume must be greater than zero.')] }
  const calcs: CostProductCalc[] = products.map(p => {
    const name = p.name.trim()
    const byCat = Object.fromEntries(COST_CATEGORIES.map(c => [c, { std: 0, act: 0, usage: 0, rate: 0 }])) as CostProductCalc['byCat']
    for (const line of lines.filter(l => l.product === name)) {
      const cat = line.category as CostCategory, qs = r(line, 'qtyStd'), rs = r(line, 'rateStd'), qa = r(line, 'qtyAct'), ra = r(line, 'rateAct')
      byCat[cat].std += qs * rs; byCat[cat].act += qa * ra
      byCat[cat].usage += (qa - qs) * rs; byCat[cat].rate += (ra - rs) * qa
    }
    const volAct = r(p, 'volAct'), volPlan = r(p, 'volPlan'), priceAct = r(p, 'priceAct'), pricePlan = r(p, 'pricePlan')
    const std = sum(COST_CATEGORIES.map(c => byCat[c].std)), act = sum(COST_CATEGORIES.map(c => byCat[c].act))
    const revenue = priceAct * volAct, directCost = act * volAct
    const overhead = ohActual * (volAct / totalVol)
    return { name, volAct, volPlan, priceAct, pricePlan, stdCostPerT: std, actCostPerT: act, revenue, directCost, contribution: revenue - directCost, overhead, profit: revenue - directCost - overhead, margin: safeDiv(revenue - directCost - overhead, revenue) * 100, byCat }
  })
  const planProfit = sum(calcs.map(c => (c.pricePlan - c.stdCostPerT) * c.volPlan)) - ohBudget
  const actualProfit = sum(calcs.map(c => c.profit))
  const volumeVar = sum(calcs.map(c => (c.pricePlan - c.stdCostPerT) * (c.volAct - c.volPlan)))
  const priceVar = sum(calcs.map(c => (c.priceAct - c.pricePlan) * c.volAct))
  const usageVar = -sum(calcs.map(c => sum(COST_CATEGORIES.map(k => c.byCat[k].usage)) * c.volAct))
  const rateVar = -sum(calcs.map(c => sum(COST_CATEGORIES.map(k => c.byCat[k].rate)) * c.volAct))
  const overheadVar = -(ohActual - ohBudget)
  const catVar = COST_CATEGORIES.map(k => ({ cat: k, usage: -sum(calcs.map(c => c.byCat[k].usage * c.volAct)), rate: -sum(calcs.map(c => c.byCat[k].rate * c.volAct)), act: sum(calcs.map(c => c.byCat[k].act * c.volAct)), std: sum(calcs.map(c => c.byCat[k].std * c.volAct)) }))
  return { calcs, totals: { planProfit, actualProfit, volumeVar, priceVar, usageVar, rateVar, overheadVar, revenue: sum(calcs.map(c => c.revenue)), directCost: sum(calcs.map(c => c.directCost)), overhead: ohActual, ohBudget, totalVol, catVar } }
}

export function computeCost(inputs: Inputs): EngineOutput {
  const out = calculateCost(inputs)
  if ('errors' in out && out.errors) return { ok: false, errors: out.errors }
  const { calcs, totals: t } = out as Required<Pick<ReturnType<typeof calculateCost>, 'calcs' | 'totals'>> & { calcs: CostProductCalc[]; totals: NonNullable<ReturnType<typeof calculateCost> extends infer X ? X extends { totals: infer T } ? T : never : never> }
  const margin = safeDiv(t.actualProfit, t.revenue) * 100
  const stdDirect = sum(calcs.map(c => c.stdCostPerT * c.volAct))
  const costDeviation = safeDiv(t.directCost - stdDirect, stdDirect) * 100
  const contribution = t.revenue - t.directCost
  const cmPerT = contribution / t.totalVol
  const breakEvenVol = cmPerT > 0 ? t.overhead / cmPerT : Number.NaN
  const safety = Number.isFinite(breakEvenVol) ? (1 - breakEvenVol / t.totalVol) * 100 : Number.NaN
  const avgCost = (t.directCost + t.overhead) / t.totalVol
  const mStatus = statusHigh(margin, 12, 4), dStatus: Status = costDeviation <= 2 ? 'good' : costDeviation <= 6 ? 'warn' : 'bad'
  const sStatus = statusHigh(safety, 25, 10)
  const kpis: Kpi[] = [
    { key: 'profit', label: bi('سود عملیاتی دوره', 'Operating profit'), value: t.actualProfit, fmt: 'money', status: t.actualProfit > 0 ? mStatus : 'bad', note: bi(`برنامه: ${Math.round(t.planProfit).toLocaleString('en-US')}`, `Plan: ${Math.round(t.planProfit).toLocaleString('en-US')}`) },
    { key: 'margin', label: bi('حاشیه سود عملیاتی', 'Operating margin'), value: margin, fmt: 'pct', status: mStatus },
    { key: 'avgCost', label: bi('بهای تمام‌شدهٔ هر تن (با سربار)', 'Full cost per tonne'), value: avgCost, fmt: 'money', status: 'neutral' },
    { key: 'costDev', label: bi('انحراف بهای مستقیم از استاندارد', 'Direct-cost deviation vs standard'), value: costDeviation, fmt: 'pct', status: dStatus },
    { key: 'cm', label: bi('حاشیه مشارکت هر تن', 'Contribution per tonne'), value: cmPerT, fmt: 'money', status: cmPerT > 0 ? 'good' : 'bad' },
    { key: 'be', label: bi('حجم سربه‌سر', 'Break-even volume'), value: breakEvenVol, fmt: 'num', digits: 0, unit: bi('تن', 't'), status: sStatus },
    { key: 'safety', label: bi('حاشیه ایمنی', 'Margin of safety'), value: safety, fmt: 'pct', status: sStatus },
    { key: 'gap', label: bi('اختلاف سود با برنامه', 'Profit vs plan'), value: t.actualProfit - t.planProfit, fmt: 'money', status: t.actualProfit >= t.planProfit ? 'good' : 'warn' },
  ]
  const score = Math.round(clamp(0.45 * clamp(margin * 5, 0, 100) + 0.3 * clamp(100 - Math.max(0, costDeviation) * 8, 0, 100) + 0.25 * clamp(Number.isFinite(safety) ? safety * 3 : 0, 0, 100), 0, 100))
  const bridge = [
    { label: 'سود برنامه / Plan', value: t.planProfit, type: 'total' as const },
    { label: 'حجم / Volume', value: t.volumeVar, type: 'delta' as const },
    { label: 'قیمت / Price', value: t.priceVar, type: 'delta' as const },
    { label: 'مصرف / Usage', value: t.usageVar, type: 'delta' as const },
    { label: 'نرخ / Rate', value: t.rateVar, type: 'delta' as const },
    { label: 'سربار / Overhead', value: t.overheadVar, type: 'delta' as const },
    { label: 'سود واقعی / Actual', value: t.actualProfit, type: 'total' as const },
  ]
  const structure = COST_CATEGORIES.map(k => ({ k, v: sum(calcs.map(c => c.byCat[k].act * c.volAct)) })).filter(x => x.v > 0)
  const visuals: Visual[] = [
    { kind: 'waterfall', title: bi('پل سود: برنامه تا واقعی', 'Profit bridge: plan to actual'), items: bridge, fmt: 'money', subtitle: bi('اثر حجم، قیمت، مصرف مواد، نرخ و سربار', 'Volume, price, usage, rate and overhead effects') },
    { kind: 'donut', title: bi('ساختار بهای تمام‌شده', 'Cost structure'), items: [...structure.map(x => ({ label: CATEGORY_LABEL[x.k].fa + ' / ' + CATEGORY_LABEL[x.k].en, value: x.v })), { label: 'سربار / Overhead', value: t.overhead }], fmt: 'pct' },
    { kind: 'bars', title: bi('حاشیه سود محصولات', 'Product margin'), fmt: 'pct', digits: 1, items: calcs.map(c => ({ label: c.name, value: c.margin, status: (c.margin >= 12 ? 'good' : c.margin >= 4 ? 'warn' : 'bad') as Status })) },
    { kind: 'bars', title: bi('انحراف هزینه هر گروه (منفی = نامطلوب)', 'Cost-category variance (negative = adverse)'), fmt: 'money', items: t.catVar.map(c => ({ label: CATEGORY_LABEL[c.cat].fa + ' / ' + CATEGORY_LABEL[c.cat].en, value: c.usage + c.rate, status: (c.usage + c.rate >= 0 ? 'good' : 'bad') as Status })) },
  ]
  const insights: Insight[] = []
  const worst = [...t.catVar].sort((a, b) => a.usage + a.rate - (b.usage + b.rate))[0]
  if (worst && worst.usage + worst.rate < 0) insights.push({ level: 'warn', text: bi(`بیشترین انحراف نامطلوب مربوط به «${CATEGORY_LABEL[worst.cat].fa}» است؛ سهم مصرف ${Math.round(worst.usage).toLocaleString('en-US')} و سهم نرخ ${Math.round(worst.rate).toLocaleString('en-US')}.`, `Largest adverse variance is ${CATEGORY_LABEL[worst.cat].en}: usage ${Math.round(worst.usage).toLocaleString('en-US')}, rate ${Math.round(worst.rate).toLocaleString('en-US')}.`) })
  for (const c of calcs.filter(c => c.margin < 0)) insights.push({ level: 'bad', text: bi(`محصول «${c.name}» پس از سربار زیان‌ده است؛ قیمت یا ساختار هزینه بازنگری شود.`, `Product "${c.name}" loses money after overhead; review price or cost structure.`) })
  if (t.priceVar < 0) insights.push({ level: 'warn', text: bi('قیمت محقق‌شده کمتر از قیمت برنامه است؛ سیاست تخفیف و ترکیب مشتریان بررسی شود.', 'Realised price is below plan; review discounting and customer mix.') })
  if (Number.isFinite(safety)) insights.push({ level: safety < 10 ? 'bad' : safety < 25 ? 'warn' : 'good', text: bi(`حاشیه ایمنی ${safety.toFixed(1)}٪ است؛ کاهش حجم بیش از این مقدار سود را صفر می‌کند.`, `Margin of safety is ${safety.toFixed(1)}%: a volume drop larger than this wipes out profit.`) })
  if (insights.length === 0) insights.push({ level: 'good', text: bi('انحراف قابل‌توجهی دیده نشد.', 'No material variances detected.') })
  const result: ModuleResult = {
    kpis, headline: 'profit', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('سودآوری محصول', 'Product profitability'), columns: [
        { key: 'p', label: bi('محصول', 'Product'), fmt: 'text' }, { key: 'v', label: bi('حجم', 'Volume'), fmt: 'num', digits: 0 }, { key: 'rev', label: bi('درآمد', 'Revenue'), fmt: 'money' }, { key: 'dc', label: bi('بهای مستقیم', 'Direct cost'), fmt: 'money' },
        { key: 'cm', label: bi('حاشیه مشارکت', 'Contribution'), fmt: 'money' }, { key: 'oh', label: bi('سربار تسهیمی', 'Overhead'), fmt: 'money' }, { key: 'pr', label: bi('سود', 'Profit'), fmt: 'money' }, { key: 'mg', label: bi('حاشیه', 'Margin'), fmt: 'pct' }],
        rows: calcs.map(c => ({ p: c.name, v: c.volAct, rev: c.revenue, dc: c.directCost, cm: c.contribution, oh: c.overhead, pr: { text: Math.round(c.profit).toLocaleString('en-US'), status: (c.profit >= 0 ? 'good' : 'bad') as Status }, mg: c.margin })) },
      { title: bi('تحلیل انحراف هزینه (مصرف و نرخ)', 'Cost variance analysis (usage & rate)'), columns: [
        { key: 'c', label: bi('گروه هزینه', 'Category'), fmt: 'text' }, { key: 's', label: bi('استاندارد', 'Standard'), fmt: 'money' }, { key: 'a', label: bi('واقعی', 'Actual'), fmt: 'money' }, { key: 'u', label: bi('انحراف مصرف', 'Usage var.'), fmt: 'money' }, { key: 'r', label: bi('انحراف نرخ', 'Rate var.'), fmt: 'money' }],
        rows: t.catVar.map(c => ({ c: CATEGORY_LABEL[c.cat].fa + ' / ' + CATEGORY_LABEL[c.cat].en, s: c.std, a: c.act, u: c.usage, r: c.rate })),
        note: bi('انحراف مثبت = مطلوب (سود را افزایش می‌دهد).', 'Positive variance = favourable (raises profit).') },
    ],
  }
  return { ok: true, result }
}
