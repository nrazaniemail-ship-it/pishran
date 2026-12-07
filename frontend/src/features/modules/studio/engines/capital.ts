import type { Bi, EngineOutput, Inputs, Insight, Kpi, ModuleResult, Status, Visual } from '../types.ts'
import { bi, clamp, irr, liveRows, npv, payback, r, safeDiv, statusFromScore, statusHigh, sum, v } from '../util.ts'

export const FLOW_YEARS = 6
export const FLOW_KEYS = ['cf1', 'cf2', 'cf3', 'cf4', 'cf5', 'cf6'] as const
const both = (b: Bi) => b.fa + ' / ' + b.en

export type CapitalProject = {
  name: string; bac: number; pv: number; ev: number; ac: number
  cpi: number; spi: number; cv: number; sv: number; eac: number; etc: number; vac: number; tcpi: number; percentComplete: number
  capex: number; flows: number[]; npv: number; irr: number; pi: number; payback: number
}
export type CapitalRank = { name: string; rank: number; pi: number; npv: number; capex: number; funded: boolean; reason: 'funded' | 'budget' | 'negative' }
export type CapitalCalc = {
  projects: CapitalProject[]; rate: number; budget: number
  totals: { bac: number; pv: number; ev: number; ac: number; cpi: number; spi: number; eac: number; etc: number; vac: number; cv: number; sv: number; tcpi: number }
  fin: { capex: number; npv: number; irr: number; pi: number; payback: number; flows: number[] }
  ranking: CapitalRank[]
  funded: { capex: number; npv: number; pi: number; count: number }
}

export function calculateCapital(inputs: Inputs): { errors: Bi[] } | CapitalCalc {
  const evmRows = liveRows(inputs.tables.evm)
  const invRows = liveRows(inputs.tables.invest)
  const rate = v(inputs.values, 'discountRate') / 100
  const budget = v(inputs.values, 'budget')
  const errors: Bi[] = []
  const names = evmRows.map(p => p.name.trim())
  if (new Set(names).size !== names.length) errors.push(bi('نام پروژه‌ها باید یکتا باشد.', 'Project names must be unique.'))
  if (!(rate > -0.5)) errors.push(bi('نرخ تنزیل نامعتبر است.', 'Discount rate is invalid.'))
  if (!(budget > 0)) errors.push(bi('سقف بودجه سرمایه‌ای باید مثبت باشد.', 'Capital budget must be positive.'))
  for (const row of invRows) if (!names.includes(row.project)) errors.push(bi('یک ردیف سرمایه‌گذاری به پروژه نامعتبر اشاره می‌کند.', 'An investment row refers to an unknown project.'))
  for (const n of names) {
    const c = invRows.filter(x => x.project === n).length
    if (c !== 1) errors.push(bi(`برای پروژه «${n}» باید دقیقاً یک ردیف سرمایه‌گذاری وجود داشته باشد.`, `Project "${n}" needs exactly one investment row.`))
  }
  if (errors.length) return { errors }
  const projects: CapitalProject[] = []
  for (const p of evmRows) {
    const name = p.name.trim()
    const bac = r(p, 'bac'), pv = r(p, 'pv'), ev = r(p, 'ev'), ac = r(p, 'ac')
    if (!(bac > 0)) errors.push(bi(`بودجه کل «${name}» باید مثبت باشد.`, `BAC of "${name}" must be positive.`))
    if (!(ac > 0)) errors.push(bi(`هزینه واقعی «${name}» باید مثبت باشد.`, `Actual cost of "${name}" must be positive.`))
    if (!(pv > 0)) errors.push(bi(`ارزش برنامه‌ای «${name}» باید مثبت باشد.`, `Planned value of "${name}" must be positive.`))
    if (ev > bac + 1e-9) errors.push(bi(`ارزش کسب‌شدهٔ «${name}» از بودجه کل بیشتر است.`, `Earned value of "${name}" exceeds BAC.`))
    if (pv > bac + 1e-9) errors.push(bi(`ارزش برنامه‌ای «${name}» از بودجه کل بیشتر است.`, `Planned value of "${name}" exceeds BAC.`))
    const inv = invRows.find(x => x.project === name)!
    const capex = r(inv, 'capex')
    if (!(capex > 0)) errors.push(bi(`سرمایه‌گذاری اولیهٔ «${name}» باید مثبت باشد.`, `Initial investment of "${name}" must be positive.`))
    if (errors.length) continue
    const cpi = ev / ac, spi = ev / pv
    const eac = bac / cpi
    const flows = [-capex, ...FLOW_KEYS.map(k => r(inv, k))]
    projects.push({ name, bac, pv, ev, ac, cpi, spi, cv: ev - ac, sv: ev - pv, eac, etc: eac - ac, vac: bac - eac,
      tcpi: safeDiv(bac - ev, bac - ac), percentComplete: ev / bac * 100,
      capex, flows, npv: npv(rate, flows), irr: irr(flows), pi: (npv(rate, flows) + capex) / capex, payback: payback(flows) })
  }
  if (errors.length) return { errors }
  const T = { bac: sum(projects.map(p => p.bac)), pv: sum(projects.map(p => p.pv)), ev: sum(projects.map(p => p.ev)), ac: sum(projects.map(p => p.ac)) }
  const cpi = T.ev / T.ac, spi = T.ev / T.pv, eac = sum(projects.map(p => p.eac))
  const totals = { ...T, cpi, spi, eac, etc: eac - T.ac, vac: T.bac - eac, cv: T.ev - T.ac, sv: T.ev - T.pv, tcpi: safeDiv(T.bac - T.ev, T.bac - T.ac) }
  const flows = Array.from({ length: FLOW_YEARS + 1 }, (_, t) => sum(projects.map(p => p.flows[t])))
  const capex = sum(projects.map(p => p.capex)), pnpv = npv(rate, flows)
  const fin = { capex, npv: pnpv, irr: irr(flows), pi: (pnpv + capex) / capex, payback: payback(flows), flows }
  const sorted = [...projects].sort((a, b) => b.pi - a.pi)
  let used = 0
  const ranking: CapitalRank[] = sorted.map((p, i) => {
    let reason: CapitalRank['reason'] = 'funded'
    if (p.npv <= 0) reason = 'negative'
    else if (used + p.capex > budget + 1e-9) reason = 'budget'
    if (reason === 'funded') used += p.capex
    return { name: p.name, rank: i + 1, pi: p.pi, npv: p.npv, capex: p.capex, funded: reason === 'funded', reason }
  })
  const fp = ranking.filter(x => x.funded)
  const fCapex = sum(fp.map(x => x.capex)), fNpv = sum(fp.map(x => x.npv))
  return { projects, rate, budget, totals, fin, ranking, funded: { capex: fCapex, npv: fNpv, pi: fCapex > 0 ? (fNpv + fCapex) / fCapex : Number.NaN, count: fp.length } }
}

