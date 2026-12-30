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
