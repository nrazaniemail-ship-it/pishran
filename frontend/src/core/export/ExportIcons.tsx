import type { ReportFormat } from './reportExport'

/** Small recognisable format symbols (PDF, Word, Excel) used on project cards and the report export bar. */
export function FormatIcon({ format, size = 22 }: { format: ReportFormat; size?: number }) {
  const spec = { pdf: { bg: '#d93025', label: 'PDF' }, word: { bg: '#185abd', label: 'W' }, excel: { bg: '#107c41', label: 'X' } }[format]
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={'format-icon format-icon-' + format}>
    <path d="M5 2h9l5 5v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill={spec.bg}/>
    <path d="M14 2l5 5h-4a1 1 0 0 1-1-1z" fill="#fff" opacity=".35"/>
    <text x="11" y="17" textAnchor="middle" fontSize={format === 'pdf' ? 6.2 : 9} fontWeight="700" fill="#fff" fontFamily="Arial,sans-serif">{spec.label}</text>
  </svg>
}

export const FORMAT_LABELS: Record<ReportFormat, { fa: string; en: string }> = {
  pdf: { fa: 'خروجی PDF کل گزارش نهایی', en: 'Export full final report as PDF' },
  word: { fa: 'خروجی Word کل گزارش نهایی', en: 'Export full final report as Word' },
  excel: { fa: 'خروجی Excel کل گزارش نهایی', en: 'Export full final report as Excel' },
}
