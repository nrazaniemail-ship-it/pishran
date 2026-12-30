import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(path, import.meta.url), 'utf8')
const [app, ranking, exporter, pkg, layout, policies] = await Promise.all([
  read('../src/App.tsx'),
  read('../src/features/ranking/RankingModule.tsx'),
  read('../src/core/export/ModuleExportActions.tsx'),
  read('../package.json'),
  read('../src/core/ui/AdminShell.tsx'),
  read('../src/core/admin/policies.ts'),
])

test('Pishran has one core (feasibility study) and exactly one module (ranking)', () => {
  const modules = [...policies.matchAll(/group: 'modules'/g)]
  assert.equal(modules.length, 1, 'only the ranking resource sits in the modules group')
  assert.match(policies, /name: 'ranking'[^\n]*group: 'modules'/)
  assert.doesNotMatch(app, /ModuleStudio|ExecutiveDashboardPanel|OeeProductionPanel|ModuleKpiPanel|ModuleEnergyPanel|MaintenancePanel/)
  assert.doesNotMatch(app, /MOD-(0\d|1[12])/)
  assert.match(ranking, /MOD-10/)
})

test('the ranking workspace keeps its Excel and PDF export toolbar and export root', () => {
  assert.match(ranking, /ModuleExportActions moduleId="MOD-10"/)
  assert.match(ranking, /data-module-export-root="true"/)
  assert.match(app, /ModuleExportActions moduleId=\{`feasibility-\$\{activeProject\.id\}`\}/)
  assert.match(exporter, /XLSX\.utils\.book_new\(\)/)
  assert.match(exporter, /XLSX\.writeFile\(/)
  assert.match(exporter, /window\.print\(\)/)
  assert.match(pkg, /"xlsx"\s*:/)
})

test('Excel export includes rendered report content, tables and current form values', () => {
  assert.match(exporter, /querySelectorAll\('h1,h2,h3,h4,p,article,li,label'\)/)
  assert.match(exporter, /querySelectorAll\('table'\)/)
  assert.match(exporter, /input,select,textarea/)
  assert.match(exporter, /Generated at|زمان تهیه/)
})

test('navigation is generated from the resource registry and filtered by role', () => {
  assert.match(app, /visibleResources\(identity\.role\)/)
  assert.match(app, /<AdminShell/)
  assert.match(layout, /from 'antd'/)
  assert.match(layout, /<Menu\b/)
  assert.match(layout, /<Breadcrumb\b/)
  assert.match(layout, /<Drawer\b/)
  assert.match(layout, /aria-current=\{index === lastIndex \? 'page' : undefined\}/)
  assert.match(app, /useNavigate\(\)/)
  assert.match(app, /const PAGE_PATHS/)
  assert.match(app, /window\.history\.state\?\.idx/)
})

test('a page the role cannot list is never rendered', () => {
  assert.match(app, /const forbidden = page !== 'dashboard' && !can\(page, 'list'\)/)
  assert.match(app, /No access/)
})

test('feasibility project cards: edit/delete top corner, PDF/Word/Excel whole-report exports, enter button, progress bar', async () => {
  const [view, exportLib, wizard, css] = await Promise.all([
    read('../src/features/projects/ProjectsView.tsx'),
    read('../src/core/export/reportExport.ts'),
    read('../src/features/projects/FeasibilityWizard.tsx'),
    read('../src/style.css'),
  ])
  assert.match(view, /project-card-actions/)
  assert.match(view, /t\('ویرایش پروژه'/)
  assert.match(view, /\(\['pdf', 'word', 'excel'\] as ReportFormat\[\]\)/)
  assert.match(view, /project-enter[\s\S]{0,200}t\('ورود'/)
  assert.doesNotMatch(view, /ادامه تکمیل پیش/, 'the draft-continue button was replaced by the enter button')
  assert.match(view, /role="progressbar"/)
  assert.match(view, /feasibility:progress:/)
  assert.match(wizard, /feasibility:progress:/, 'the wizard publishes its progress for the card')
  assert.match(wizard, /readPendingReportExport/)
  assert.match(exportLib, /export function exportReportRoot/)
  assert.match(exportLib, /application\/msword/)
  assert.match(css, /\.project-progress-track/)
})

test('guide glossary covers all ten wizard steps; the wizard links to it; project list has no control center', async () => {
  const [glossary, guide, wizard, view] = await Promise.all([
    read('../src/features/guide/glossaryData.ts'),
    read('../src/features/guide/Guide.tsx'),
    read('../src/features/projects/FeasibilityWizard.tsx'),
    read('../src/features/projects/ProjectsView.tsx'),
  ])
  const ids = ['profile', 'stage', 'process', 'balance', 'capex', 'opex', 'finance', 'cashflow', 'results', 'reports']
  for (const id of ids) {
    assert.match(glossary, new RegExp(`id: '${id}', number: ${ids.indexOf(id) + 1}`), `glossary step ${id}`)
    assert.match(wizard, new RegExp(`\\['${id}'`), `wizard step ${id}`)
  }
  assert.ok((glossary.match(/\bT\('/g) ?? []).length >= 120, 'glossary should define at least 120 terms')
  assert.match(guide, /<StepGlossary/)
  assert.match(wizard, /#\/guide\?step=/)
  assert.doesNotMatch(view, /investment-control-center/)
  assert.match(view, /information/, 'card progress is the information completion')
  assert.ok(view.indexOf('project-enter') < view.indexOf('project-exports" role="group"'), 'enter button precedes the export icons (right side in RTL)')
})

test('wide report matrices are split into blocks for PDF and Word so no period is cut off', async () => {
  const lib = await read('../src/core/export/reportExport.ts')
  const report = await read('../src/features/projects/DetailedProjectReport.tsx')
  assert.match(lib, /export function splitWideMatrices/)
  assert.match(lib, /const undoSplit = splitWideMatrices\(root\)/)
  assert.match(lib, /splitWideMatrices\(clone\)/)
  assert.match(report, /data-fixed=\{totalLabel \? 2 : 1\}/)
})

test('Excel sheets are named after the section title (31-character safe)', async () => {
  const lib = await read('../src/core/export/reportExport.ts')
  assert.match(lib, /SHEET_TITLES/)
  const names = [...lib.matchAll(/'dr-[a-z]+': \['([^']+)', '([^']+)'\]/g)]
  assert.ok(names.length >= 16, 'every report section has a sheet name')
  for (const [, fa, en] of names) { assert.ok([...fa].length <= 31 && [...en].length <= 31, `sheet name too long: ${fa}`); assert.doesNotMatch(fa + en, /[\\/?*[\]:]/) }
})
