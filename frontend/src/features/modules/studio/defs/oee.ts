import type { ColumnDef, ModuleDef, Tables } from '../types.ts'
import { bi } from '../util.ts'
import { LOSS_INPUT_CATEGORIES, LOSS_LABEL, computeOee } from '../engines/oee.ts'

const lossColumns = (tables: Tables): ColumnDef[] => [
  { key: 'line', label: bi('خط / تجهیز', 'Line / equipment'), kind: 'select', options: (tables.lines ?? []).filter(l => l.name?.trim()).map(l => ({ value: l.name.trim(), label: { fa: l.name.trim(), en: l.name.trim() } })), width: 160 },
  { key: 'category', label: bi('گروه زیان', 'Loss category'), kind: 'select', options: LOSS_INPUT_CATEGORIES.map(c => ({ value: c, label: LOSS_LABEL[c] })), width: 170 },
  { key: 'value', label: bi('مقدار (ساعت یا تن)', 'Value (hours or tonnes)'), unit: bi('ساعت؛ برای ضایعات راه‌اندازی تن', 'h; tonnes for startup rejects'), kind: 'number', min: 0 },
]

export const oeeModule: ModuleDef = {
  id: 'MOD-03',
  about: bi('محاسبه OEE، TEEP و شش زیان بزرگ برای خطوط تولید فولاد با آبشار تلفات و پارتو.', 'OEE, TEEP and the six big losses for steel production lines, with loss waterfall and Pareto.'),
  benchmarks: bi('الگوبرداری از استاندارد Nakajima/SEMI E79 و ابزارهای Vorne XL، Siemens Opcenter و Plex؛ هدف کلاس جهانی ۸۵٪.', 'Modelled on Nakajima / SEMI E79 and tools such as Vorne XL, Siemens Opcenter and Plex; world-class target 85%.'),
  method: [
    bi('دسترس‌پذیری = (زمان برنامه‌ریزی − خرابی − تعویض) ÷ زمان برنامه‌ریزی.', 'Availability = (planned − breakdown − setup) ÷ planned time.'),
    bi('کارایی = (سیکل ایده‌آل × کل تولید) ÷ زمان کارکرد؛ توقف‌های کوتاه و کاهش سرعت در آن لحاظ می‌شود.', 'Performance = (ideal cycle × total count) ÷ operating time; minor stops and reduced speed sit inside it.'),
    bi('کیفیت = تولید سالم ÷ کل تولید؛ OEE = A × P × Q و TEEP = OEE × (زمان برنامه‌ریزی ÷ زمان تقویمی).', 'Quality = good ÷ total; OEE = A × P × Q; TEEP = OEE × (planned ÷ calendar time).'),
    bi('زمان مولد + شش زیان = زمان برنامه‌ریزی؛ باقیمانده‌ای وجود ندارد.', 'Productive time + six losses = planned time, no residual.'),
  ],
  sections: [
    { id: 'period', title: bi('دوره', 'Period'), desc: bi('ساعات تقویمی دوره برای محاسبه TEEP.', 'Calendar hours of the period for TEEP.'),
      fields: [{ key: 'calendarHours', label: bi('ساعات تقویمی دوره', 'Calendar hours'), unit: bi('ساعت', 'h'), kind: 'number', min: 1, sample: '720' }] },
    { id: 'lines', title: bi('خطوط و تولید', 'Lines & output'), desc: bi('زمان برنامه‌ریزی‌شده، سیکل ایده‌آل و تولید هر خط.', 'Planned time, ideal cycle and output per line.'),
      tables: [{ key: 'lines', title: bi('خطوط تولید', 'Production lines'), minRows: 1, maxRows: 30,
        columns: [
          { key: 'name', label: bi('نام خط', 'Line'), kind: 'text', width: 160 },
          { key: 'planned', label: bi('زمان برنامه‌ریزی', 'Planned time'), unit: bi('ساعت', 'h'), kind: 'number', min: 1 },
          { key: 'ideal', label: bi('سیکل ایده‌آل', 'Ideal cycle'), unit: bi('دقیقه/تن', 'min/t'), kind: 'number', min: 0.0001 },
          { key: 'total', label: bi('کل تولید', 'Total count'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'good', label: bi('تولید سالم', 'Good count'), unit: bi('تن', 't'), kind: 'number', min: 0 },
        ],
        sampleRows: [
          { name: 'کوره قوس الکتریکی', planned: '690', ideal: '1.5', total: '22500', good: '22000' },
          { name: 'نورد میلگرد ۱', planned: '650', ideal: '2.4', total: '13000', good: '12600' },
          { name: 'نورد تیرآهن ۲', planned: '600', ideal: '3', total: '9800', good: '9500' },
        ] }] },
    { id: 'losses', title: bi('توقفات و ضایعات', 'Downtime & rejects'), desc: bi('خرابی، تعویض و توقف کوتاه به ساعت؛ ضایعات راه‌اندازی به تن. کاهش سرعت و ضایعات تولید محاسبه می‌شوند.', 'Breakdown, changeover and minor stops in hours; startup rejects in tonnes. Reduced speed and production rejects are computed.'),
      tables: [{ key: 'losses', title: bi('ردیف‌های تلفات', 'Loss rows'), minRows: 1, maxRows: 120, columns: lossColumns,
        sampleRows: [
          { line: 'کوره قوس الکتریکی', category: 'breakdown', value: '40' }, { line: 'کوره قوس الکتریکی', category: 'setup', value: '20' }, { line: 'کوره قوس الکتریکی', category: 'minorStops', value: '20' },
          { line: 'نورد میلگرد ۱', category: 'breakdown', value: '30' }, { line: 'نورد میلگرد ۱', category: 'setup', value: '25' }, { line: 'نورد میلگرد ۱', category: 'minorStops', value: '18' }, { line: 'نورد میلگرد ۱', category: 'startupRejects', value: '150' },
          { line: 'نورد تیرآهن ۲', category: 'breakdown', value: '45' }, { line: 'نورد تیرآهن ۲', category: 'setup', value: '30' }, { line: 'نورد تیرآهن ۲', category: 'minorStops', value: '12' }, { line: 'نورد تیرآهن ۲', category: 'startupRejects', value: '100' },
        ] }] },
  ],
  compute: computeOee,
}
