import type { Bi, ColumnDef, EngineOutput, Inputs, ModuleDef, Row, SectionDef, TableDef, Tables } from './types.ts'
import { isBlank, toNum } from './util.ts'

let counter = 0
export const rid = () => `r${Date.now().toString(36)}${(counter++).toString(36)}`

export const resolveColumns = (td: TableDef, tables: Tables): ColumnDef[] => (typeof td.columns === 'function' ? td.columns(tables) : td.columns)
const allTables = (def: ModuleDef) => def.sections.flatMap(s => s.tables ?? [])

export function blankRow(td: TableDef, tables: Tables): Row {
  const row: Row = { id: rid(), ...(td.blank ?? {}) }
  for (const c of resolveColumns(td, tables)) if (row[c.key] === undefined) row[c.key] = c.kind === 'select' ? (c.options?.[0]?.value ?? '') : ''
  return row
}
export function emptyInputs(def: ModuleDef): Inputs {
  const values: Record<string, string> = {}
  for (const s of def.sections) for (const f of s.fields ?? []) values[f.key] = f.kind === 'select' ? (f.options?.[0]?.value ?? '') : ''
  const tables: Tables = {}
  for (const td of allTables(def)) tables[td.key] = []
  for (const td of allTables(def)) tables[td.key] = Array.from({ length: td.minRows }, () => blankRow(td, tables))
  return { values, tables }
}
export function sampleInputs(def: ModuleDef): Inputs {
  const values: Record<string, string> = {}
  for (const s of def.sections) for (const f of s.fields ?? []) values[f.key] = f.sample
  const tables: Tables = {}
  for (const td of allTables(def)) tables[td.key] = td.sampleRows.map(row => ({ id: rid(), ...row }))
  return { values, tables }
}

export type Issue = { sectionId: string; scope: 'field' | 'cell' | 'rows'; key: string; row?: number; label: Bi; kind: 'missing' | 'range' | 'invalid' | 'rows' }
const optional = (x: { required?: boolean }) => x.required === false

function checkNumber(text: string, spec: { min?: number; max?: number; required?: boolean }): 'ok' | 'missing' | 'invalid' | 'range' {
  if (isBlank(text)) return optional(spec) ? 'ok' : 'missing'
  const x = toNum(text)
  if (!Number.isFinite(x)) return 'invalid'
  if ((spec.min !== undefined && x < spec.min) || (spec.max !== undefined && x > spec.max)) return 'range'
  return 'ok'
}
export const isLiveRow = (cols: ColumnDef[], row: Row) => cols.some(c => c.kind !== 'select' && !isBlank(row[c.key]))

export function validate(def: ModuleDef, inputs: Inputs) {
  const issues: Issue[] = []
  const progress: Record<string, { done: number; total: number }> = {}
  for (const s of def.sections) {
    let done = 0, total = 0
    for (const f of s.fields ?? []) {
      if (f.kind === 'select') continue
      if (optional(f)) { const st = checkNumber(inputs.values[f.key] ?? '', f); if (st === 'range' || st === 'invalid') issues.push({ sectionId: s.id, scope: 'field', key: f.key, label: f.label, kind: st }); continue }
      total++
      const st = checkNumber(inputs.values[f.key] ?? '', f)
      if (st === 'ok') done++
      else issues.push({ sectionId: s.id, scope: 'field', key: f.key, label: f.label, kind: st })
    }
    for (const td of s.tables ?? []) {
      const cols = resolveColumns(td, inputs.tables)
      const rows = (inputs.tables[td.key] ?? []).filter(row => isLiveRow(cols, row))
      total += 1
      if (rows.length < td.minRows) issues.push({ sectionId: s.id, scope: 'rows', key: td.key, label: td.title, kind: 'rows' })
      else done += 1
      rows.forEach((row, idx) => {
        for (const c of cols) {
          if (c.kind === 'select') continue
          const text = row[c.key] ?? ''
          if (c.kind === 'text') { if (!optional(c) && isBlank(text)) issues.push({ sectionId: s.id, scope: 'cell', key: `${td.key}.${c.key}`, row: idx, label: c.label, kind: 'missing' }); continue }
          const st = checkNumber(text, c)
          if (st !== 'ok') issues.push({ sectionId: s.id, scope: 'cell', key: `${td.key}.${c.key}`, row: idx, label: c.label, kind: st })
        }
      })
    }
    progress[s.id] = { done, total }
  }
  return { issues, progress }
}

export function cleanInputs(def: ModuleDef, inputs: Inputs): Inputs {
  const tables: Tables = {}
  for (const td of allTables(def)) tables[td.key] = (inputs.tables[td.key] ?? []).filter(row => isLiveRow(resolveColumns(td, inputs.tables), row))
  return { values: inputs.values, tables }
}

export type RunState =
  | { state: 'incomplete'; issues: Issue[]; progress: Record<string, { done: number; total: number }> }
  | { state: 'error'; errors: Bi[]; progress: Record<string, { done: number; total: number }> }
  | { state: 'ok'; output: Extract<EngineOutput, { ok: true }>; progress: Record<string, { done: number; total: number }> }

export function run(def: ModuleDef, inputs: Inputs): RunState {
  const { issues, progress } = validate(def, inputs)
  if (issues.length) return { state: 'incomplete', issues, progress }
  try {
    const out = def.compute(cleanInputs(def, inputs))
    if (!out.ok) return { state: 'error', errors: out.errors, progress }
    return { state: 'ok', output: out, progress }
  } catch (cause) {
    return { state: 'error', errors: [{ fa: 'خطای محاسباتی: ' + (cause instanceof Error ? cause.message : ''), en: 'Calculation error: ' + (cause instanceof Error ? cause.message : '') }], progress }
  }
}
export const sectionOf = (def: ModuleDef, id: string): SectionDef | undefined => def.sections.find(s => s.id === id)
