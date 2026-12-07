import type { EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, liveRows, mean, r, safeDiv, statusFromScore, statusHigh, sum, v } from '../util.ts'

export type MarketProductCalc = {
  name: string; price: number; cost: number; volume: number; capacity: number; market: number; elasticity: number; growth: number
  revenue: number; contribution: number; marginPct: number; unitMargin: number
  share: number; competitorAvg: number; priceIndex: number
  scenarioPrice: number; scenarioVolume: number; scenarioRevenue: number; scenarioContribution: number; scenarioDelta: number
  utilisation: number
}
export type MixRow = { name: string; unitMargin: number; allocated: number; demandCap: number; capacity: number; contribution: number }

export function calculateMarket(inputs: Inputs) {
  const products = liveRows(inputs.tables.products)
  const comps = liveRows(inputs.tables.competitors)
  const totalCapacity = v(inputs.values, 'totalCapacity'), maxShare = v(inputs.values, 'maxShare'), priceChange = v(inputs.values, 'priceChange')
  const errors = []
  const names = products.map(p => p.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام محصولات باید یکتا باشد.', 'Product names must be unique.'))
  for (const c of comps) if (!names.includes(c.product)) errors.push(bi('یک ردیف رقیب به محصول نامعتبر اشاره می‌کند.', 'A competitor row refers to an unknown product.'))
  for (const p of products) if (r(p, 'volume') > r(p, 'capacity')) errors.push(bi(`حجم فروش «${p.name}» از ظرفیت آن بیشتر است.`, `Volume of "${p.name}" exceeds its capacity.`))
  if (priceChange <= -100) errors.push(bi('تغییر قیمت باید بیشتر از ‎−۱۰۰٪ باشد.', 'Price change must be above −100%.'))
  if (errors.length) return { errors }
  if (sum(products.map(p => r(p, 'volume'))) <= 0) return { errors: [bi('مجموع حجم فروش باید بزرگ‌تر از صفر باشد.', 'Total volume must be greater than zero.')] }
  const calcs: MarketProductCalc[] = products.map(p => {
    const name = p.name.trim(), price = r(p, 'price'), cost = r(p, 'cost'), volume = r(p, 'volume'), capacity = r(p, 'capacity'), market = r(p, 'market'), elasticity = r(p, 'elasticity')
    const cp = comps.filter(c => c.product === name).map(c => r(c, 'price'))
    const competitorAvg = cp.length ? mean(cp) : Number.NaN
    const scenarioPrice = price * (1 + priceChange / 100)
    const scenarioVolume = Math.min(capacity, Math.max(0, volume * (1 + (elasticity * priceChange) / 100)))
    const contribution = (price - cost) * volume
    const scenarioContribution = (scenarioPrice - cost) * scenarioVolume
    return {
      name, price, cost, volume, capacity, market, elasticity, growth: r(p, 'growth'), revenue: price * volume, contribution, unitMargin: price - cost,
      marginPct: safeDiv(price - cost, price) * 100, share: safeDiv(volume, market) * 100, competitorAvg, priceIndex: safeDiv(price, competitorAvg) * 100,
      scenarioPrice, scenarioVolume, scenarioRevenue: scenarioPrice * scenarioVolume, scenarioContribution, scenarioDelta: scenarioContribution - contribution,
      utilisation: safeDiv(volume, capacity) * 100,
    }
  })
  // constrained mix: greedy by unit contribution, demand cap = min(capacity, market x max share)
  const order = [...calcs].sort((a, b) => b.unitMargin - a.unitMargin)
  let left = totalCapacity
  const mix: MixRow[] = order.map(c => {
    const demandCap = Math.min(c.capacity, (c.market * maxShare) / 100)
    const allocated = c.unitMargin > 0 ? Math.max(0, Math.min(demandCap, left)) : 0
    left -= allocated
    return { name: c.name, unitMargin: c.unitMargin, allocated, demandCap, capacity: c.capacity, contribution: allocated * c.unitMargin }
  })
  return { calcs, mix, totals: { totalCapacity, maxShare, priceChange, unusedCapacity: left } }
}

export function computeMarket(inputs: Inputs): EngineOutput {
  const out = calculateMarket(inputs)
  if ('errors' in out && out.errors) return { ok: false, errors: out.errors }
  const { calcs, mix, totals } = out as { calcs: MarketProductCalc[]; mix: MixRow[]; totals: { totalCapacity: number; maxShare: number; priceChange: number; unusedCapacity: number } }
  const revenue = sum(calcs.map(c => c.revenue)), contribution = sum(calcs.map(c => c.contribution))
  const cm = safeDiv(contribution, revenue) * 100
  const totalVol = sum(calcs.map(c => c.volume))
  const wIndex = (() => { const withComp = calcs.filter(c => Number.isFinite(c.priceIndex)); const w = sum(withComp.map(c => c.revenue)); return w > 0 ? sum(withComp.map(c => c.priceIndex * c.revenue)) / w : Number.NaN })()
  const avgShare = sum(calcs.map(c => c.share * c.revenue)) / revenue
  const scenarioDelta = sum(calcs.map(c => c.scenarioDelta))
  const optimalContribution = sum(mix.map(m => m.contribution))
  const uplift = optimalContribution - contribution
  const mStatus = statusHigh(cm, 15, 6)
  const kpis: Kpi[] = [
    { key: 'cm', label: bi('حاشیه مشارکت پرتفوی', 'Portfolio contribution margin'), value: cm, fmt: 'pct', status: mStatus },
    { key: 'revenue', label: bi('درآمد فروش', 'Revenue'), value: revenue, fmt: 'money', status: 'neutral' },
    { key: 'contribution', label: bi('حاشیه مشارکت کل', 'Total contribution'), value: contribution, fmt: 'money', status: contribution > 0 ? 'good' : 'bad' },
    { key: 'priceIndex', label: bi('شاخص قیمت نسبت به رقبا', 'Price index vs competitors'), value: wIndex, fmt: 'index', digits: 1, status: Number.isFinite(wIndex) ? (wIndex >= 98 && wIndex <= 108 ? 'good' : 'warn') : 'neutral', note: bi('۱۰۰ = میانگین قیمت رقبا', '100 = competitor average') },
    { key: 'share', label: bi('سهم بازار (موزون با درآمد)', 'Market share (revenue-weighted)'), value: avgShare, fmt: 'pct', status: statusHigh(avgShare, 15, 5) },
    { key: 'scenario', label: bi('اثر سناریوی قیمت بر حاشیه مشارکت', 'Price scenario effect on contribution'), value: scenarioDelta, fmt: 'money', status: scenarioDelta >= 0 ? 'good' : 'warn', note: bi(`تغییر قیمت ${totals.priceChange}٪`, `Price change ${totals.priceChange}%`) },
    { key: 'mixUplift', label: bi('پتانسیل بهینه‌سازی ترکیب تولید', 'Product-mix uplift potential'), value: uplift, fmt: 'money', status: uplift <= 0.02 * Math.abs(contribution) ? 'good' : 'warn' },
    { key: 'volume', label: bi('حجم فروش', 'Sales volume'), value: totalVol, fmt: 'num', digits: 0, unit: bi('تن', 't'), status: 'neutral' },
  ]
  const score = Math.round(clamp(0.5 * clamp(cm * 4, 0, 100) + 0.3 * clamp(avgShare * 4, 0, 100) + 0.2 * clamp(Number.isFinite(wIndex) ? 100 - Math.abs(wIndex - 103) * 4 : 60, 0, 100), 0, 100))
  const sg = (x: number): Status => (x >= 15 ? 'good' : x >= 6 ? 'warn' : 'bad')
  const visuals: Visual[] = [
    { kind: 'bars', title: bi('حاشیه مشارکت هر محصول', 'Contribution by product'), fmt: 'money', items: calcs.map(c => ({ label: c.name, value: c.contribution, status: sg(c.marginPct) })) },
    { kind: 'bars', title: bi('حاشیه مشارکت درصدی', 'Contribution margin %'), fmt: 'pct', digits: 1, items: calcs.map(c => ({ label: c.name, value: c.marginPct, status: sg(c.marginPct) })) },
    { kind: 'scatter', title: bi('ماتریس رشد–سهم (BCG)', 'Growth–share matrix (BCG)'), xLabel: bi('سهم بازار ٪', 'Market share %'), yLabel: bi('رشد بازار ٪', 'Market growth %'), xFmt: 'pct', yFmt: 'pct',
      points: calcs.map(c => ({ label: c.name, x: c.share, y: c.growth, size: c.revenue, status: (c.share >= 15 && c.growth >= 5 ? 'good' : c.share < 15 && c.growth >= 5 ? 'warn' : c.share >= 15 ? 'neutral' : 'bad') as Status })) },
    { kind: 'bars', title: bi('ترکیب بهینه تولید (تن)', 'Optimal product mix (t)'), fmt: 'num', digits: 0, items: mix.map(m => ({ label: m.name, value: m.allocated, status: 'accent' as const })) },
  ]
  const insights: Insight[] = []
  for (const c of calcs.filter(c => c.marginPct < 0)) insights.push({ level: 'bad', text: bi(`محصول «${c.name}» زیر بهای مستقیم فروخته می‌شود.`, `Product "${c.name}" sells below direct cost.`) })
  for (const c of calcs.filter(c => Number.isFinite(c.priceIndex) && c.priceIndex < 95)) insights.push({ level: 'warn', text: bi(`قیمت «${c.name}» ${(100 - c.priceIndex).toFixed(1)}٪ زیر میانگین رقبا است؛ فرصت اصلاح قیمت.`, `"${c.name}" is priced ${(100 - c.priceIndex).toFixed(1)}% below competitors; room to raise price.`) })
  for (const c of calcs.filter(c => Number.isFinite(c.priceIndex) && c.priceIndex > 110)) insights.push({ level: 'warn', text: bi(`قیمت «${c.name}» بیش از ۱۰٪ بالاتر از رقبا است؛ ریسک از دست رفتن سهم.`, `"${c.name}" is priced over 10% above competitors; share-loss risk.`) })
  if (uplift > 0.02 * Math.abs(contribution)) insights.push({ level: 'info', text: bi(`با ترکیب بهینه تولید، حاشیه مشارکت تا ${Math.round(uplift).toLocaleString('en-US')} افزایش می‌یابد.`, `An optimal mix could add ${Math.round(uplift).toLocaleString('en-US')} of contribution.`) })
  if (totals.unusedCapacity > 0.01) insights.push({ level: 'info', text: bi(`پس از تخصیص، ${Math.round(totals.unusedCapacity).toLocaleString('en-US')} تن ظرفیت بدون تقاضای مجاز باقی می‌ماند.`, `${Math.round(totals.unusedCapacity).toLocaleString('en-US')} t of capacity is left without permitted demand.`) })
  if (insights.length === 0) insights.push({ level: 'good', text: bi('قیمت‌گذاری و ترکیب محصول در محدودهٔ مطلوب است.', 'Pricing and mix are within the healthy range.') })
  const result: ModuleResult = {
    kpis, headline: 'cm', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('سودآوری و موقعیت بازار', 'Profitability & market position'), columns: [
        { key: 'p', label: bi('محصول', 'Product'), fmt: 'text' }, { key: 'v', label: bi('حجم', 'Volume'), fmt: 'num', digits: 0 }, { key: 'rev', label: bi('درآمد', 'Revenue'), fmt: 'money' }, { key: 'cm', label: bi('حاشیه مشارکت', 'Contribution'), fmt: 'money' },
        { key: 'mg', label: bi('حاشیه ٪', 'Margin %'), fmt: 'pct' }, { key: 'sh', label: bi('سهم بازار', 'Share'), fmt: 'pct' }, { key: 'pi', label: bi('شاخص قیمت', 'Price index'), fmt: 'index', digits: 1 }, { key: 'u', label: bi('بهره‌برداری ظرفیت', 'Capacity use'), fmt: 'pct' }],
        rows: calcs.map(c => ({ p: c.name, v: c.volume, rev: c.revenue, cm: c.contribution, mg: c.marginPct, sh: c.share, pi: c.priceIndex, u: c.utilisation })) },
      { title: bi('سناریوی تغییر قیمت (کشش قیمتی)', 'Price scenario (elasticity)'), columns: [
        { key: 'p', label: bi('محصول', 'Product'), fmt: 'text' }, { key: 'e', label: bi('کشش', 'Elasticity'), fmt: 'ratio' }, { key: 'np', label: bi('قیمت جدید', 'New price'), fmt: 'money' }, { key: 'nv', label: bi('حجم جدید', 'New volume'), fmt: 'num', digits: 0 }, { key: 'nr', label: bi('درآمد جدید', 'New revenue'), fmt: 'money' }, { key: 'd', label: bi('تغییر حاشیه مشارکت', 'Δ contribution'), fmt: 'money' }],
        rows: calcs.map(c => ({ p: c.name, e: c.elasticity, np: c.scenarioPrice, nv: c.scenarioVolume, nr: c.scenarioRevenue, d: { text: Math.round(c.scenarioDelta).toLocaleString('en-US'), status: (c.scenarioDelta >= 0 ? 'good' : 'bad') as Status } })),
        note: bi('حجم جدید = حجم × (۱ + کشش × تغییر قیمت) و حداکثر تا ظرفیت.', 'New volume = volume × (1 + elasticity × price change), capped at capacity.') },
      { title: bi('ترکیب بهینهٔ تولید (حریصانه بر اساس حاشیه هر تن)', 'Optimal mix (greedy by unit contribution)'), columns: [
        { key: 'p', label: bi('محصول', 'Product'), fmt: 'text' }, { key: 'um', label: bi('حاشیه هر تن', 'Unit margin'), fmt: 'money' }, { key: 'dc', label: bi('سقف تقاضا', 'Demand cap'), fmt: 'num', digits: 0 }, { key: 'a', label: bi('تخصیص', 'Allocated'), fmt: 'num', digits: 0 }, { key: 'c', label: bi('حاشیه مشارکت', 'Contribution'), fmt: 'money' }],
        rows: mix.map(m => ({ p: m.name, um: m.unitMargin, dc: m.demandCap, a: m.allocated, c: m.contribution })) },
    ],
  }
  return { ok: true, result }
}
