import type { BarItem, Fmt, Lang, Status, Visual } from './types.ts'
import { fmtValue, loc, pick } from './format.ts'

type P<K extends Visual['kind']> = Extract<Visual, { kind: K }> & { lang: Lang }
const cls = (s?: Status | 'accent') => `mst-c-${s ?? 'accent'}`
const num = (x: number, fmt: Fmt | undefined, lang: Lang, d?: number) => fmtValue(x, fmt, lang, d)

export function Card({ title, subtitle, lang, children, wide }: { title: { fa: string; en: string }; subtitle?: { fa: string; en: string }; lang: Lang; children: React.ReactNode; wide?: boolean }) {
  return <article className={wide ? 'mst-viz mst-wide' : 'mst-viz'}>
    <header><h4>{pick(title, lang)}</h4>{subtitle && <small>{pick(subtitle, lang)}</small>}</header>
    {children}
  </article>
}

export function BarsViz(p: P<'bars'>) {
  const { lang } = p
  const max = p.max ?? Math.max(1e-9, ...p.items.map(i => Math.abs(i.value)), p.target?.value ?? 0)
  const pct = (x: number) => `${Math.min(100, Math.max(0, (Math.abs(x) / max) * 100))}%`
  return <Card title={p.title} subtitle={p.subtitle} lang={lang}>
    <ul className="mst-bars">
      {p.items.map((it: BarItem, idx) => <li key={idx}>
        <span className="mst-bar-label" title={it.label}>{it.label}{it.sub && <em>{loc(it.sub, lang)}</em>}</span>
        <span className="mst-bar-track">
          <i className={cls(it.status)} style={{ width: pct(it.value) }} />
          {p.target && <b className="mst-bar-target" style={{ insetInlineStart: pct(p.target.value) }} />}
        </span>
        <span className="mst-bar-value">{num(it.value, p.fmt, lang, p.digits)}</span>
      </li>)}
    </ul>
    {p.target && <small className="mst-legend"><b className="mst-bar-target static" /> {pick(p.target.label, lang)}: {num(p.target.value, p.fmt, lang, p.digits)}</small>}
  </Card>
}

export function WaterfallViz(p: P<'waterfall'>) {
  const { lang } = p
  let run = 0
  const steps = p.items.map(it => {
    const start = it.type === 'total' ? 0 : run
    const end = it.type === 'total' ? it.value : run + it.value
    run = it.type === 'total' ? it.value : end
    return { ...it, lo: Math.min(start, end), hi: Math.max(start, end) }
  })
  const lo = Math.min(0, ...steps.map(s => s.lo)), hi = Math.max(1e-9, ...steps.map(s => s.hi))
  const span = hi - lo
  const y = (x: number) => ((hi - x) / span) * 100
  return <Card title={p.title} subtitle={p.subtitle} lang={lang} wide>
    <div className="mst-wf" dir="ltr">
      <div className="mst-wf-plot">
        {lo < 0 && <i className="mst-wf-zero" style={{ top: `${y(0)}%` }} />}
        {steps.map((s, idx) => <div className="mst-wf-col" key={idx}>
          <span className={`mst-wf-bar ${s.type === 'total' ? 'mst-c-accent' : s.value >= 0 ? 'mst-c-good' : 'mst-c-bad'}`} style={{ top: `${y(s.hi)}%`, height: `${Math.max(1.2, ((s.hi - s.lo) / span) * 100)}%` }}>
            <b>{num(s.value, p.fmt, lang, p.digits)}</b>
          </span>
        </div>)}
      </div>
      <div className="mst-wf-labels">{steps.map((s, idx) => <span key={idx} dir={lang === 'fa' ? 'rtl' : 'ltr'}>{s.label}</span>)}</div>
    </div>
  </Card>
}

