import * as XLSX from 'xlsx'

/**
 * Whole-report export (PDF / Word / Excel) for a rendered report root such as the COMFAR-ordered output report.
 * The report is exported from what is on screen, so the file always matches the report the user sees.
 */
export type ReportFormat = 'pdf' | 'word' | 'excel'

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

const cleanName = (value: string) => value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'report'

/** Converts a displayed number (Persian digits, grouping, minus sign, percent) back to a real number; other text stays text. */
export function parseDisplayedNumber(raw: string): number | string {
  const text = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim()
  if (!text || text === '—') return ''
  const ascii = text
    .replace(/[۰-۹]/g, d => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[٬,\u00a0\s]/g, '')
    .replace(/٫/g, '.')
    .replace(/[−–]/g, '-')
  const match = /^(-?\d+(?:\.\d+)?)(%?)$/.exec(ascii)
  if (!match) return text
  return Number(match[1])
}

const cellText = (cell: Element) => ((cell as HTMLElement).innerText ?? cell.textContent ?? '').replace(/\s+/g, ' ').trim()

function tableToRows(table: HTMLTableElement): (string | number)[][] {
  return Array.from(table.querySelectorAll('tr')).map(tr => Array.from(tr.children).map(cell => {
    const isHeading = cell.tagName === 'TH' && (cell.closest('thead') !== null || cell.getAttribute('scope') === 'row')
    const value = cellText(cell)
    return isHeading ? value : parseDisplayedNumber(value)
  }))
}

function sectionRows(section: Element): (string | number)[][] {
  const rows: (string | number)[][] = []
  const heading = section.querySelector('.dr-title, h3, h2')
  if (heading) rows.push([stripNumber(cellText(heading))], [])
  Array.from(section.children).forEach(child => {
    if (child === heading) return
    if (child.matches('h4')) { rows.push([], [cellText(child)]); return }
    if (child.matches('dl')) { Array.from(child.children).forEach(item => rows.push([cellText(item.querySelector('dt') ?? item), cellText(item.querySelector('dd') ?? item)])); return }
    if (child.matches('table')) { rows.push(...tableToRows(child as HTMLTableElement), []); return }
    const tables = child.querySelectorAll('table')
    if (tables.length) { tables.forEach(table => rows.push(...tableToRows(table as HTMLTableElement), [])); return }
    const text = cellText(child)
    if (text && !child.matches('.dr-bars')) rows.push([text])
  })
  return rows
}

/** Excel sheet names equal the section title (31-character limit, no characters Excel forbids). Long titles use a shortened wording that keeps the same meaning. */
const SHEET_TITLES: Record<string, [string, string]> = {
  'dr-summary': ['جدول خلاصه عملکرد پروژه', 'Performance summary'],
  'dr-fixed': ['هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment costs'],
  'dr-preprod': ['مخارج پیش از تولید', 'Pre-production expenditure'],
  'dr-wc': ['سرمایه در گردش خالص', 'Net working capital'],
  'dr-invest': ['هزینه‌ها و کل سرمایه‌گذاری', 'Total investment'],
  'dr-cost': ['بهای تمام‌شده سالانه محصولات', 'Annual product cost'],
  'dr-sales': ['برنامه فروش و تولید', 'Sales and production'],
  'dr-fincash': ['جریانات نقدی مالی', 'Financial cash flow'],
  'dr-debt': ['بدهی‌ها و مانده بدهی', 'Debts and balance'],
  'dr-plan': ['جریان نقدی برنامه‌ریزی مالی', 'Planning cash flow'],
  'dr-disc': ['وجوه نقد تنزیل‌شده و NPV', 'Discounted cash flow and NPV'],
  'dr-equity': ['تنزیل‌شده حقوق صاحبان سهام', 'Discounted equity flows'],
  'dr-pnl': ['صورتحساب سود و زیان', 'Income statement'],
  'dr-bs': ['ترازنامه پیش‌بینی‌شده', 'Projected balance sheet'],
  'dr-ratios': ['نسبت‌های مالی و کارایی', 'Financial ratios'],
  'dr-charts': ['نمودارهای مالی', 'Financial charts'],
  'dr-notes': ['یادداشت‌ها و منابع', 'Notes and sources'],
}
const stripNumber = (title: string) => title.replace(/^[\s\d۰-۹٠-٩]+[.\-–)]\s*/, '').trim()
const sheetName = (preferred: string, used: Set<string>) => {
  const base = preferred.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Sheet'
  let name = base
  let n = 1
  while (used.has(name.toLowerCase())) { n += 1; name = base.slice(0, 31 - String(n).length - 1) + '-' + n }
  used.add(name.toLowerCase())
  return name
}

