import type { ColumnDef, ModuleDef, Tables } from '../types.ts'
import { bi } from '../util.ts'
import { computeMarket } from '../engines/market.ts'

const competitorColumns = (tables: Tables): ColumnDef[] => [
  { key: 'product', label: bi('محصول', 'Product'), kind: 'select', options: (tables.products ?? []).filter(p => p.name?.trim()).map(p => ({ value: p.name.trim(), label: { fa: p.name.trim(), en: p.name.trim() } })), width: 150 },
  { key: 'competitor', label: bi('رقیب', 'Competitor'), kind: 'text', width: 150 },
  { key: 'price', label: bi('قیمت رقیب', 'Competitor price'), unit: '{currency}', kind: 'number', min: 0 },
  { key: 'share', label: bi('سهم بازار رقیب', 'Competitor share'), unit: '%', kind: 'number', min: 0, max: 100, required: false },
]

export const marketModule: ModuleDef = {
  id: 'MOD-09',
  about: bi('سودآوری هر محصول، موقعیت قیمتی نسبت به رقبا، سهم بازار، سناریوی کشش قیمتی و ترکیب بهینه تولید با محدودیت ظرفیت و تقاضا.', 'Product profitability, price position vs competitors, market share, price-elasticity scenarios and capacity/demand-constrained optimal mix.'),
  benchmarks: bi('الگوبرداری از SAP Analytics Cloud، Oracle Pricing Cloud، Steel Business Briefing/Platts price benchmarking و ماتریس BCG.', 'Modelled on SAP Analytics Cloud, Oracle Pricing Cloud, Platts/Steel Business Briefing price benchmarking and the BCG matrix.'),
  method: [
    bi('حاشیه مشارکت = (قیمت − بهای مستقیم هر تن) × حجم؛ حاشیه ٪ = (قیمت − بها) / قیمت.', 'Contribution = (price − unit cost) × volume; margin % = (price − cost) / price.'),
    bi('شاخص قیمت = قیمت محصول ÷ میانگین قیمت رقبای همان محصول × ۱۰۰؛ سهم بازار = حجم ÷ اندازهٔ بازار.', 'Price index = own price ÷ average competitor price × 100; share = volume ÷ market size.'),
    bi('سناریوی قیمت: حجم جدید = حجم × (۱ + کشش × تغییر قیمت٪) با سقف ظرفیت.', 'Price scenario: new volume = volume × (1 + elasticity × price change %), capped at capacity.'),
    bi('ترکیب بهینه: محصولات به ترتیب حاشیه هر تن تا ظرفیت کل و سقف تقاضا (اندازه بازار × حداکثر سهم) پر می‌شوند.', 'Optimal mix: products are filled by unit margin up to total capacity and the demand cap (market size × max share).'),
  ],
  sections: [
    { id: 'assumptions', title: bi('مفروضات', 'Assumptions'), desc: bi('ظرفیت مشترک، سقف سهم بازار و سناریوی قیمت.', 'Shared capacity, share ceiling and price scenario.'),
      fields: [
        { key: 'totalCapacity', label: bi('ظرفیت کل تولید', 'Total production capacity'), unit: bi('تن', 't'), kind: 'number', min: 0, sample: '28000' },
        { key: 'maxShare', label: bi('حداکثر سهم قابل‌دستیابی بازار', 'Maximum attainable share'), unit: '%', kind: 'number', min: 0, max: 100, sample: '25' },
        { key: 'priceChange', label: bi('تغییر قیمت در سناریو', 'Scenario price change'), unit: '%', kind: 'number', min: -99, max: 200, sample: '3' },
      ] },
    { id: 'products', title: bi('محصولات', 'Products'), desc: bi('قیمت، بها، حجم، ظرفیت و بازار هر محصول.', 'Price, cost, volume, capacity and market per product.'),
      tables: [{ key: 'products', title: bi('محصولات', 'Products'), minRows: 1, maxRows: 20,
        columns: [
          { key: 'name', label: bi('نام محصول', 'Product'), kind: 'text', width: 150 },
          { key: 'price', label: bi('قیمت فروش', 'Price'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'cost', label: bi('بهای مستقیم هر تن', 'Unit direct cost'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'volume', label: bi('حجم فروش', 'Volume'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'capacity', label: bi('ظرفیت محصول', 'Capacity'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'market', label: bi('اندازهٔ بازار', 'Market size'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'elasticity', label: bi('کشش قیمتی', 'Price elasticity'), kind: 'number', min: -10, max: 0 },
          { key: 'growth', label: bi('رشد بازار', 'Market growth'), unit: '%', kind: 'number', min: -50, max: 100 },
        ],
        sampleRows: [
          { name: 'میلگرد', price: '44000000', cost: '38000000', volume: '11500', capacity: '14000', market: '95000', elasticity: '-1.4', growth: '4' },
          { name: 'تیرآهن', price: '47500000', cost: '41500000', volume: '8400', capacity: '10000', market: '42000', elasticity: '-1.1', growth: '6' },
          { name: 'ورق گرم', price: '50500000', cost: '45500000', volume: '5600', capacity: '8000', market: '60000', elasticity: '-1.8', growth: '9' },
          { name: 'ناودانی', price: '46000000', cost: '45000000', volume: '1500', capacity: '3000', market: '25000', elasticity: '-1.6', growth: '-2' },
        ] }] },
    { id: 'competitors', title: bi('قیمت رقبا', 'Competitor prices'), desc: bi('قیمت و سهم رقبا برای هر محصول.', 'Competitor prices and shares per product.'),
      tables: [{ key: 'competitors', title: bi('رقبا', 'Competitors'), minRows: 1, maxRows: 80, columns: competitorColumns,
        sampleRows: [
          { product: 'میلگرد', competitor: 'ذوب‌آهن', price: '43500000', share: '18' },
          { product: 'میلگرد', competitor: 'فولاد خوزستان', price: '44800000', share: '15' },
          { product: 'تیرآهن', competitor: 'ذوب‌آهن', price: '48200000', share: '30' },
          { product: 'ورق گرم', competitor: 'مبارکه', price: '51000000', share: '35' },
          { product: 'ورق گرم', competitor: 'فولاد خوزستان', price: '50200000', share: '20' },
          { product: 'ناودانی', competitor: 'ذوب‌آهن', price: '46500000', share: '28' },
        ] }] },
  ],
  compute: computeMarket,
}