export function computeCapital(inputs: Inputs): EngineOutput {
  const out = calculateCapital(inputs)
  if ('errors' in out) return { ok: false, errors: out.errors }
  const { projects, totals: t, fin, ranking, funded, budget, rate } = out
  const cpiStatus = statusHigh(t.cpi, 1, 0.9), spiStatus = statusHigh(t.spi, 1, 0.9)
  const piStatus = statusHigh(fin.pi, 1.2, 1)
  const irrPct = fin.irr * 100
  const kpis: Kpi[] = [
    { key: 'cpi', label: bi('شاخص عملکرد هزینه سبد (CPI)', 'Portfolio cost performance index (CPI)'), value: t.cpi, fmt: 'ratio', digits: 2, status: cpiStatus, note: bi('بالاتر از ۱ یعنی صرفه‌جویی در هزینه', 'Above 1 means under cost') },
    { key: 'spi', label: bi('شاخص عملکرد زمان‌بندی (SPI)', 'Schedule performance index (SPI)'), value: t.spi, fmt: 'ratio', digits: 2, status: spiStatus },
    { key: 'eac', label: bi('برآورد هزینه در زمان اتمام (EAC)', 'Estimate at completion (EAC)'), value: t.eac, fmt: 'money', digits: 0, unit: bi('میلیارد ریال', 'B IRR'), status: statusHigh(t.bac / t.eac, 1, 0.9), note: bi('EAC = BAC ÷ CPI', 'EAC = BAC ÷ CPI') },
    { key: 'etc', label: bi('برآورد هزینه تا اتمام (ETC)', 'Estimate to complete (ETC)'), value: t.etc, fmt: 'money', digits: 0, unit: bi('میلیارد ریال', 'B IRR'), status: 'neutral' },
    { key: 'vac', label: bi('انحراف در زمان اتمام (VAC)', 'Variance at completion (VAC)'), value: t.vac, fmt: 'money', digits: 0, unit: bi('میلیارد ریال', 'B IRR'), status: t.vac >= 0 ? 'good' : t.vac > -0.05 * t.bac ? 'warn' : 'bad' },
    { key: 'npv', label: bi('خالص ارزش فعلی سبد (NPV)', 'Portfolio NPV'), value: fin.npv, fmt: 'money', digits: 0, unit: bi('میلیارد ریال', 'B IRR'), status: fin.npv > 0 ? 'good' : 'bad', note: bi(`نرخ تنزیل ${(rate * 100).toFixed(1)}٪`, `Discount rate ${(rate * 100).toFixed(1)}%`) },
    { key: 'irr', label: bi('نرخ بازده داخلی سبد (IRR)', 'Portfolio IRR'), value: irrPct, fmt: 'pct', status: Number.isFinite(irrPct) ? (fin.irr > rate + 0.05 ? 'good' : fin.irr > rate ? 'warn' : 'bad') : 'neutral' },
    { key: 'pi', label: bi('شاخص سودآوری سبد (PI)', 'Portfolio profitability index (PI)'), value: fin.pi, fmt: 'ratio', digits: 2, status: piStatus },
    { key: 'funded', label: bi('NPV پروژه‌های تأمین‌مالی‌شده', 'NPV of funded projects'), value: funded.npv, fmt: 'money', digits: 0, unit: bi('میلیارد ریال', 'B IRR'), status: 'neutral', note: bi(`${funded.count} پروژه در سقف بودجه`, `${funded.count} projects within budget`) },
  ]
  const cpiScore = clamp((t.cpi - 0.7) / 0.35 * 100, 0, 100), spiScore = clamp((t.spi - 0.7) / 0.35 * 100, 0, 100)
  const piScore = clamp((fin.pi - 0.8) / 0.8 * 100, 0, 100)
  const score = Math.round(0.4 * cpiScore + 0.25 * spiScore + 0.35 * piScore)
  const cumU: number[] = [], cumD: number[] = []
  fin.flows.reduce((acc, cf, i) => { const n = acc + cf; cumU.push(n); return n }, 0)
  fin.flows.reduce((acc, cf, i) => { const n = acc + cf / (1 + rate) ** i; cumD.push(n); return n }, 0)
  const visuals: Visual[] = [
    { kind: 'gauge', title: bi('CPI سبد پروژه‌ها', 'Portfolio CPI'), value: t.cpi, min: 0.5, max: 1.5, bands: [{ to: 0.9, status: 'bad' }, { to: 1, status: 'warn' }, { to: 1.5, status: 'good' }], fmt: 'ratio', digits: 2, caption: bi('هدف: بزرگ‌تر یا برابر ۱٫۰', 'Target: at least 1.0') },
    { kind: 'scatter', title: bi('نقشه CPI در برابر SPI (اندازه = بودجه)', 'CPI vs SPI map (size = BAC)'), xLabel: bi('SPI', 'SPI'), yLabel: bi('CPI', 'CPI'), xFmt: 'ratio', yFmt: 'ratio',
      points: projects.map(p => ({ label: p.name, x: p.spi, y: p.cpi, size: p.bac, status: worstOf(statusHigh(p.cpi, 1, 0.9), statusHigh(p.spi, 1, 0.9)) })) },
    { kind: 'bars', title: bi('CPI هر پروژه', 'CPI by project'), fmt: 'ratio', digits: 2, target: { value: 1, label: bi('هدف', 'Target') }, max: Math.max(1.3, ...projects.map(p => p.cpi)),
      items: projects.map(p => ({ label: p.name, value: p.cpi, status: statusHigh(p.cpi, 1, 0.9) })) },
    { kind: 'bars', title: bi('SPI هر پروژه', 'SPI by project'), fmt: 'ratio', digits: 2, target: { value: 1, label: bi('هدف', 'Target') }, max: Math.max(1.3, ...projects.map(p => p.spi)),
      items: projects.map(p => ({ label: p.name, value: p.spi, status: statusHigh(p.spi, 1, 0.9) })) },
    { kind: 'waterfall', title: bi('از بودجه کل تا برآورد نهایی', 'From BAC to forecast cost'), fmt: 'money', digits: 0,
      items: [{ label: bi('BAC', 'BAC'), value: t.bac, type: 'total' }, { label: both(bi('VAC', 'VAC')) + (t.vac < 0 ? ' (−)' : ' (+)'), value: -(t.eac - t.bac), type: 'delta' }, { label: bi('EAC', 'EAC'), value: t.eac, type: 'total' }] },
    { kind: 'bars', title: bi('NPV هر پروژه', 'NPV by project'), fmt: 'money', digits: 0, items: projects.map(p => ({ label: p.name, value: p.npv, status: p.npv > 0 ? 'good' : 'bad' })) },
    { kind: 'bars', title: bi('شاخص سودآوری (PI) هر پروژه', 'Profitability index (PI) by project'), fmt: 'ratio', digits: 2, target: { value: 1, label: bi('حد پذیرش', 'Hurdle') },
      items: ranking.map(x => ({ label: x.name, value: x.pi, status: statusHigh(x.pi, 1.2, 1) })) },
    { kind: 'line', title: bi('جریان نقدی تجمعی سبد', 'Cumulative portfolio cash flow'), fmt: 'money', digits: 0, x: fin.flows.map((_, i) => 'Y' + i),
      series: [{ name: bi('بدون تنزیل', 'Undiscounted'), values: cumU }, { name: bi('تنزیل‌شده', 'Discounted'), values: cumD, dashed: true }] },
  ]
  const insights: Insight[] = []
  const worstCpi = [...projects].sort((a, b) => a.cpi - b.cpi)[0]
  insights.push({ level: t.cpi >= 1 ? 'good' : t.cpi >= 0.9 ? 'warn' : 'bad', text: bi(`CPI سبد ${t.cpi.toFixed(2)} و SPI ${t.spi.toFixed(2)} است؛ در روند فعلی هزینه نهایی ${Math.abs(t.vac).toFixed(0)} میلیارد ریال ${t.vac < 0 ? 'بیشتر از' : 'کمتر از'} بودجه خواهد بود.`, `Portfolio CPI is ${t.cpi.toFixed(2)} and SPI ${t.spi.toFixed(2)}; at the current trend final cost will be ${Math.abs(t.vac).toFixed(0)} B IRR ${t.vac < 0 ? 'above' : 'below'} budget.`) })
  if (worstCpi.cpi < 1) insights.push({ level: worstCpi.cpi < 0.9 ? 'bad' : 'warn', text: bi(`ضعیف‌ترین پروژه از نظر هزینه «${worstCpi.name}» با CPI ${worstCpi.cpi.toFixed(2)} است؛ TCPI لازم برای اتمام در بودجه ${Number.isFinite(worstCpi.tcpi) ? worstCpi.tcpi.toFixed(2) : '—'} است.`, `Costliest overrun is "${worstCpi.name}" with CPI ${worstCpi.cpi.toFixed(2)}; TCPI needed to finish on budget is ${Number.isFinite(worstCpi.tcpi) ? worstCpi.tcpi.toFixed(2) : '—'}.`) })
  const neg = ranking.filter(x => x.reason === 'negative')
  if (neg.length) insights.push({ level: 'bad', text: bi(`${neg.length} پروژه NPV منفی دارند (${neg.map(x => x.name).join('، ')}) و در رتبه‌بندی تأمین مالی نمی‌شوند.`, `${neg.length} project(s) have negative NPV (${neg.map(x => x.name).join(', ')}) and are not funded.`) })
  const cut = ranking.filter(x => x.reason === 'budget')
  if (cut.length) insights.push({ level: 'warn', text: bi(`سقف بودجه ${budget.toFixed(0)} میلیارد ریال، ${cut.length} پروژهٔ دارای NPV مثبت را کنار می‌گذارد (${cut.map(x => x.name).join('، ')}).`, `The ${budget.toFixed(0)} B IRR budget excludes ${cut.length} positive-NPV project(s) (${cut.map(x => x.name).join(', ')}).`) })
  insights.push({ level: fin.npv > 0 ? 'info' : 'bad', text: bi(`با نرخ تنزیل ${(rate * 100).toFixed(1)}٪ سبد NPV برابر ${fin.npv.toFixed(0)} و IRR ${Number.isFinite(irrPct) ? irrPct.toFixed(1) + '٪' : '—'} دارد؛ تأمین‌مالی پروژه‌های رتبه‌بالا ${funded.npv.toFixed(0)} میلیارد ریال NPV می‌سازد.`, `At a ${(rate * 100).toFixed(1)}% discount rate the portfolio NPV is ${fin.npv.toFixed(0)} and IRR ${Number.isFinite(irrPct) ? irrPct.toFixed(1) + '%' : '—'}; funding the top-ranked projects yields ${funded.npv.toFixed(0)} B IRR NPV.`) })
  const reasonLabel: Record<CapitalRank['reason'], Bi> = { funded: bi('تأمین‌مالی', 'Funded'), budget: bi('خارج از سقف بودجه', 'Over budget'), negative: bi('NPV منفی', 'Negative NPV') }
  const result: ModuleResult = {
    kpis, headline: 'cpi', score, status: statusFromScore(score), visuals, insights,
    tables: [
      { title: bi('ارزش کسب‌شده به تفکیک پروژه', 'Earned value by project'), columns: [
        { key: 'n', label: bi('پروژه', 'Project'), fmt: 'text' }, { key: 'bac', label: bi('BAC', 'BAC'), fmt: 'money', digits: 0 }, { key: 'pc', label: bi('پیشرفت', 'Complete'), fmt: 'pct', digits: 1 },
        { key: 'cpi', label: bi('CPI', 'CPI'), fmt: 'ratio' }, { key: 'spi', label: bi('SPI', 'SPI'), fmt: 'ratio' }, { key: 'eac', label: bi('EAC', 'EAC'), fmt: 'money', digits: 0 },
        { key: 'etc', label: bi('ETC', 'ETC'), fmt: 'money', digits: 0 }, { key: 'vac', label: bi('VAC', 'VAC'), fmt: 'money', digits: 0 }, { key: 'tcpi', label: bi('TCPI', 'TCPI'), fmt: 'ratio' }],
        rows: [...projects.map(p => ({ n: p.name, bac: p.bac, pc: p.percentComplete, cpi: { text: p.cpi.toFixed(2), status: statusHigh(p.cpi, 1, 0.9) }, spi: { text: p.spi.toFixed(2), status: statusHigh(p.spi, 1, 0.9) }, eac: p.eac, etc: p.etc, vac: { text: p.vac.toFixed(0), status: (p.vac >= 0 ? 'good' : 'bad') as Status }, tcpi: p.tcpi })),
          { n: 'Σ', bac: t.bac, pc: t.ev / t.bac * 100, cpi: t.cpi, spi: t.spi, eac: t.eac, etc: t.etc, vac: t.vac, tcpi: t.tcpi }],
        note: bi('مبالغ به میلیارد ریال. CPI = EV ÷ AC، SPI = EV ÷ PV، EAC = BAC ÷ CPI.', 'Amounts in B IRR. CPI = EV ÷ AC, SPI = EV ÷ PV, EAC = BAC ÷ CPI.') },
      { title: bi('ارزیابی مالی پروژه‌ها', 'Project financial appraisal'), columns: [
        { key: 'n', label: bi('پروژه', 'Project'), fmt: 'text' }, { key: 'cx', label: bi('سرمایه‌گذاری', 'Capex'), fmt: 'money', digits: 0 }, { key: 'npv', label: bi('NPV', 'NPV'), fmt: 'money', digits: 0 },
        { key: 'irr', label: bi('IRR', 'IRR'), fmt: 'pct' }, { key: 'pi', label: bi('PI', 'PI'), fmt: 'ratio' }, { key: 'pb', label: bi('بازگشت (سال)', 'Payback (yr)'), fmt: 'num', digits: 1 }],
        rows: [...projects.map(p => ({ n: p.name, cx: p.capex, npv: p.npv, irr: p.irr * 100, pi: p.pi, pb: p.payback })), { n: 'Σ', cx: fin.capex, npv: fin.npv, irr: irrPct, pi: fin.pi, pb: fin.payback }] },
      { title: bi('رتبه‌بندی سرمایه‌ای بر پایه PI', 'Capital ranking by PI'), columns: [
        { key: 'rk', label: bi('رتبه', 'Rank'), fmt: 'int' }, { key: 'n', label: bi('پروژه', 'Project'), fmt: 'text' }, { key: 'pi', label: bi('PI', 'PI'), fmt: 'ratio' }, { key: 'npv', label: bi('NPV', 'NPV'), fmt: 'money', digits: 0 },
        { key: 'cx', label: bi('سرمایه‌گذاری', 'Capex'), fmt: 'money', digits: 0 }, { key: 'st', label: bi('وضعیت', 'Decision'), fmt: 'text' }],
        rows: ranking.map(x => ({ rk: x.rank, n: x.name, pi: x.pi, npv: x.npv, cx: x.capex, st: { text: both(reasonLabel[x.reason]), status: (x.reason === 'funded' ? 'good' : x.reason === 'budget' ? 'warn' : 'bad') as Status } })),
        note: bi(`سقف بودجه ${budget.toFixed(0)} میلیارد ریال؛ انتخاب حریصانه بر پایه PI نزولی.`, `Budget ${budget.toFixed(0)} B IRR; greedy selection by descending PI.`) },
    ],
  }
  return { ok: true, result }
}
const worstOf = (a: Status, b: Status): Status => (a === 'bad' || b === 'bad' ? 'bad' : a === 'warn' || b === 'warn' ? 'warn' : 'good')