export function buildReportWorkbook(root: HTMLElement, title: string, language: 'fa' | 'en'): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const used = new Set<string>()
  const toc = Array.from(root.querySelectorAll('.dr-toc li')).map(li => cellText(li))
  const cover = XLSX.utils.aoa_to_sheet([[title], [language === 'en' ? 'COMFAR-ordered output report' : 'گزارش خروجی به ترتیب کامفار'], [new Date().toISOString().slice(0, 10)], [], [language === 'en' ? 'Contents' : 'فهرست'], ...toc.map(item => [item])])
  cover['!cols'] = [{ wch: 70 }]
  XLSX.utils.book_append_sheet(wb, cover, sheetName(language === 'en' ? 'Contents' : 'فهرست', used))
  Array.from(root.querySelectorAll('.dr-section')).forEach(section => {
    if (section.id === 'dr-charts') return // charts are images; their data lives in the cash-flow, income-statement and ratio sheets
    const rows = sectionRows(section)
    const sheet = XLSX.utils.aoa_to_sheet(rows)
    const widest = rows.reduce((max, row) => Math.max(max, row.length), 0)
    sheet['!cols'] = Array.from({ length: widest }, (_, column) => ({ wch: column === 0 ? 42 : 16 }))
    const mapped = SHEET_TITLES[section.id]
    XLSX.utils.book_append_sheet(wb, sheet, sheetName(mapped ? mapped[language === 'en' ? 1 : 0] : stripNumber(cellText(section.querySelector('.dr-title') ?? section)), used))
  })
  if (language === 'fa') wb.Workbook = { Views: wb.SheetNames.map(() => ({ RTL: true })) }
  return wb
}

