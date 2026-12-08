import { useEffect, useMemo, useRef, useState } from 'react'
import { localStore } from '../../../core/storage/localStore'
import type { Cell, ColumnDef, Inputs, Lang, ModuleDef, ResultTable, Row, SavedScenario, SectionDef, Status, TableDef } from './types.ts'
import { blankRow, emptyInputs, resolveColumns, run, sampleInputs, rid } from './logic.ts'
import type { Issue } from './logic.ts'
import { CURRENCIES, STATUS_LABEL, currencyLabel, fmtDate, fmtValue, loc, pick, toCsv } from './format.ts'
import { renderVisual } from './charts.tsx'
import './studio.css'

const draftKey = (id: string) => `module-studio:${id}:draft:v1`
const scenarioKey = (id: string) => `module-studio:${id}:scenarios:v1`
type Draft = { inputs: Inputs; currency: string }

function unitText(unit: ColumnDef['unit'], lang: Lang) { return unit === undefined ? '' : pick(unit, lang) }

export default function ModuleStudio({ def, language = 'fa' }: { def: ModuleDef; language?: Lang }) {
  const lang = language
  const [inputs, setInputs] = useState<Inputs>(() => emptyInputs(def))
  const [currency, setCurrency] = useState('IRR')
  const [tab, setTab] = useState<string>(def.sections[0].id)
  const [view, setView] = useState<'input' | 'result'>('input')
  const [scenarios, setScenarios] = useState<SavedScenario[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [showIssues, setShowIssues] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let alive = true
    Promise.all([localStore.get<Draft>(draftKey(def.id)), localStore.get<SavedScenario[]>(scenarioKey(def.id))]).then(([draft, list]) => {
      if (!alive) return
      if (draft?.inputs) { setInputs(draft.inputs); setCurrency(draft.currency || 'IRR') }
      setScenarios(Array.isArray(list) ? list : [])
      setLoaded(true)
    })
    return () => { alive = false }
  }, [def.id])
  useEffect(() => {
    if (!loaded) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => { void localStore.set(draftKey(def.id), { inputs, currency } satisfies Draft) }, 500)
    return () => window.clearTimeout(saveTimer.current)
  }, [inputs, currency, loaded, def.id])

  const state = useMemo(() => run(def, inputs), [def, inputs])
  const issues: Issue[] = state.state === 'incomplete' ? state.issues : []
  const issueMap = useMemo(() => {
    const map = new Map<string, Issue>()
    for (const issue of issues) map.set(issue.scope === 'cell' ? `${issue.key}#${issue.row}` : issue.key, issue)
    return map
  }, [issues])
  const ready = state.state === 'ok'
  const section = def.sections.find(item => item.id === tab) ?? def.sections[0]

  const setValue = (key: string, value: string) => setInputs(prev => ({ ...prev, values: { ...prev.values, [key]: value } }))
  const setCell = (table: string, index: number, key: string, value: string) => setInputs(prev => ({ ...prev, tables: { ...prev.tables, [table]: prev.tables[table].map((row, i) => (i === index ? { ...row, [key]: value } : row)) } }))
  const addRow = (td: TableDef, preset?: Row) => setInputs(prev => {
    const rows = prev.tables[td.key] ?? []
    if (rows.length >= td.maxRows) return prev
    return { ...prev, tables: { ...prev.tables, [td.key]: [...rows, { ...blankRow(td, prev.tables), ...(preset ?? {}), id: rid() }] } }
  })
  const removeRow = (td: TableDef, index: number) => setInputs(prev => {
    const rows = prev.tables[td.key] ?? []
    if (rows.length <= td.minRows) return prev
    return { ...prev, tables: { ...prev.tables, [td.key]: rows.filter((_, i) => i !== index) } }
  })
  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(''), 3500) }

  async function saveScenario() {
    if (state.state !== 'ok') return
    const { result } = state.output
    const head = result.kpis.find(k => k.key === result.headline) ?? result.kpis[0]
    const name = window.prompt(lang === 'fa' ? 'نام سناریو' : 'Scenario name', (lang === 'fa' ? 'سناریو ' : 'Scenario ') + (scenarios.length + 1))
    if (!name) return
    const record: SavedScenario = {
      id: rid(), moduleId: def.id, name: name.trim().slice(0, 80), createdAt: new Date().toISOString(), currency, inputs,
      kpis: Object.fromEntries(result.kpis.map(k => [k.key, k.value])),
      headline: { key: head.key, label: head.label, value: head.value, fmt: head.fmt, digits: head.digits, status: head.status },
      score: result.score, status: result.status,
    }
    const next = [record, ...scenarios].slice(0, 30)
    setScenarios(next); await localStore.set(scenarioKey(def.id), next)
    flash(lang === 'fa' ? 'سناریو ذخیره شد.' : 'Scenario saved.')
  }
  async function deleteScenario(id: string) {
    const next = scenarios.filter(item => item.id !== id)
    setScenarios(next); await localStore.set(scenarioKey(def.id), next)
  }
  function exportCsv() {
    if (state.state !== 'ok') return
    const { result } = state.output
    const rows: (string | number)[][] = [[def.id, pick(def.about, lang)], [], [lang === 'fa' ? 'شاخص' : 'KPI', lang === 'fa' ? 'مقدار' : 'Value']]
    for (const kpi of result.kpis) rows.push([pick(kpi.label, lang), fmtValue(kpi.value, kpi.fmt, 'en', kpi.digits)])
    for (const table of result.tables) {
      rows.push([], [pick(table.title, lang)], table.columns.map(c => pick(c.label, lang)))
      for (const row of table.rows) rows.push(table.columns.map(c => cellText(row[c.key], c.fmt, lang === 'fa' ? 'en' : lang, c.digits)))
    }
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = `${def.id}-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const pct = (id: string) => { const p = state.progress[id]; return p && p.total ? Math.round((p.done / p.total) * 100) : 100 }
  const total = Object.values(state.progress).reduce((s, p) => s + p.total, 0)
  const done = Object.values(state.progress).reduce((s, p) => s + p.done, 0)

  return <div className="mst" dir={lang === 'fa' ? 'rtl' : 'ltr'} data-module-export-root data-project-export-id={def.id}>
    <header className="mst-head">
      <div><span className="mst-eyebrow">{def.id}</span><p>{pick(def.about, lang)}</p></div>
      <div className="mst-head-tools">
        <label>{lang === 'fa' ? 'واحد پول' : 'Currency'}<select value={currency} onChange={e => setCurrency(e.target.value)}>{CURRENCIES.map(c => <option key={c.value} value={c.value}>{pick(c.label, lang)}</option>)}</select></label>
        <button type="button" className="secondary" onClick={() => { setInputs(sampleInputs(def)); flash(lang === 'fa' ? 'داده نمونه بارگذاری شد؛ آن را با داده واقعی جایگزین کنید.' : 'Sample data loaded — replace it with real data.') }}>{lang === 'fa' ? 'بارگذاری داده نمونه' : 'Load sample data'}</button>
        <button type="button" className="secondary" onClick={() => { if (window.confirm(lang === 'fa' ? 'همه ورودی‌ها پاک شود؟' : 'Clear all inputs?')) setInputs(emptyInputs(def)) }}>{lang === 'fa' ? 'پاک‌سازی' : 'Clear'}</button>
      </div>
    </header>
    <div className="mst-switch" role="tablist">
      <button type="button" role="tab" aria-selected={view === 'input'} className={view === 'input' ? 'on' : ''} onClick={() => setView('input')}>{lang === 'fa' ? '۱. ورود داده' : '1. Data entry'}<small>{loc(`${done}/${total}`, lang)}</small></button>
      <button type="button" role="tab" aria-selected={view === 'result'} className={view === 'result' ? 'on' : ''} onClick={() => { setView('result'); setShowIssues(true) }}>{lang === 'fa' ? '۲. نتایج تحلیل' : '2. Results'}<small>{ready ? '✓' : '…'}</small></button>
    </div>
    {notice && <p className="mst-notice" role="status">{notice}</p>}

    {view === 'input' && <div className="mst-body">
      <nav className="mst-steps" aria-label="sections">
        {def.sections.map((s, i) => <button type="button" key={s.id} className={s.id === tab ? 'on' : ''} onClick={() => setTab(s.id)}>
          <b>{loc(String(i + 1), lang)}</b><span>{pick(s.title, lang)}</span><i style={{ ['--p' as string]: pct(s.id) + '%' }} />
        </button>)}
      </nav>
      <SectionForm section={section} inputs={inputs} lang={lang} issueMap={issueMap} setValue={setValue} setCell={setCell} addRow={addRow} removeRow={removeRow} currency={currency} />
      <div className="mst-nav">
        <button type="button" className="secondary" disabled={def.sections[0].id === section.id} onClick={() => setTab(def.sections[def.sections.findIndex(s => s.id === section.id) - 1].id)}>{lang === 'fa' ? 'قبلی' : 'Back'}</button>
        {def.sections[def.sections.length - 1].id === section.id
          ? <button type="button" onClick={() => { setView('result'); setShowIssues(true) }}>{lang === 'fa' ? 'مشاهده نتایج' : 'View results'}</button>
          : <button type="button" onClick={() => setTab(def.sections[def.sections.findIndex(s => s.id === section.id) + 1].id)}>{lang === 'fa' ? 'بعدی' : 'Next'}</button>}
      </div>
    </div>}

    {view === 'result' && <div className="mst-result">
      {state.state === 'incomplete' && <div className="mst-block" role="alert">
        <h3>{lang === 'fa' ? 'برای نمایش نتایج، ورودی‌ها کامل نیستند' : 'Inputs are incomplete'}</h3>
        {showIssues && <ul>{issues.slice(0, 12).map((issue, i) => <li key={i}><button type="button" className="link" onClick={() => { setTab(issue.sectionId); setView('input') }}>{pick(issue.label, lang)}{issue.row !== undefined ? ` (${loc(String(issue.row + 1), lang)})` : ''}</button> — {issue.kind === 'missing' ? (lang === 'fa' ? 'خالی' : 'missing') : issue.kind === 'range' ? (lang === 'fa' ? 'خارج از بازه' : 'out of range') : issue.kind === 'rows' ? (lang === 'fa' ? 'ردیف کافی نیست' : 'not enough rows') : (lang === 'fa' ? 'نامعتبر' : 'invalid')}</li>)}</ul>}
        {issues.length > 12 && <small>{lang === 'fa' ? `و ${loc(String(issues.length - 12), lang)} مورد دیگر` : `and ${issues.length - 12} more`}</small>}
      </div>}
      {state.state === 'error' && <div className="mst-block" role="alert"><h3>{lang === 'fa' ? 'محاسبه انجام نشد' : 'Calculation failed'}</h3><ul>{state.errors.map((e, i) => <li key={i}>{pick(e, lang)}</li>)}</ul></div>}
      {state.state === 'ok' && <ResultView def={def} lang={lang} currency={currency} result={state.output.result} onSave={saveScenario} onCsv={exportCsv} />}
      {scenarios.length > 0 && <section className="mst-block"><h3>{lang === 'fa' ? 'سناریوهای ذخیره‌شده' : 'Saved scenarios'}</h3>
        <div className="mst-scroll"><table className="mst-table"><thead><tr><th>{lang === 'fa' ? 'نام' : 'Name'}</th><th>{lang === 'fa' ? 'تاریخ' : 'Date'}</th><th>{lang === 'fa' ? 'شاخص اصلی' : 'Headline'}</th><th>{lang === 'fa' ? 'امتیاز' : 'Score'}</th><th /></tr></thead><tbody>
          {scenarios.map(sc => <tr key={sc.id}><td>{sc.name}</td><td>{fmtDate(sc.createdAt, lang)}</td><td><span className={`mst-pill mst-s-${sc.headline.status}`}>{pick(sc.headline.label, lang)}: {fmtValue(sc.headline.value, sc.headline.fmt, lang, sc.headline.digits)}</span></td><td>{sc.score === null ? '—' : fmtValue(sc.score, 'int', lang)}</td>
            <td className="mst-actions"><button type="button" className="secondary" onClick={() => { setInputs(sc.inputs); setCurrency(sc.currency); setView('input') }}>{lang === 'fa' ? 'بازیابی' : 'Restore'}</button><button type="button" className="secondary" onClick={() => void deleteScenario(sc.id)}>{lang === 'fa' ? 'حذف' : 'Delete'}</button></td></tr>)}
        </tbody></table></div></section>}
    </div>}
  </div>
}

/** Engines may emit "فارسی / English" labels; show only the active language. */
function localizeLabels<T>(value: T, lang: Lang): T {
  if (Array.isArray(value)) return value.map(item => localizeLabels(item, lang)) as unknown as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, key === 'label' && typeof item === 'string' && item.includes(' / ') ? item.split(' / ')[lang === 'fa' ? 0 : 1] : localizeLabels(item, lang)])) as T
  }
  return value
}

function cellText(cell: Cell | undefined, fmt: ResultTable['columns'][number]['fmt'], lang: Lang, digits?: number): string {
  if (cell === undefined) return ''
  const raw = typeof cell === 'object' ? cell.text : cell
  if (typeof raw === 'number') return fmtValue(raw, fmt === 'text' ? undefined : fmt, lang, digits)
  return String(raw)
}

type FormProps = {
  section: SectionDef; inputs: Inputs; lang: Lang; currency: string; issueMap: Map<string, Issue>
  setValue: (k: string, v: string) => void
  setCell: (t: string, i: number, k: string, v: string) => void
  addRow: (td: TableDef, preset?: Row) => void
  removeRow: (td: TableDef, i: number) => void
}
function SectionForm({ section, inputs, lang, currency, issueMap, setValue, setCell, addRow, removeRow }: FormProps) {
  const unitOf = (unit: ColumnDef['unit']) => { const u = unitText(unit, lang); return u === '{currency}' ? currencyLabel(currency, lang) : u.replace('{currency}', currencyLabel(currency, lang)) }
  return <section className="mst-section">
    <h3>{pick(section.title, lang)}</h3>
    {section.desc && <p className="mst-desc">{pick(section.desc, lang)}</p>}
    {section.fields && <div className="mst-fields">{section.fields.map(field => {
      const issue = issueMap.get(field.key)
      return <label key={field.key} className={issue ? 'bad' : ''}>
        <span>{pick(field.label, lang)}{field.required === false && <em>{lang === 'fa' ? ' (اختیاری)' : ' (optional)'}</em>}</span>
        {field.kind === 'select'
          ? <select value={inputs.values[field.key] ?? ''} onChange={e => setValue(field.key, e.target.value)}>{field.options?.map(o => <option key={o.value} value={o.value}>{pick(o.label, lang)}</option>)}</select>
          : <span className="mst-input"><input inputMode="decimal" value={inputs.values[field.key] ?? ''} onChange={e => setValue(field.key, e.target.value)} />{field.unit && <b>{unitOf(field.unit)}</b>}</span>}
        {field.hint && <small>{pick(field.hint, lang)}</small>}
        {issue && <small className="err">{issue.kind === 'range' ? (lang === 'fa' ? `بازه مجاز: ${field.min ?? '−∞'} تا ${field.max ?? '+∞'}` : `Allowed: ${field.min ?? '-∞'} to ${field.max ?? '+∞'}`) : issue.kind === 'invalid' ? (lang === 'fa' ? 'عدد معتبر وارد کنید' : 'Enter a valid number') : (lang === 'fa' ? 'این فیلد لازم است' : 'Required')}</small>}
      </label>
    })}</div>}
    {section.tables?.map(td => {
      const cols = resolveColumns(td, inputs.tables)
      const rows = inputs.tables[td.key] ?? []
      return <div className="mst-tablebox" key={td.key}>
        <div className="mst-tablehead"><div><h4>{pick(td.title, lang)}</h4>{td.hint && <small>{pick(td.hint, lang)}</small>}</div>
          <div className="mst-actions">
            {td.presets && td.presets.length > 0 && <select value="" onChange={e => { const p = td.presets![Number(e.target.value)]; if (p) addRow(td, p.row) }}><option value="">{lang === 'fa' ? 'افزودن از فهرست…' : 'Add from list…'}</option>{td.presets.map((p, i) => <option key={i} value={i}>{pick(p.label, lang)}</option>)}</select>}
            <button type="button" className="secondary" disabled={rows.length >= td.maxRows} onClick={() => addRow(td)}>{lang === 'fa' ? '+ ردیف' : '+ Row'}</button></div></div>
        <div className="mst-scroll"><table className="mst-table mst-edit"><thead><tr><th>#</th>{cols.map(c => <th key={c.key} style={c.width ? { minWidth: c.width } : undefined}>{pick(c.label, lang)}{c.unit && <small>{unitOf(c.unit)}</small>}</th>)}<th /></tr></thead>
          <tbody>{rows.map((row, i) => <tr key={row.id ?? i}><td>{loc(String(i + 1), lang)}</td>{cols.map(c => {
            const issue = issueMap.get(`${td.key}.${c.key}#${i}`)
            return <td key={c.key} className={issue ? 'bad' : ''}>{c.kind === 'select'
              ? <select value={row[c.key] ?? ''} onChange={e => setCell(td.key, i, c.key, e.target.value)}>{c.options?.map(o => <option key={o.value} value={o.value}>{pick(o.label, lang)}</option>)}</select>
              : <input inputMode={c.kind === 'number' ? 'decimal' : 'text'} value={row[c.key] ?? ''} aria-invalid={!!issue} onChange={e => setCell(td.key, i, c.key, e.target.value)} />}</td>
          })}<td><button type="button" className="mst-x" aria-label="remove" disabled={rows.length <= td.minRows} onClick={() => removeRow(td, i)}>×</button></td></tr>)}</tbody>
        </table></div>
      </div>
    })}
  </section>
}

