import type { Bi, Fmt, Lang, Status } from './types.ts'

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
export const faDigits = (text: string) => text.replace(/[0-9]/g, d => FA_DIGITS[Number(d)])
export const pick = (b: Bi | string | undefined, lang: Lang): string => (b === undefined ? '' : typeof b === 'string' ? b : b[lang])
/** Localise digits inside a free-text sentence. */
export const loc = (text: string, lang: Lang) => (lang === 'fa' ? faDigits(text) : text)

export function fmtNumber(value: number, lang: Lang, digits = 1, compact = false): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  let out: string
  if (compact && abs >= 1e9) out = (value / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 }) + (lang === 'fa' ? ' میلیارد' : 'B')
  else if (compact && abs >= 1e6) out = (value / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 }) + (lang === 'fa' ? ' میلیون' : 'M')
  else out = value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
  return lang === 'fa' ? faDigits(out).replace(/,/g, '٬') : out
}
export function fmtValue(value: number, fmt: Fmt | undefined, lang: Lang, digits?: number): string {
  if (!Number.isFinite(value)) return '—'
  switch (fmt) {
    case 'pct': return fmtNumber(value, lang, digits ?? 1) + (lang === 'fa' ? '٪' : '%')
    case 'money': return fmtNumber(value, lang, digits ?? 0, Math.abs(value) >= 1e7)
    case 'ratio': return fmtNumber(value, lang, digits ?? 2)
    case 'int': return fmtNumber(value, lang, 0)
    case 'days': return fmtNumber(value, lang, digits ?? 1)
    case 'hours': return fmtNumber(value, lang, digits ?? 1)
    case 'index': return fmtNumber(value, lang, digits ?? 0)
    default: return fmtNumber(value, lang, digits ?? 2)
  }
}
export const fmtDate = (iso: string, lang: Lang) => new Date(iso).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })

export const STATUS_LABEL: Record<Status, Bi> = {
  good: { fa: 'مطلوب', en: 'On track' },
  warn: { fa: 'نیازمند توجه', en: 'Watch' },
  bad: { fa: 'بحرانی', en: 'Critical' },
  neutral: { fa: 'نامشخص', en: 'n/a' },
}
export const CURRENCIES: { value: string; label: Bi }[] = [
  { value: 'IRR', label: { fa: 'ریال', en: 'IRR' } },
  { value: 'IRT', label: { fa: 'تومان', en: 'Toman' } },
  { value: 'MIRR', label: { fa: 'میلیون ریال', en: 'M IRR' } },
  { value: 'BIRR', label: { fa: 'میلیارد ریال', en: 'B IRR' } },
  { value: 'USD', label: { fa: 'دلار', en: 'USD' } },
  { value: 'EUR', label: { fa: 'یورو', en: 'EUR' } },
]
export const currencyLabel = (code: string, lang: Lang) => CURRENCIES.find(c => c.value === code)?.label[lang] ?? code

export function toCsv(rows: (string | number)[][]): string {
  const esc = (x: string | number) => { const s = String(x ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  return '﻿' + rows.map(row => row.map(esc).join(',')).join('\r\n')
}