export function buildWordHtml(root: HTMLElement, title: string, language: 'fa' | 'en'): string {
  const clone = root.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.dr-bars, .dr-chart, .dr-toc a').forEach(element => { if (element.matches('.dr-bars, .dr-chart')) element.remove(); else element.replaceWith(...Array.from(element.childNodes)) })
  clone.querySelectorAll<HTMLElement>('table.dr-matrix[style]').forEach(table => table.removeAttribute('style'))
  // detached clone: split first (the originals are removed afterwards)
  const blocksCreated = splitWideMatrices(clone)
  void blocksCreated
  clone.querySelectorAll('table.dr-matrix').forEach(table => { if ((table as HTMLElement).style.display === 'none') table.remove() })
  clone.querySelectorAll('[style]').forEach(element => element.removeAttribute('style'))
  const dir = language === 'en' ? 'ltr' : 'rtl'
  const css = `@page WordSection1{size:841.9pt 595.3pt;mso-page-orientation:landscape;margin:36pt}div.WordSection1{page:WordSection1}
body{font-family:Vazirmatn,Tahoma,Arial,sans-serif;direction:${dir};font-size:10pt}h2{font-size:18pt}h3{font-size:13pt;border-bottom:1px solid #444;margin-top:18pt}h4{font-size:11pt}
table{border-collapse:collapse;margin:6pt 0}th,td{border:1px solid #999;padding:2pt 4pt;font-size:8pt;text-align:${language === 'en' ? 'left' : 'right'}}th{background:#e8eef0}tr.dr-strong td,tr.dr-strong th{font-weight:bold}section{page-break-before:always}header+section{page-break-before:auto}`
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>${css}</style></head><body dir="${dir}"><div class="WordSection1">${clone.innerHTML}</div></body></html>`
}


/** Period columns per printed/Word table. Wider matrices are split into consecutive blocks that repeat the label (and total) columns, so no period is cut off by the paper width. */
export const PERIODS_PER_BLOCK = 10

function splitMatrixTable(table: HTMLTableElement, perBlock: number): HTMLTableElement[] | null {
  const headRow = table.tHead?.rows[0]
  if (!headRow) return null
  const fixed = Number(table.dataset.fixed ?? '1')
  const periods = headRow.cells.length - fixed
  if (periods <= perBlock) return null
  const blocks: HTMLTableElement[] = []
  for (let start = 0; start < periods; start += perBlock) {
    const end = Math.min(periods, start + perBlock)
    const block = table.cloneNode(false) as HTMLTableElement
    block.removeAttribute('id')
    block.dataset.splitBlock = 'true'
    const keep = (row: HTMLTableRowElement) => {
      const copy = row.cloneNode(false) as HTMLTableRowElement
      Array.from(row.cells).forEach((cell, index) => { if (index < fixed || (index >= fixed + start && index < fixed + end)) copy.appendChild(cell.cloneNode(true)) })
      return copy
    }
    const caption = document.createElement('caption')
    caption.className = 'dr-block-caption'
    caption.textContent = (headRow.cells[fixed + start]?.textContent ?? '') + ' – ' + (headRow.cells[fixed + end - 1]?.textContent ?? '')
    block.appendChild(caption)
    const head = document.createElement('thead')
    head.appendChild(keep(headRow))
    block.appendChild(head)
    const body = document.createElement('tbody')
    Array.from(table.tBodies[0]?.rows ?? []).forEach(row => body.appendChild(keep(row)))
    block.appendChild(body)
    blocks.push(block)
  }
  return blocks
}

/** Splits every wide matrix inside `root` into blocks. Returns an undo function (print) — for a detached clone (Word) the change is simply kept. */
export function splitWideMatrices(root: HTMLElement, perBlock = PERIODS_PER_BLOCK): () => void {
  const undo: (() => void)[] = []
  Array.from(root.querySelectorAll<HTMLTableElement>('table.dr-matrix')).forEach(table => {
    const blocks = splitMatrixTable(table, perBlock)
    if (!blocks) return
    const previous = table.style.display
    table.style.display = 'none'
    let anchor: Element = table
    blocks.forEach(block => { anchor.after(block); anchor = block })
    undo.push(() => { blocks.forEach(block => block.remove()); table.style.display = previous })
  })
  return () => undo.forEach(fn => fn())
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function printRoot(root: HTMLElement, title: string, projectId: string) {
  const printTitle = document.createElement('h1')
  printTitle.className = 'module-export-print-title'
  printTitle.textContent = title
  const printId = document.createElement('p')
  printId.className = 'module-export-print-project-id'
  printId.textContent = projectId ? 'Project ID: ' + projectId : ''
  root.prepend(printId)
  root.prepend(printTitle)
  const undoSplit = splitWideMatrices(root)
  root.classList.add('module-export-print-target')
  document.body.classList.add('module-export-printing')
  const cleanup = () => {
    undoSplit()
    root.classList.remove('module-export-print-target')
    document.body.classList.remove('module-export-printing')
    printTitle.remove()
    printId.remove()
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
}

export function exportReportRoot(root: HTMLElement, format: ReportFormat, options: { title: string; projectId?: string; language?: 'fa' | 'en' }) {
  const language = options.language ?? 'fa'
  const stamp = new Date().toISOString().slice(0, 10)
  const base = cleanName(options.title + '-' + (language === 'en' ? 'report' : 'گزارش-نهایی')) + '-' + stamp
  if (format === 'excel') { XLSX.writeFile(buildReportWorkbook(root, options.title, language), base + '.xlsx'); return }
  if (format === 'word') { download(new Blob(['\ufeff', buildWordHtml(root, options.title, language)], { type: 'application/msword' }), base + '.doc'); return }
  printRoot(root, options.title, options.projectId ?? '')
}

/** One-shot hand-off from the project card: the card stores the wanted format, the wizard performs it once the report is on screen. */
const PENDING_KEY = 'pishran:pending-report-export'
export type PendingReportExport = { projectId: string; format: ReportFormat }
export function requestReportExport(projectId: string, format: ReportFormat) {
  try { window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ projectId, format })) } catch { /* private mode: the user can export from step 10 */ }
}
export function readPendingReportExport(projectId: string): PendingReportExport | null {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) ?? 'null') as PendingReportExport | null
    return parsed && parsed.projectId === projectId && ['pdf', 'word', 'excel'].includes(parsed.format) ? parsed : null
  } catch { return null }
}
export function clearPendingReportExport() {
  try { window.sessionStorage.removeItem(PENDING_KEY) } catch { /* ignore */ }
}