function ResultView({ def, lang, currency, result, onSave, onCsv }: { def: ModuleDef; lang: Lang; currency: string; result: import('./types.ts').ModuleResult; onSave: () => void; onCsv: () => void }) {
  return <>
    <div className="mst-toolbar">
      <div className={`mst-health mst-s-${result.status}`}><b>{result.score === null ? '—' : fmtValue(result.score, 'int', lang)}</b><span>{pick(STATUS_LABEL[result.status], lang)}</span></div>
      <div className="mst-actions"><button type="button" onClick={onSave}>{lang === 'fa' ? 'ذخیره سناریو' : 'Save scenario'}</button><button type="button" className="secondary" onClick={onCsv}>CSV</button><button type="button" className="secondary" onClick={() => window.print()}>{lang === 'fa' ? 'چاپ / PDF' : 'Print / PDF'}</button></div>
    </div>
    <div className="mst-kpis">{result.kpis.map(k => <article key={k.key} className={`mst-kpi mst-s-${k.status}${k.key === result.headline ? ' head' : ''}`}>
      <small>{pick(k.label, lang)}</small><b>{fmtValue(k.value, k.fmt, lang, k.digits)}</b>{(k.unit || k.fmt === 'money') && <em>{k.fmt === 'money' && !k.unit ? currencyLabel(currency, lang) : pick(k.unit, lang)}</em>}{k.note && <span>{pick(k.note, lang)}</span>}</article>)}</div>
    {result.insights.length > 0 && <section className="mst-block"><h3>{lang === 'fa' ? 'تحلیل و توصیه‌ها' : 'Insights & actions'}</h3><ul className="mst-insights">{result.insights.map((x, i) => <li key={i} className={`mst-i-${x.level}`}>{pick(x.text, lang)}</li>)}</ul></section>}
    <div className="mst-viz-grid">{result.visuals.map((vis, i) => renderVisual(localizeLabels(vis, lang), lang, i))}</div>
    {result.tables.map((table, i) => <section className="mst-block" key={i}><h3>{pick(table.title, lang)}</h3>
      <div className="mst-scroll"><table className="mst-table"><thead><tr>{table.columns.map(c => <th key={c.key} style={{ textAlign: c.align }}>{pick(c.label, lang)}</th>)}</tr></thead>
        <tbody>{table.rows.map((row, r) => <tr key={r}>{table.columns.map(c => { const cell = typeof row[c.key] === 'string' && String(row[c.key]).includes(' / ') ? String(row[c.key]).split(' / ')[lang === 'fa' ? 0 : 1] : row[c.key]; const status: Status | undefined = typeof cell === 'object' ? cell.status : undefined
          return <td key={c.key} className={status ? `mst-s-${status}` : ''} style={{ textAlign: c.align ?? (typeof cell === 'number' ? 'end' : undefined) }}>{cellText(cell, c.fmt, lang, c.digits)}</td> })}</tr>)}</tbody></table></div>
      {table.note && <small>{pick(table.note, lang)}</small>}</section>)}
    <section className="mst-block mst-method"><h3>{lang === 'fa' ? 'روش و مرجع' : 'Method & benchmarks'}</h3><p>{pick(def.benchmarks, lang)}</p><ol>{def.method.map((m, i) => <li key={i}>{pick(m, lang)}</li>)}</ol></section>
  </>
}
