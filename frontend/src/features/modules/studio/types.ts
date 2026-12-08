// Shared contracts for the Pishran module studio (MOD-01 … MOD-12).
// Engines are pure functions: (inputs) => result. UI never calculates.
export type Lang = 'fa' | 'en'
export type Bi = { fa: string; en: string }
export type Status = 'good' | 'warn' | 'bad' | 'neutral'
export type Values = Record<string, string>
export type Row = Record<string, string>
export type Tables = Record<string, Row[]>
export type Inputs = { values: Values; tables: Tables }

export type Option = { value: string; label: Bi }
export type FieldDef = {
  key: string
  label: Bi
  unit?: Bi | string
  hint?: Bi
  required?: boolean
  kind?: 'number' | 'select'
  options?: Option[]
  min?: number
  max?: number
  sample: string
}
export type ColumnDef = {
  key: string
  label: Bi
  kind: 'text' | 'number' | 'select'
  unit?: Bi | string
  required?: boolean
  min?: number
  max?: number
  options?: Option[]
  sum?: boolean
  width?: number
}
export type TableDef = {
  key: string
  title: Bi
  hint?: Bi
  columns: ColumnDef[] | ((tables: Tables) => ColumnDef[])
  minRows: number
  maxRows: number
  sampleRows: Row[]
  /** default values of a newly added row */
  blank?: Row
  /** presets offered in an "add from list" menu */
  presets?: { label: Bi; row: Row }[]
}
export type SectionDef = {
  id: string
  title: Bi
  desc?: Bi
  fields?: FieldDef[]
  tables?: TableDef[]
}

export type Fmt = 'num' | 'pct' | 'money' | 'ratio' | 'int' | 'days' | 'hours' | 'index'
export type Kpi = {
  key: string
  label: Bi
  value: number
  fmt: Fmt
  digits?: number
  unit?: Bi
  status: Status
  note?: Bi
}
export type Insight = { level: 'good' | 'warn' | 'bad' | 'info'; text: Bi }
export type Cell = string | number | { text: string; status?: Status }
export type ResultTable = {
  title: Bi
  columns: { key: string; label: Bi; fmt?: Fmt | 'text'; digits?: number; align?: 'start' | 'end' | 'center' }[]
  rows: Record<string, Cell>[]
  note?: Bi
}

export type BarItem = { label: string; value: number; status?: Status | 'accent'; sub?: string }
export type Visual =
  | { kind: 'bars'; title: Bi; items: BarItem[]; fmt?: Fmt; digits?: number; target?: { value: number; label: Bi }; max?: number; subtitle?: Bi }
  | { kind: 'waterfall'; title: Bi; items: { label: string; value: number; type: 'total' | 'delta' }[]; fmt?: Fmt; digits?: number; subtitle?: Bi }
  | { kind: 'gauge'; title: Bi; value: number; min: number; max: number; bands: { to: number; status: Status }[]; fmt?: Fmt; digits?: number; caption?: Bi }
  | { kind: 'line'; title: Bi; x: string[]; series: { name: Bi; values: (number | null)[]; dashed?: boolean }[]; fmt?: Fmt; digits?: number; subtitle?: Bi }
  | { kind: 'donut'; title: Bi; items: { label: string; value: number }[]; fmt?: Fmt; digits?: number; centre?: { value: string; label: Bi } }
  | { kind: 'pareto'; title: Bi; items: { label: string; value: number }[]; fmt?: Fmt; digits?: number }
  | { kind: 'heatmap'; title: Bi; points: { x: number; y: number; label: string; status?: Status }[]; xLabel: Bi; yLabel: Bi; appetite?: number }
  | { kind: 'histogram'; title: Bi; bins: { from: number; to: number; count: number }[]; marks: { value: number; label: Bi }[]; fmt?: Fmt; digits?: number }
  | { kind: 'radar'; title: Bi; axes: string[]; series: { name: Bi; values: number[] }[] }
  | { kind: 'scatter'; title: Bi; xLabel: Bi; yLabel: Bi; points: { label: string; x: number; y: number; size: number; status?: Status }[]; xFmt?: Fmt; yFmt?: Fmt }

export type ModuleResult = {
  kpis: Kpi[]
  /** key of the KPI that represents the module on the executive dashboard */
  headline: string
  /** 0–100 composite health score, or null if not meaningful */
  score: number | null
  status: Status
  visuals: Visual[]
  tables: ResultTable[]
  insights: Insight[]
}
export type EngineOutput = { ok: true; result: ModuleResult } | { ok: false; errors: Bi[] }

export type ModuleDef = {
  id: string
  sections: SectionDef[]
  compute: (inputs: Inputs) => EngineOutput
  about: Bi
  /** best-in-class tools/standards this module is modelled on */
  benchmarks: Bi
  method: Bi[]
  /** optional dual-write so older consumers (MOD-01 v1) keep working */
  legacy?: (inputs: Inputs, result: ModuleResult, createdAt: string) => { key: string; record: Record<string, unknown> } | null
}

export type SavedScenario = {
  id: string
  moduleId: string
  name: string
  createdAt: string
  currency: string
  inputs: Inputs
  kpis: Record<string, number>
  headline: { key: string; label: Bi; value: number; fmt: Fmt; digits?: number; status: Status }
  score: number | null
  status: Status
}