export function GaugeViz(p: P<'gauge'>) {
  const { lang } = p
  const W = 220, H = 128, cx = 110, cy = 112, R = 90
  const t = (x: number) => Math.min(1, Math.max(0, (x - p.min) / (p.max - p.min)))
  const pt = (frac: number, rad = R) => { const a = Math.PI * (1 - frac); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)] }
  const arc = (f0: number, f1: number, rad = R) => { const [x0, y0] = pt(f0, rad), [x1, y1] = pt(f1, rad); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${rad} ${rad} 0 ${f1 - f0 > 0.5 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}` }
  let prev = 0
  const bands = p.bands.map(b => { const seg = { from: prev, to: t(b.to), status: b.status }; prev = t(b.to); return seg })
  const frac = t(p.value)
  const [nx, ny] = pt(frac, R - 14)
  const cur = p.bands.find(b => p.value <= b.to)?.status ?? 'neutral'
  return <Card title={p.title} lang={lang}>
    <div className="mst-gauge" dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pick(p.title, lang)}>
        {bands.map((b, i) => <path key={i} d={arc(b.from, b.to)} className={`mst-stroke-${b.status}`} strokeWidth="16" fill="none" opacity=".28" />)}
        <path d={arc(0, frac)} className={`mst-stroke-${cur}`} strokeWidth="16" fill="none" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} className="mst-needle" strokeWidth="3" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="6" className="mst-needle-dot" />
      </svg>
      <div className="mst-gauge-value"><b>{num(p.value, p.fmt, lang, p.digits)}</b>{p.caption && <small>{pick(p.caption, lang)}</small>}</div>
    </div>
  </Card>
}

export function LineViz(p: P<'line'>) {
  const { lang } = p
  const W = 600, H = 230, L = 46, Rr = 14, T = 14, B = 30
  const all = p.series.flatMap(s => s.values).filter((x): x is number => x !== null && Number.isFinite(x))
  let lo = Math.min(0, ...all), hi = Math.max(...all, 1e-9)
  if (hi === lo) hi = lo + 1
  const n = p.x.length
  const X = (i: number) => L + (n <= 1 ? (W - L - Rr) / 2 : (i / (n - 1)) * (W - L - Rr))
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(k => lo + (hi - lo) * k)
  const colors = ['mst-line-a', 'mst-line-b', 'mst-line-c', 'mst-line-d']
  const step = Math.max(1, Math.ceil(n / 8))
  return <Card title={p.title} subtitle={p.subtitle} lang={lang} wide>
    <svg className="mst-line" viewBox={`0 0 ${W} ${H}`} dir="ltr" role="img" aria-label={pick(p.title, lang)}>
      {ticks.map((tk, i) => <g key={i}><line x1={L} x2={W - Rr} y1={Y(tk)} y2={Y(tk)} className="mst-grid" /><text x={L - 6} y={Y(tk) + 3} textAnchor="end" className="mst-axis">{num(tk, p.fmt, lang, p.digits ?? 0)}</text></g>)}
      {p.x.map((lab, i) => i % step === 0 && <text key={i} x={X(i)} y={H - 10} textAnchor="middle" className="mst-axis">{lab}</text>)}
      {p.series.map((s, si) => {
        const pts = s.values.map((val, i) => (val === null || !Number.isFinite(val) ? null : [X(i), Y(val)] as const))
        const d = pts.reduce<string>((acc, q, i) => (q ? acc + `${acc && pts[i - 1] ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)} ` : acc), '')
        return <g key={si} className={colors[si % colors.length]}>
          <path d={d} fill="none" strokeWidth="2.4" strokeDasharray={s.dashed ? '6 5' : undefined} strokeLinejoin="round" />
          {n <= 24 && pts.map((q, i) => q && <circle key={i} cx={q[0]} cy={q[1]} r="3.2" />)}
        </g>
      })}
    </svg>
    {p.series.length > 1 && <div className="mst-key">{p.series.map((s, si) => <span key={si}><i className={colors[si % colors.length]} />{pick(s.name, lang)}</span>)}</div>}
  </Card>
}

export function DonutViz(p: P<'donut'>) {
  const { lang } = p
  const total = p.items.reduce((a, b) => a + Math.max(0, b.value), 0) || 1
  const R = 52, C = 2 * Math.PI * R
  let acc = 0
  const palette = ['#2d6cdf', '#17a589', '#e0a526', '#e2574c', '#8e5bd4', '#4aa3c7', '#8a97a8', '#c0698b']
  return <Card title={p.title} lang={lang}>
    <div className="mst-donut">
      <svg viewBox="0 0 140 140" dir="ltr" role="img" aria-label={pick(p.title, lang)}>
        <circle cx="70" cy="70" r={R} fill="none" className="mst-donut-bg" strokeWidth="20" />
        {p.items.map((it, i) => { const len = (Math.max(0, it.value) / total) * C; const el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={palette[i % palette.length]} strokeWidth="20" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />; acc += len; return el })}
        {p.centre && <><text x="70" y="68" textAnchor="middle" className="mst-donut-v">{p.centre.value}</text><text x="70" y="84" textAnchor="middle" className="mst-donut-l">{pick(p.centre.label, lang)}</text></>}
      </svg>
      <ul>{p.items.map((it, i) => <li key={i}><i style={{ background: palette[i % palette.length] }} /><span>{it.label}</span><b>{fmtValue((it.value / total) * 100, 'pct', lang, 1)}</b></li>)}</ul>
    </div>
  </Card>
}

export function ParetoViz(p: P<'pareto'>) {
  const { lang } = p
  const items = [...p.items].filter(i => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 10)
  const total = items.reduce((a, b) => a + b.value, 0) || 1
  const max = items[0]?.value || 1
  let acc = 0
  const pts = items.map((it, i) => { acc += it.value; return [((i + 0.5) / items.length) * 100, 100 - (acc / total) * 100] as const })
  return <Card title={p.title} lang={lang} wide>
    <div className="mst-pareto" dir="ltr">
      <div className="mst-pareto-plot">
        <div className="mst-pareto-bars">{items.map((it, i) => <span key={i} className="mst-pareto-col"><i className="mst-c-accent" style={{ height: `${(it.value / max) * 100}%` }}><b>{num(it.value, p.fmt, lang, p.digits)}</b></i></span>)}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" x2="100" y1="20" y2="20" className="mst-pareto-80" /><polyline points={pts.map(q => q.join(',')).join(' ')} className="mst-pareto-line" fill="none" vectorEffect="non-scaling-stroke" /></svg>
      </div>
      <div className="mst-pareto-labels">{items.map((it, i) => <span key={i} dir={lang === 'fa' ? 'rtl' : 'ltr'} title={it.label}>{it.label}</span>)}</div>
    </div>
    <small className="mst-legend">{lang === 'fa' ? 'خط: سهم تجمعی — خط‌چین: آستانه ۸۰٪ (اصل پارتو)' : 'Line: cumulative share — dashed: 80% threshold (Pareto principle)'}</small>
  </Card>
}

export function HeatmapViz(p: P<'heatmap'>) {
  const { lang } = p
  const cells = []
  for (let impact = 5; impact >= 1; impact--) for (let prob = 1; prob <= 5; prob++) {
    const score = prob * impact
    const zone = score >= 15 ? 'bad' : score >= 8 ? 'warn' : 'good'
    const here = p.points.filter(q => Math.round(q.x) === prob && Math.round(q.y) === impact)
    cells.push(<div key={`${prob}-${impact}`} className={`mst-hm-cell mst-z-${zone}`} title={here.map(h => h.label).join('، ')}>
      <small>{loc(String(score), lang)}</small>
      <span>{here.slice(0, 6).map((h, i) => <b key={i} className={`mst-dot-${h.status ?? 'neutral'}`}>{h.label.length > 4 ? h.label.slice(0, 4) : h.label}</b>)}{here.length > 6 && <em>+{loc(String(here.length - 6), lang)}</em>}</span>
    </div>)
  }
  return <Card title={p.title} lang={lang}>
    <div className="mst-hm">
      <span className="mst-hm-y">{pick(p.yLabel, lang)} →</span>
      <div className="mst-hm-grid">{cells}</div>
      <span className="mst-hm-x">{pick(p.xLabel, lang)} →</span>
    </div>
  </Card>
}

export function HistogramViz(p: P<'histogram'>) {
  const { lang } = p
  const max = Math.max(1, ...p.bins.map(b => b.count))
  const lo = p.bins[0]?.from ?? 0, hi = p.bins[p.bins.length - 1]?.to ?? 1
  const pos = (x: number) => `${Math.min(100, Math.max(0, ((x - lo) / (hi - lo || 1)) * 100))}%`
  return <Card title={p.title} lang={lang} wide>
    <div className="mst-hist" dir="ltr">
      <div className="mst-hist-plot">
        {p.bins.map((b, i) => <span key={i} className="mst-hist-col" title={`${num(b.from, p.fmt, lang, p.digits)} – ${num(b.to, p.fmt, lang, p.digits)}`}><i className="mst-c-accent" style={{ height: `${(b.count / max) * 100}%` }} /></span>)}
        {p.marks.map((m, i) => <b key={i} className="mst-hist-mark" style={{ left: pos(m.value) }}><em dir={lang === 'fa' ? 'rtl' : 'ltr'}>{pick(m.label, lang)}</em></b>)}
      </div>
      <div className="mst-hist-axis"><span>{num(lo, p.fmt, lang, p.digits)}</span><span>{num((lo + hi) / 2, p.fmt, lang, p.digits)}</span><span>{num(hi, p.fmt, lang, p.digits)}</span></div>
    </div>
  </Card>
}

export function RadarViz(p: P<'radar'>) {
  const { lang } = p
  const S = 260, c = S / 2, R = 92, n = p.axes.length
  const ang = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2
  const pt = (i: number, frac: number) => [c + R * frac * Math.cos(ang(i)), c + R * frac * Math.sin(ang(i))] as const
  const ring = (k: number) => p.axes.map((_, i) => pt(i, k).join(',')).join(' ')
  const colors = ['mst-line-a', 'mst-line-b']
  return <Card title={p.title} lang={lang}>
    <svg className="mst-radar" viewBox={`0 0 ${S} ${S}`} dir="ltr" role="img" aria-label={pick(p.title, lang)}>
      {[0.25, 0.5, 0.75, 1].map(k => <polygon key={k} points={ring(k)} className="mst-grid" fill="none" />)}
      {p.axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="mst-grid" /> })}
      {p.series.map((s, si) => <polygon key={si} points={s.values.map((val, i) => pt(i, Math.min(1, Math.max(0, val / 100))).join(',')).join(' ')} className={`${colors[si % 2]} mst-radar-area`} strokeWidth="2" />)}
      {p.axes.map((a, i) => { const [x, y] = pt(i, 1.2); return <text key={i} x={x} y={y + 3} textAnchor={Math.abs(x - c) < 8 ? 'middle' : x > c ? 'start' : 'end'} className="mst-axis">{a.length > 14 ? a.slice(0, 13) + '…' : a}</text> })}
    </svg>
    {p.series.length > 1 && <div className="mst-key">{p.series.map((s, si) => <span key={si}><i className={colors[si % 2]} />{pick(s.name, lang)}</span>)}</div>}
  </Card>
}

export function ScatterViz(p: P<'scatter'>) {
  const { lang } = p
  const W = 600, H = 280, L = 52, Rr = 18, T = 16, B = 38
  const xs = p.points.map(q => q.x), ys = p.points.map(q => q.y)
  const pad = (lo: number, hi: number) => { const s = (hi - lo || Math.abs(hi) || 1) * 0.15; return [lo - s, hi + s] as const }
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys))
  const X = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - Rr)
  const Y = (y: number) => T + ((y1 - y) / (y1 - y0)) * (H - T - B)
  const smax = Math.max(1e-9, ...p.points.map(q => q.size))
  return <Card title={p.title} lang={lang} wide>
    <svg className="mst-scatter" viewBox={`0 0 ${W} ${H}`} dir="ltr" role="img" aria-label={pick(p.title, lang)}>
      {[0, 0.5, 1].map(k => <g key={k}><line x1={L} x2={W - Rr} y1={Y(y0 + (y1 - y0) * k)} y2={Y(y0 + (y1 - y0) * k)} className="mst-grid" /><text x={L - 6} y={Y(y0 + (y1 - y0) * k) + 3} textAnchor="end" className="mst-axis">{num(y0 + (y1 - y0) * k, p.yFmt, lang, 0)}</text>
        <text x={X(x0 + (x1 - x0) * k)} y={H - 20} textAnchor="middle" className="mst-axis">{num(x0 + (x1 - x0) * k, p.xFmt, lang, 0)}</text></g>)}
      <text x={W / 2} y={H - 4} textAnchor="middle" className="mst-axis-title">{pick(p.xLabel, lang)}</text>
      <text x="10" y={T + 4} className="mst-axis-title">{pick(p.yLabel, lang)}</text>
      {p.points.map((q, i) => <g key={i}><circle cx={X(q.x)} cy={Y(q.y)} r={7 + (q.size / smax) * 16} className={`${cls(q.status)} mst-bubble`} /><text x={X(q.x)} y={Y(q.y) + 3} textAnchor="middle" className="mst-bubble-label">{q.label.length > 10 ? q.label.slice(0, 9) + '…' : q.label}</text></g>)}
    </svg>
  </Card>
}

export function renderVisual(v: Visual, lang: Lang, key: number) {
  switch (v.kind) {
    case 'bars': return <BarsViz key={key} {...v} lang={lang} />
    case 'waterfall': return <WaterfallViz key={key} {...v} lang={lang} />
    case 'gauge': return <GaugeViz key={key} {...v} lang={lang} />
    case 'line': return <LineViz key={key} {...v} lang={lang} />
    case 'donut': return <DonutViz key={key} {...v} lang={lang} />
    case 'pareto': return <ParetoViz key={key} {...v} lang={lang} />
    case 'heatmap': return <HeatmapViz key={key} {...v} lang={lang} />
    case 'histogram': return <HistogramViz key={key} {...v} lang={lang} />
    case 'radar': return <RadarViz key={key} {...v} lang={lang} />
    case 'scatter': return <ScatterViz key={key} {...v} lang={lang} />
  }
}
