import type { ColumnDef, ModuleDef, Tables } from '../types.ts'
import { bi } from '../util.ts'
import { computeEnergy } from '../engines/energy.ts'

const measureColumns = (tables: Tables): ColumnDef[] => [
  { key: 'name', label: bi('اقدام', 'Measure'), kind: 'text', width: 220 },
  { key: 'carrier', label: bi('حامل کاهش‌یافته', 'Carrier saved'), kind: 'select', options: (tables.carriers ?? []).filter(c => c.name?.trim()).map(c => ({ value: c.name.trim(), label: { fa: c.name.trim(), en: c.name.trim() } })), width: 150 },
  { key: 'savingQty', label: bi('صرفه‌جویی سالانه', 'Annual saving'), unit: bi('واحد حامل', 'carrier unit'), kind: 'number', min: 0 },
  { key: 'capex', label: bi('سرمایه‌گذاری', 'Capex'), unit: 'USD', kind: 'number', min: 0 },
  { key: 'life', label: bi('عمر مفید', 'Useful life'), unit: bi('سال', 'yr'), kind: 'number', min: 1, max: 40 },
]

export const energyModule: ModuleDef = {
  id: 'MOD-05',
  about: bi('تحلیل مصرف انرژی کارخانه فولاد: حامل‌ها، SEC، EnPI نسبت به سال پایه و اقدام‌های صرفه‌جویی با بازگشت سرمایه و NPV.', 'Steel-plant energy analysis: carriers, SEC, EnPI against a baseline and saving measures with payback and NPV.'),
  benchmarks: bi('الگوبرداری از ISO 50001/50006 (EnPI و سال پایه)، ISO 50015، مرجع بهترین فناوری موجود (BAT) فولاد اروپا و ابزارهایی مانند EnergyCAP و Siemens SIMATIC Energy Manager.', 'Modelled on ISO 50001/50006 (EnPI and baseline), ISO 50015, EU steel BAT reference and tools such as EnergyCAP and Siemens SIMATIC Energy Manager.'),
  method: [
    bi('انرژی هر حامل = مقدار سالانه × ارزش حرارتی (گیگاژول بر واحد)؛ جمع حامل‌ها کل انرژی است.', 'Carrier energy = annual quantity × energy content (GJ per unit); the sum is total energy.'),
    bi('SEC = کل انرژی (GJ) ÷ تولید سالانه (تن).', 'SEC = total energy (GJ) ÷ annual production (t).'),
    bi('EnPI = SEC فعلی ÷ SEC سال پایه؛ بهبود = (۱ − EnPI) × ۱۰۰.', 'EnPI = current SEC ÷ baseline SEC; improvement = (1 − EnPI) × 100.'),
    bi('بازگشت ساده = سرمایه‌گذاری ÷ صرفه‌جویی سالانه؛ NPV با نرخ تنزیل و عمر اقدام محاسبه می‌شود.', 'Simple payback = capex ÷ annual saving; NPV uses the discount rate over the measure life.'),
    bi('امتیاز ۰ تا ۱۰۰ = SEC بهترین عملکرد ÷ SEC فعلی (حداکثر ۱۰۰).', 'Score 0–100 = best-practice SEC ÷ current SEC (capped at 100).'),
  ],
  sections: [
    { id: 'plant', title: bi('تولید و مبنا', 'Production & baseline'), desc: bi('تولید دوره جاری، سال پایه و اهداف SEC.', 'Current production, baseline year and SEC targets.'),
      fields: [
        { key: 'production', label: bi('تولید سالانه جاری', 'Current annual production'), unit: bi('تن', 't'), kind: 'number', min: 1, sample: '600000' },
        { key: 'baseProduction', label: bi('تولید سال پایه', 'Baseline production'), unit: bi('تن', 't'), kind: 'number', min: 1, sample: '570000' },
        { key: 'baseEnergy', label: bi('انرژی سال پایه', 'Baseline energy'), unit: bi('گیگاژول', 'GJ'), kind: 'number', min: 1, sample: '2150000' },
        { key: 'targetSec', label: bi('SEC هدف', 'Target SEC'), unit: bi('GJ/t', 'GJ/t'), kind: 'number', min: 0.1, sample: '3.3' },
        { key: 'benchSec', label: bi('SEC بهترین عملکرد', 'Best-practice SEC'), unit: bi('GJ/t', 'GJ/t'), kind: 'number', min: 0.1, sample: '3' },
        { key: 'discountRate', label: bi('نرخ تنزیل', 'Discount rate'), unit: '%', kind: 'number', min: 0, max: 100, sample: '15' },
      ] },
    { id: 'carriers', title: bi('حامل‌های انرژی', 'Energy carriers'), desc: bi('مصرف سالانه، ارزش حرارتی و قیمت هر حامل.', 'Annual use, energy content and price of each carrier.'),
      tables: [{ key: 'carriers', title: bi('حامل‌ها', 'Carriers'), minRows: 1, maxRows: 20,
        columns: [
          { key: 'name', label: bi('حامل', 'Carrier'), kind: 'text', width: 170 },
          { key: 'unit', label: bi('واحد', 'Unit'), kind: 'text', required: false, width: 90 },
          { key: 'quantity', label: bi('مصرف سالانه', 'Annual use'), unit: bi('واحد حامل', 'carrier unit'), kind: 'number', min: 0 },
          { key: 'gjPerUnit', label: bi('ارزش حرارتی', 'Energy content'), unit: bi('GJ/واحد', 'GJ/unit'), kind: 'number', min: 0.0001 },
          { key: 'price', label: bi('قیمت', 'Price'), unit: bi('USD/واحد', 'USD/unit'), kind: 'number', min: 0 },
        ],
        sampleRows: [
          { name: 'برق', unit: 'MWh', quantity: '270000', gjPerUnit: '3.6', price: '62' },
          { name: 'گاز طبیعی', unit: 'kNm³', quantity: '24000', gjPerUnit: '35.7', price: '55' },
          { name: 'زغال و کک', unit: 't', quantity: '8000', gjPerUnit: '29.3', price: '180' },
          { name: 'گازوئیل', unit: 'kL', quantity: '600', gjPerUnit: '36', price: '450' },
        ] }] },
    { id: 'measures', title: bi('اقدام‌های صرفه‌جویی', 'Saving measures'), desc: bi('هر اقدام یکی از حامل‌ها را کاهش می‌دهد.', 'Each measure reduces one carrier.'),
      tables: [{ key: 'measures', title: bi('اقدام‌ها', 'Measures'), minRows: 1, maxRows: 40, columns: measureColumns,
        sampleRows: [
          { name: 'درایو دور متغیر فن‌ها و پمپ‌ها', carrier: 'برق', savingQty: '6000', capex: '450000', life: '10' },
          { name: 'پیش‌گرم قراضه با گاز خروجی کوره', carrier: 'برق', savingQty: '18000', capex: '3200000', life: '15' },
          { name: 'مشعل‌های ریجنراتیو کوره پیش‌گرم', carrier: 'گاز طبیعی', savingQty: '3500', capex: '1000000', life: '12' },
          { name: 'شارژ گرم شمش به نورد', carrier: 'گاز طبیعی', savingQty: '6000', capex: '2000000', life: '15' },
          { name: 'برنامه رفع نشتی هوای فشرده', carrier: 'برق', savingQty: '2500', capex: '60000', life: '5' },
        ] }] },
  ],
  compute: computeEnergy,
}
