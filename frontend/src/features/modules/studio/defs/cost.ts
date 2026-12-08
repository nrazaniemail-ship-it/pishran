import type { ColumnDef, ModuleDef, Tables } from '../types.ts'
import { bi } from '../util.ts'
import { CATEGORY_LABEL, COST_CATEGORIES, computeCost } from '../engines/cost.ts'

const productColumns = (tables: Tables): ColumnDef[] => [
  { key: 'product', label: bi('محصول', 'Product'), kind: 'select', options: (tables.products ?? []).filter(p => p.name?.trim()).map(p => ({ value: p.name.trim(), label: { fa: p.name.trim(), en: p.name.trim() } })), width: 150 },
  { key: 'category', label: bi('گروه هزینه', 'Category'), kind: 'select', options: COST_CATEGORIES.map(c => ({ value: c, label: CATEGORY_LABEL[c] })), width: 150 },
  { key: 'qtyStd', label: bi('مقدار استاندارد', 'Std qty'), unit: bi('واحد/تن', 'unit/t'), kind: 'number', min: 0 },
  { key: 'rateStd', label: bi('نرخ استاندارد', 'Std rate'), unit: '{currency}', kind: 'number', min: 0 },
  { key: 'qtyAct', label: bi('مقدار واقعی', 'Actual qty'), unit: bi('واحد/تن', 'unit/t'), kind: 'number', min: 0 },
  { key: 'rateAct', label: bi('نرخ واقعی', 'Actual rate'), unit: '{currency}', kind: 'number', min: 0 },
]

export const costModule: ModuleDef = {
  id: 'MOD-02',
  about: bi('هزینه‌یابی استاندارد در برابر واقعی، پل سود برنامه تا واقعی (حجم، قیمت، مصرف، نرخ، سربار) و سودآوری هر محصول.', 'Standard-vs-actual costing, plan-to-actual profit bridge (volume, price, usage, rate, overhead) and product profitability.'),
  benchmarks: bi('الگوبرداری از SAP Product Costing/CO-PA، Oracle Cost Management و Infor CloudSuite Industrial؛ تحلیل انحراف طبق روش استاندارد هزینه‌یابی (CIMA/IMA).', 'Modelled on SAP Product Costing/CO-PA, Oracle Cost Management and Infor CloudSuite Industrial; variances follow standard-costing practice (CIMA/IMA).'),
  method: [
    bi('بهای مستقیم هر تن = مجموع (مقدار × نرخ) هر گروه؛ استاندارد و واقعی جدا محاسبه می‌شود.', 'Direct cost per tonne = Σ(quantity × rate) per category, standard and actual separately.'),
    bi('انحراف مصرف = (مقدار واقعی − استاندارد) × نرخ استاندارد؛ انحراف نرخ = (نرخ واقعی − استاندارد) × مقدار واقعی.', 'Usage variance = (actual − standard qty) × standard rate; rate variance = (actual − standard rate) × actual qty.'),
    bi('سربار بر اساس سهم حجم واقعی بین محصولات تسهیم می‌شود.', 'Overhead is allocated on actual volume share.'),
    bi('پل سود: سود برنامه + حجم + قیمت + مصرف + نرخ + سربار = سود واقعی (بدون باقیمانده).', 'Profit bridge: plan + volume + price + usage + rate + overhead = actual, with no residual.'),
  ],
  sections: [
    { id: 'overhead', title: bi('سربار دوره', 'Period overhead'), desc: bi('هزینه‌های غیرمستقیم ثابت دوره (برنامه و واقعی).', 'Fixed indirect cost for the period (budget and actual).'),
      fields: [
        { key: 'overheadBudget', label: bi('سربار برنامه', 'Overhead budget'), unit: '{currency}', kind: 'number', min: 0, sample: '58000000000' },
        { key: 'overheadActual', label: bi('سربار واقعی', 'Overhead actual'), unit: '{currency}', kind: 'number', min: 0, sample: '62000000000' },
      ] },
    { id: 'products', title: bi('محصولات، حجم و قیمت', 'Products, volume & price'), desc: bi('حجم و قیمت برنامه و واقعی هر محصول.', 'Planned and actual volume and price per product.'),
      tables: [{ key: 'products', title: bi('محصولات', 'Products'), minRows: 1, maxRows: 20,
        columns: [
          { key: 'name', label: bi('نام محصول', 'Product'), kind: 'text', width: 150 },
          { key: 'volPlan', label: bi('حجم برنامه', 'Plan volume'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'volAct', label: bi('حجم واقعی', 'Actual volume'), unit: bi('تن', 't'), kind: 'number', min: 0 },
          { key: 'pricePlan', label: bi('قیمت برنامه', 'Plan price'), unit: '{currency}', kind: 'number', min: 0 },
          { key: 'priceAct', label: bi('قیمت واقعی', 'Actual price'), unit: '{currency}', kind: 'number', min: 0 },
        ],
        sampleRows: [
          { name: 'میلگرد', volPlan: '12000', volAct: '11500', pricePlan: '44000000', priceAct: '43000000' },
          { name: 'تیرآهن', volPlan: '8000', volAct: '8400', pricePlan: '47000000', priceAct: '47500000' },
          { name: 'ورق گرم', volPlan: '6000', volAct: '5600', pricePlan: '52000000', priceAct: '50500000' },
        ] }] },
    { id: 'lines', title: bi('بهای مستقیم استاندارد و واقعی', 'Standard & actual direct cost'), desc: bi('برای هر محصول و گروه هزینه، مقدار مصرف به ازای هر تن و نرخ هر واحد را وارد کنید.', 'Per product and category, enter consumption per tonne and rate per unit.'),
      tables: [{ key: 'lines', title: bi('ردیف‌های هزینه', 'Cost lines'), minRows: 1, maxRows: 100, columns: productColumns,
        sampleRows: [
          { product: 'میلگرد', category: 'material', qtyStd: '1.08', rateStd: '24000000', qtyAct: '1.10', rateAct: '24600000' },
          { product: 'میلگرد', category: 'energy', qtyStd: '520', rateStd: '18000', qtyAct: '545', rateAct: '18500' },
          { product: 'میلگرد', category: 'labor', qtyStd: '1', rateStd: '2200000', qtyAct: '1', rateAct: '2300000' },
          { product: 'تیرآهن', category: 'material', qtyStd: '1.09', rateStd: '24500000', qtyAct: '1.09', rateAct: '24800000' },
          { product: 'تیرآهن', category: 'energy', qtyStd: '560', rateStd: '18000', qtyAct: '570', rateAct: '18500' },
          { product: 'تیرآهن', category: 'labor', qtyStd: '1', rateStd: '2600000', qtyAct: '1', rateAct: '2650000' },
          { product: 'ورق گرم', category: 'material', qtyStd: '1.12', rateStd: '27000000', qtyAct: '1.13', rateAct: '27900000' },
          { product: 'ورق گرم', category: 'energy', qtyStd: '640', rateStd: '18000', qtyAct: '690', rateAct: '18500' },
          { product: 'ورق گرم', category: 'maintenance', qtyStd: '1', rateStd: '1500000', qtyAct: '1', rateAct: '1800000' },
        ] }] },
  ],
  compute: computeCost,
}
