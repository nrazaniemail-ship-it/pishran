import type { ColumnDef, ModuleDef, Tables } from '../types.ts'
import { bi } from '../util.ts'
import { FLOW_KEYS, computeCapital } from '../engines/capital.ts'

const investColumns = (tables: Tables): ColumnDef[] => [
  { key: 'project', label: bi('پروژه', 'Project'), kind: 'select', options: (tables.evm ?? []).filter(p => p.name?.trim()).map(p => ({ value: p.name.trim(), label: { fa: p.name.trim(), en: p.name.trim() } })), width: 190 },
  { key: 'capex', label: bi('سرمایه‌گذاری اولیه', 'Initial capex'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 0.0001 },
  ...FLOW_KEYS.map((k, i) => ({ key: k, label: bi(`جریان نقد سال ${i + 1}`, `Cash flow Y${i + 1}`), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number' as const })),
]

export const capitalModule: ModuleDef = {
  id: 'MOD-11',
  about: bi('کنترل هزینه و زمان پروژه‌های سرمایه‌ای با EVM (CPI، SPI، EAC، ETC، VAC) و ارزیابی سبد با NPV، IRR، PI و رتبه‌بندی تحت سقف بودجه.', 'Capital project control with EVM (CPI, SPI, EAC, ETC, VAC) and portfolio appraisal with NPV, IRR, PI and ranking under a budget cap.'),
  benchmarks: bi('الگوبرداری از PMBOK و ANSI/EIA-748 برای EVM و ابزارهای Oracle Primavera، Microsoft Project و Deltek Acumen؛ رتبه‌بندی سبد به روش شاخص سودآوری (Brealey–Myers).', 'Modelled on PMBOK and ANSI/EIA-748 EVM and tools such as Oracle Primavera, Microsoft Project and Deltek Acumen; portfolio ranking by profitability index (Brealey–Myers).'),
  method: [
    bi('CPI = EV ÷ AC و SPI = EV ÷ PV؛ شاخص سبد از جمع EV و AC و PV پروژه‌ها محاسبه می‌شود (نه میانگین شاخص‌ها).', 'CPI = EV ÷ AC and SPI = EV ÷ PV; portfolio indices use summed EV, AC and PV (not averaged ratios).'),
    bi('EAC = BAC ÷ CPI، ETC = EAC − AC، VAC = BAC − EAC و TCPI = (BAC − EV) ÷ (BAC − AC).', 'EAC = BAC ÷ CPI, ETC = EAC − AC, VAC = BAC − EAC, TCPI = (BAC − EV) ÷ (BAC − AC).'),
    bi('NPV = Σ CFt ÷ (1+r)^t با جریان صفرم برابر منفی سرمایه‌گذاری؛ IRR با روش نیمه‌کردن و PI = (NPV + سرمایه‌گذاری) ÷ سرمایه‌گذاری.', 'NPV = Σ CFt ÷ (1+r)^t with year-0 flow = −capex; IRR by bisection; PI = (NPV + capex) ÷ capex.'),
    bi('رتبه‌بندی: پروژه‌های دارای NPV مثبت به ترتیب PI نزولی تا سقف بودجه انتخاب می‌شوند. امتیاز = ۴۰٪ CPI + ۲۵٪ SPI + ۳۵٪ PI.', 'Ranking: positive-NPV projects are funded by descending PI until the budget is used. Score = 40% CPI + 25% SPI + 35% PI.'),
  ],
  sections: [
    { id: 'portfolio', title: bi('پارامترهای سبد', 'Portfolio parameters'), desc: bi('نرخ تنزیل و سقف بودجه سرمایه‌ای (مبالغ به میلیارد ریال).', 'Discount rate and capital budget cap (amounts in billion IRR).'),
      fields: [
        { key: 'discountRate', label: bi('نرخ تنزیل', 'Discount rate'), unit: '%', kind: 'number', min: 0, max: 100, sample: '22' },
        { key: 'budget', label: bi('سقف بودجه سرمایه‌ای', 'Capital budget cap'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 1, sample: '12000' },
      ] },
    { id: 'evm', title: bi('ارزش کسب‌شده', 'Earned value'), desc: bi('BAC، ارزش برنامه‌ای، ارزش کسب‌شده و هزینه واقعی هر پروژه تا تاریخ گزارش.', 'BAC, planned value, earned value and actual cost of each project at the status date.'),
      tables: [{ key: 'evm', title: bi('پروژه‌های سرمایه‌ای', 'Capital projects'), minRows: 1, maxRows: 30,
        columns: [
          { key: 'name', label: bi('پروژه', 'Project'), kind: 'text', width: 200 },
          { key: 'bac', label: bi('بودجه کل (BAC)', 'Budget at completion'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 0.0001, sum: true },
          { key: 'pv', label: bi('ارزش برنامه‌ای (PV)', 'Planned value'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 0.0001, sum: true },
          { key: 'ev', label: bi('ارزش کسب‌شده (EV)', 'Earned value'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 0, sum: true },
          { key: 'ac', label: bi('هزینه واقعی (AC)', 'Actual cost'), unit: bi('میلیارد ریال', 'B IRR'), kind: 'number', min: 0.0001, sum: true },
        ],
        sampleRows: [
          { name: 'توسعه فولادسازی – کوره قوس دوم', bac: '4200', pv: '3000', ev: '2700', ac: '2950' },
          { name: 'نورد میلگرد جدید', bac: '2800', pv: '2200', ev: '2300', ac: '2150' },
          { name: 'واحد احیای مستقیم', bac: '9000', pv: '5400', ev: '4700', ac: '5600' },
          { name: 'نیروگاه خورشیدی ۵۰ مگاواتی', bac: '1500', pv: '1200', ev: '1150', ac: '1100' },
          { name: 'تصفیه و بازچرخانی آب', bac: '900', pv: '900', ev: '880', ac: '860' },
        ] }] },
    { id: 'invest', title: bi('سرمایه‌گذاری و جریان نقد', 'Investment & cash flows'), desc: bi('برای هر پروژه دقیقاً یک ردیف: سرمایه‌گذاری اولیه و جریان نقد خالص شش سال بهره‌برداری.', 'Exactly one row per project: initial capex and six years of net operating cash flow.'),
      tables: [{ key: 'invest', title: bi('جریان‌های نقدی', 'Cash flows'), minRows: 1, maxRows: 30, columns: investColumns,
        sampleRows: [
          { project: 'توسعه فولادسازی – کوره قوس دوم', capex: '4200', cf1: '800', cf2: '1800', cf3: '2400', cf4: '2700', cf5: '2800', cf6: '2800' },
          { project: 'نورد میلگرد جدید', capex: '2800', cf1: '800', cf2: '1250', cf3: '1550', cf4: '1700', cf5: '1700', cf6: '1700' },
          { project: 'واحد احیای مستقیم', capex: '9000', cf1: '0', cf2: '2400', cf3: '4200', cf4: '4800', cf5: '5000', cf6: '5000' },
          { project: 'نیروگاه خورشیدی ۵۰ مگاواتی', capex: '1500', cf1: '450', cf2: '550', cf3: '550', cf4: '550', cf5: '550', cf6: '550' },
          { project: 'تصفیه و بازچرخانی آب', capex: '900', cf1: '180', cf2: '260', cf3: '290', cf4: '310', cf5: '310', cf6: '310' },
        ] }] },
  ],
  compute: computeCapital,
}
