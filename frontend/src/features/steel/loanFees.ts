/**
 * COMFAR loan fees (Reference Manual VII.R.2, Table 11 and Table 20).
 *   agency     : rate x each positive disbursement, paid at each disbursement
 *   guarantee  : rate p.a. x total loan up to the disbursement/payment (including the current
 *                disbursement, excluding the current repayment), paid together with interest
 *   commitment : rate p.a. x balance of the loan not yet disbursed, paid together with interest
 *   other      : rate x total amount of the loan, paid at the first disbursement
 * Fees are paid when due (expensed); they are never capitalised.
 */
export type LoanFeeKind = 'agency' | 'guarantee' | 'commitment' | 'other'
export type LoanFeeSpec = { type: LoanFeeKind | null; ratePercent: number | null }
export type LoanFeePeriod = { startDate: string; endDate: string; days: number }
export type LoanFeeScheduleRow = { openingBalance: number; drawdown: number; capitalizedInterest: number }
export type LoanFeeEvent = { date: string; amount: number; treatment: 'expense'; label: string }

const DAY = 86400000
const utc = (iso: string) => Date.parse(iso.slice(0, 10) + 'T00:00:00Z')

/**
 * Integral of the undisbursed commitment over one period, in balance-days, honouring the
 * exact disbursement dates (a drawdown reduces the undisbursed balance from its date).
 */
export function undisbursedBalanceDays(
  period: LoanFeePeriod,
  drawdowns: { date: string; amount: number }[],
  totalCommitment: number,
): number {
  const start = utc(period.startDate), end = utc(period.endDate) + DAY // end date inclusive
  const sorted = [...drawdowns].sort((a, b) => a.date.localeCompare(b.date))
  let drawnBefore = 0
  for (const item of sorted) if (utc(item.date) < start) drawnBefore += item.amount
  let cursor = start, balance = Math.max(0, totalCommitment - drawnBefore), total = 0
  for (const item of sorted) {
    const at = utc(item.date)
    if (at < start || at >= end) continue
    total += balance * (at - cursor) / DAY
    balance = Math.max(0, balance - item.amount)
    cursor = at
  }
  return total + balance * (end - cursor) / DAY
}

export function buildLoanFeeEvents(
  fees: LoanFeeSpec[],
  periods: LoanFeePeriod[],
  rows: LoanFeeScheduleRow[],
  drawdowns: { date: string; amount: number }[],
  dayCountBasis: 360 | 365,
  openingBalance = 0,
): LoanFeeEvent[] {
  const events: LoanFeeEvent[] = []
  const totalCommitment = drawdowns.reduce((sum, item) => sum + item.amount, 0)
  const firstDisbursement = drawdowns.length ? [...drawdowns].sort((a, b) => a.date.localeCompare(b.date))[0].date : null
  for (const fee of fees) {
    const rate = fee.ratePercent
    if (!fee.type || rate === null || !Number.isFinite(rate) || rate <= 0) continue
    const push = (date: string, amount: number) => { if (Number.isFinite(amount) && amount > 1e-9) events.push({ date, amount, treatment: 'expense', label: fee.type + ' fee' }) }
    if (fee.type === 'agency') {
      for (const item of drawdowns) push(item.date, item.amount * rate / 100)
    } else if (fee.type === 'other') {
      if (firstDisbursement) push(firstDisbursement, (totalCommitment + openingBalance) * rate / 100)
    } else if (fee.type === 'guarantee') {
      periods.forEach((period, index) => {
        const row = rows[index]; if (!row) return
        const base = row.openingBalance + row.drawdown + row.capitalizedInterest // before the current repayment
        push(period.endDate, base * rate / 100 * period.days / dayCountBasis)
      })
    } else if (fee.type === 'commitment') {
      periods.forEach(period => {
        push(period.endDate, undisbursedBalanceDays(period, drawdowns, totalCommitment) * rate / 100 / dayCountBasis)
      })
    }
  }
  return events
}
