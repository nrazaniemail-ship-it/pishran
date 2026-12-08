import type { ModuleDef } from '../types.ts'
import { bi } from '../util.ts'
import { computeMaintenance } from '../engines/maintenance.ts'

export const maintenanceModule: ModuleDef = {
  id: 'MOD-06',
  about: bi('قابلیت اطمینان و نگهداری تجهیزات: MTBF/MTTR، دسترس‌پذیری، انطباق PM، سهم کار برنامه‌ریزی‌شده، هزینه نت نسبت به ارزش جایگزینی و تجهیزات بدکار.', 'Asset reliability and maintenance performance: MTBF/MTTR, availability, PM compliance, planned-work share, maintenance cost vs replacement value and bad actors.'),
  benchmarks: bi('الگوبرداری از SAP PM/Predictive Asset Insights، IBM Maximo و Fiix؛ تعاریف طبق SMRP Best Practices و EN 15341 (شاخص‌های کلیدی نگهداری).', 'Modelled on SAP PM / Predictive Asset Insights, IBM Maximo and Fiix; definitions follow SMRP Best Practices and EN 15341 maintenance KPIs.'),
  method: [
    bi('MTBF = ساعت کارکرد ÷ تعداد خرابی؛ MTTR = ساعت تعمیر ÷ تعداد خرابی.', 'MTBF = operating hours ÷ failures; MTTR = repair hours ÷ failures.'),
    bi('دسترس‌پذیری ذاتی = MTBF ÷ (MTBF + MTTR)؛ دسترس‌پذیری ناوگان از MTBF و MTTR کل محاسبه می‌شود و نسخهٔ وزنی با وزن ۳/۲/۱ برای حساسیت A/B/C است.', 'Inherent availability = MTBF ÷ (MTBF + MTTR); fleet value uses total MTBF/MTTR; the weighted version uses 3/2/1 for criticality A/B/C.'),
    bi('انطباق PM = دستورکار انجام‌شده ÷ برنامه‌ریزی‌شده؛ سهم کار برنامه‌ریزی‌شده = ساعت PM ÷ (PM + اصلاحی).', 'PM compliance = completed ÷ scheduled work orders; planned share = PM hours ÷ (PM + corrective hours).'),
    bi('هزینه نت به ارزش جایگزینی = هزینهٔ دوره × ۱۲/ماه ÷ ارزش جایگزینی؛ هزینه توقف = ساعت توقف × زیان هر ساعت.', 'Maintenance cost / RAV = period cost × 12/months ÷ replacement value; downtime cost = downtime hours × loss per hour.'),
    bi('قابلیت اطمینان با مدل نمایی R(t) = e^(−t/MTBF).', 'Reliability uses the exponential model R(t) = e^(−t/MTBF).'),
  ],
  sections: [
    { id: 'period', title: bi('دوره و مأموریت', 'Period & mission'), desc: bi('طول دورهٔ داده‌ها و زمان مأموریت برای قابلیت اطمینان.', 'Data period and mission time for reliability.'),
      fields: [
        { key: 'periodMonths', label: bi('طول دوره', 'Period length'), unit: bi('ماه', 'months'), kind: 'number', min: 1, max: 60, sample: '12' },
        { key: 'missionHours', label: bi('زمان مأموریت', 'Mission time'), unit: bi('ساعت', 'h'), kind: 'number', min: 1, sample: '168' },
      ] },
    { id: 'assets', title: bi('تجهیزات', 'Assets'), desc: bi('برای هر تجهیز، خرابی‌ها، توقف، کار نت و هزینه‌ها را وارد کنید.', 'Enter failures, downtime, maintenance work and cost for each asset.'),
      tables: [{ key: 'assets', title: bi('فهرست تجهیزات', 'Asset list'), minRows: 1, maxRows: 60,
        columns: [
          { key: 'name', label: bi('تجهیز', 'Asset'), kind: 'text', width: 170 },
          { key: 'crit', label: bi('حساسیت', 'Criticality'), kind: 'select', options: [{ value: 'A', label: bi('A (حیاتی)', 'A (critical)') }, { value: 'B', label: bi('B (مهم)', 'B (important)') }, { value: 'C', label: bi('C (عادی)', 'C (standard)') }], width: 110 },
          { key: 'rav', label: bi('ارزش جایگزینی', 'Replacement value'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'opHours', label: bi('ساعت کارکرد', 'Operating hours'), unit: bi('ساعت', 'h'), kind: 'number', min: 0 },
          { key: 'failures', label: bi('تعداد خرابی', 'Failures'), kind: 'number', min: 0 },
          { key: 'downHours', label: bi('ساعت توقف', 'Downtime'), unit: bi('ساعت', 'h'), kind: 'number', min: 0 },
          { key: 'repairHours', label: bi('ساعت تعمیر', 'Repair hours'), unit: bi('ساعت', 'h'), kind: 'number', min: 0 },
          { key: 'pmHours', label: bi('ساعت PM', 'PM hours'), unit: bi('ساعت', 'h'), kind: 'number', min: 0 },
          { key: 'cmHours', label: bi('ساعت اصلاحی', 'Corrective hours'), unit: bi('ساعت', 'h'), kind: 'number', min: 0 },
          { key: 'woDone', label: bi('دستورکار انجام‌شده', 'Work orders done'), kind: 'number', min: 0 },
          { key: 'woSched', label: bi('دستورکار برنامه‌ریزی‌شده', 'Work orders scheduled'), kind: 'number', min: 0 },
          { key: 'costLabor', label: bi('هزینه نیروی انسانی', 'Labour cost'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'costSpares', label: bi('هزینه قطعات', 'Spares cost'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'costContract', label: bi('هزینه پیمانکار', 'Contractor cost'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'lossPerH', label: bi('زیان تولید هر ساعت', 'Production loss per hour'), unit: '{currency}', kind: 'number', min: 0 },
        ],
        sampleRows: [
          { name: 'کوره قوس الکتریکی', crit: 'A', rav: '900000000000', opHours: '7800', failures: '9', downHours: '230', repairHours: '150', pmHours: '620', cmHours: '210', woDone: '58', woSched: '62', costLabor: '9000000000', costSpares: '14000000000', costContract: '6000000000', lossPerH: '1800000000' },
          { name: 'ریخته‌گری پیوسته', crit: 'A', rav: '650000000000', opHours: '7900', failures: '6', downHours: '120', repairHours: '85', pmHours: '480', cmHours: '120', woDone: '47', woSched: '50', costLabor: '6500000000', costSpares: '9000000000', costContract: '3000000000', lossPerH: '1500000000' },
          { name: 'نورد گرم', crit: 'A', rav: '1100000000000', opHours: '7600', failures: '14', downHours: '380', repairHours: '260', pmHours: '700', cmHours: '420', woDone: '70', woSched: '84', costLabor: '12000000000', costSpares: '21000000000', costContract: '9000000000', lossPerH: '1200000000' },
          { name: 'جرثقیل سقفی ۵۰ تنی', crit: 'B', rav: '90000000000', opHours: '8200', failures: '4', downHours: '48', repairHours: '36', pmHours: '160', cmHours: '40', woDone: '24', woSched: '24', costLabor: '900000000', costSpares: '1200000000', costContract: '400000000', lossPerH: '300000000' },
          { name: 'پمپ‌های آب خنک‌کننده', crit: 'B', rav: '60000000000', opHours: '8400', failures: '7', downHours: '70', repairHours: '45', pmHours: '210', cmHours: '90', woDone: '36', woSched: '40', costLabor: '700000000', costSpares: '1100000000', costContract: '300000000', lossPerH: '250000000' },
          { name: 'کمپرسور هوای فشرده', crit: 'C', rav: '35000000000', opHours: '8500', failures: '3', downHours: '30', repairHours: '22', pmHours: '120', cmHours: '25', woDone: '18', woSched: '18', costLabor: '350000000', costSpares: '600000000', costContract: '150000000', lossPerH: '80000000' },
        ] }] },
  ],
  compute: computeMaintenance,
}
