import type { ModuleDef } from '../types.ts'
import { bi } from '../util.ts'
import { PERSPECTIVES, PERSPECTIVE_LABEL, computeKpi } from '../engines/kpi.ts'

export const kpiModule: ModuleDef = {
  id: 'MOD-04',
  about: bi('کارت امتیازی متوازن برای کارخانه فولاد: شاخص‌های وزن‌دار در چهار منظر، تحقق نسبت به هدف، امتیاز کلی و رادار.', 'Balanced scorecard for a steel plant: weighted KPIs across four perspectives, attainment vs target, overall score and radar.'),
  benchmarks: bi('الگوبرداری از کارت امتیازی متوازن کاپلان و نورتون، ISO 22400 برای KPIهای تولید و ابزارهایی مانند Power BI Scorecards، ClearPoint و Qlik.', 'Modelled on Kaplan & Norton balanced scorecard, ISO 22400 manufacturing KPIs and tools such as Power BI Scorecards, ClearPoint and Qlik.'),
  method: [
    bi('تحقق شاخص «بیشتر بهتر» = واقعی ÷ هدف × ۱۰۰ و برای «کمتر بهتر» = هدف ÷ واقعی × ۱۰۰.', 'Attainment = actual ÷ target × 100 for higher-is-better, target ÷ actual × 100 for lower-is-better.'),
    bi('تحقق هر شاخص بین ۰ و سقف تحقق محدود می‌شود تا یک شاخص عالی ضعف دیگران را پنهان نکند.', 'Each attainment is limited between 0 and the cap so one excellent KPI cannot hide weak ones.'),
    bi('امتیاز کلی = Σ(وزن × تحقق) ÷ Σ وزن؛ امتیاز ۰ تا ۱۰۰ همان امتیاز کلی محدود به ۱۰۰ است.', 'Overall score = Σ(weight × attainment) ÷ Σ weight; the 0–100 score is the overall limited to 100.'),
    bi('تحقق هر منظر میانگین وزنی شاخص‌های همان منظر است و در رادار نمایش داده می‌شود.', 'Perspective attainment is the weighted mean of its KPIs and is drawn on the radar.'),
  ],
  sections: [
    { id: 'settings', title: bi('تنظیمات', 'Settings'), desc: bi('سقف تحقق هر شاخص.', 'Cap on each KPI attainment.'),
      fields: [{ key: 'attainCap', label: bi('سقف تحقق', 'Attainment cap'), unit: '%', kind: 'number', min: 100, max: 300, sample: '120' }] },
    { id: 'kpis', title: bi('جدول شاخص‌ها', 'KPI table'), desc: bi('هر شاخص با منظر، جهت بهبود، وزن، هدف و مقدار واقعی.', 'Each KPI with perspective, direction, weight, target and actual.'),
      tables: [{ key: 'kpis', title: bi('شاخص‌های عملکرد', 'Performance indicators'), minRows: 1, maxRows: 40,
        columns: [
          { key: 'name', label: bi('شاخص', 'KPI'), kind: 'text', width: 200 },
          { key: 'perspective', label: bi('منظر', 'Perspective'), kind: 'select', options: PERSPECTIVES.map(p => ({ value: p, label: PERSPECTIVE_LABEL[p] })), width: 150 },
          { key: 'unit', label: bi('واحد', 'Unit'), kind: 'text', required: false, width: 90 },
          { key: 'direction', label: bi('جهت بهبود', 'Direction'), kind: 'select', options: [{ value: 'higher', label: bi('بیشتر بهتر', 'Higher is better') }, { value: 'lower', label: bi('کمتر بهتر', 'Lower is better') }], width: 130 },
          { key: 'weight', label: bi('وزن', 'Weight'), kind: 'number', min: 0.0001 },
          { key: 'target', label: bi('هدف', 'Target'), kind: 'number', min: 0.0001 },
          { key: 'actual', label: bi('واقعی', 'Actual'), kind: 'number', min: 0 },
        ],
        sampleRows: [
          { name: 'حاشیه سود ناخالص', perspective: 'financial', unit: '%', direction: 'higher', weight: '10', target: '18', actual: '16.2' },
          { name: 'هزینه تمام‌شده هر تن', perspective: 'financial', unit: 'USD/t', direction: 'lower', weight: '10', target: '520', actual: '548' },
          { name: 'بازگشت سرمایه (ROCE)', perspective: 'financial', unit: '%', direction: 'higher', weight: '5', target: '14', actual: '13' },
          { name: 'تحویل به‌موقع سفارش', perspective: 'customer', unit: '%', direction: 'higher', weight: '10', target: '95', actual: '91' },
          { name: 'شکایات مشتری در ماه', perspective: 'customer', unit: 'عدد', direction: 'lower', weight: '8', target: '6', actual: '9' },
          { name: 'سهم بازار میلگرد', perspective: 'customer', unit: '%', direction: 'higher', weight: '7', target: '12', actual: '12.6' },
          { name: 'OEE خطوط نورد', perspective: 'process', unit: '%', direction: 'higher', weight: '12', target: '80', actual: '74' },
          { name: 'بازده فلزی کوره', perspective: 'process', unit: '%', direction: 'higher', weight: '8', target: '88', actual: '88.5' },
          { name: 'ضایعات تولید', perspective: 'process', unit: '%', direction: 'lower', weight: '8', target: '2', actual: '2.6' },
          { name: 'نرخ حوادث (LTIFR)', perspective: 'process', unit: '', direction: 'lower', weight: '7', target: '1', actual: '0.8' },
          { name: 'ساعت آموزش سالانه هر نفر', perspective: 'learning', unit: 'ساعت', direction: 'higher', weight: '5', target: '40', actual: '32' },
          { name: 'پیشنهادهای بهبود اجراشده', perspective: 'learning', unit: 'عدد', direction: 'higher', weight: '5', target: '120', actual: '135' },
          { name: 'ماندگاری نیروی کلیدی', perspective: 'learning', unit: '%', direction: 'higher', weight: '5', target: '92', actual: '90' },
        ] }] },
  ],
  compute: computeKpi,
}
