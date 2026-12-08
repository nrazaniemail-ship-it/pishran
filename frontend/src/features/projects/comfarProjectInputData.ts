import type { FixedInvestmentAssetClass } from './projectFoundation'

export type ComfarSourceCapexItem = {
  name: string
  assetClass: FixedInvestmentAssetClass
  periods: { period: string; amount: number }[]
}
export type ComfarSourceWorkingCapitalPeriod = {
  period: string
  inventory: number
  cash: number
  payables?: number
}
export type ComfarSourcePhysicalRow = {
  name: string
  quantity: number
  unit: string
  unitPrice: number
  source: string
  flowType?: 'input' | 'output'
}
export type ComfarSourceTechnicalRow = { name: string; value: string; unit: string; source: string }
export type ComfarSourceProductMixRow = { name: string; quantity: number; unitPrice: number; source: string }
export type ComfarSourceCapexDetailRow = { name: string; amount: number; source: string }
export type ComfarSourceInputData = {
  /** Residual (salvage) value realised in the final period, as stated in the COMFAR report. */
  terminalSalvageValue?: number
  fixedInvestment: ComfarSourceCapexItem[]
  capexDetailRows?: ComfarSourceCapexDetailRow[]
  technicalRows?: ComfarSourceTechnicalRow[]
  materialBalanceRows?: ComfarSourcePhysicalRow[]
  utilityRows?: ComfarSourcePhysicalRow[]
  productMixRows?: ComfarSourceProductMixRow[]
  // Interest included in pre-production expenditure; this is not necessarily interest
  // capitalized into loan principal. The loan schedule has its own capitalizedInterest field.
  preproduction: { period: string; net: number; capitalizedInterest: number }[]
  operatingCostYear: number
  operatingCostSchedule?: { period:string; rows:{ name:string; amount:number }[] }[]
  cashFlowOperatingCostSchedule?: { period:string; amount:number; sourceReference:string }[]
  variableCostSharePercentByPeriod?: { period:string; percent:number }[]
  salesUnitPrice?: number
  salesPriceSource?: string
  reportedTotalSalesSchedule?: { period:string; amount:number; sourceReference:string }[]
  productionSalesSchedule?: { period: string; openingInventory: number; production: number; sales: number; closingInventory: number; netUnitPrice: number; salesRevenue: number }[]
  byproductSalesSchedule?: { productName:string; period:string; openingInventory:number; production:number; sales:number; closingInventory:number; netUnitPrice:number; salesRevenue:number }[]
  financingSchedule?: { period: string; loanType?: 'long-term' | 'short-term'; facilityName?: string; annualRatePercent?: number; loanDisbursement: number; principalRepayment: number; interestExpense: number; capitalizedInterest: number; closingDebt: number }[]
  depreciationSchedule?: { period: string; totalDepreciation: number }[]
  taxAmountSchedule?: { period:string; amount:number; sourceReference:string }[]
  equityContributionSchedule?: { period:string; amount:number }[]
  equityCashFlowOutflowSchedule?: { period:string; amount:number; sourceReference:string }[]
  otherIncomeSchedule?: { period:string; amount:number; sourceReference:string }[]
  variableCostSharePercent: number
  foreignFixedInvestmentSharePercent: number
  capacityUtilization?: number[]
  operatingCostRows: { name: string; amount: number }[]
  workingCapital: ComfarSourceWorkingCapitalPeriod[]
  missingSourceDetails: string[]
  /** Reconciliation of source workbook dates and COMFAR's period-count calendar. */
  calendarReconciliation?: {
    comfarStartYear: number
    comfarEndYear: number
    cashFlowWorkbookStartYear: number
    cashFlowWorkbookEndYear: number
    cashFlowWorkbookYearOffsetToComfar: number
    sourceReference: string
  }
  /** Capital and working-capital funding bridge; operating surpluses are not financing drawdowns. */
  fundingReconciliation?: {
    totalInvestment: number
    constructionUses: number
    equity: number
    longTermLoans: number
    shortTermWorkingCapitalLoan: number
    totalWorkingCapital: number
    residualWorkingCapital: number
    firstOperatingYearCashSurplus: number
    sourceExplanation: string
  }
}

/**
 * Source-derived input schedules transcribed from the attached COMFAR III reports.
 * Amounts remain in each report's accounting currency; no FX conversion is inferred.
 * Missing engineering and financing assumptions are deliberately left unfilled.
 */
/**
 * Cold-rolling factory operating-cost detail transcribed by year from COMFAR III,
 * "Annual cost of products - total", pp. 24-27 (million Rial).
 * Marketing, depreciation and financing costs are intentionally excluded here:
 * they are separate COMFAR lines and must not be folded into factory OPEX.
 */
const coldRollingFactoryCostNames = [
  'مواد خام', 'ملزومات کارخانه', 'یوتیلیتی', 'انرژی', 'قطعات یدکی مصرف‌شده',
  'تعمیرات، نگهداری و مواد اولیه', 'حق امتیاز', 'دستمزد',
  'هزینه‌های بالاسری دستمزد', 'سربار کارخانه',
]
const coldRollingOperatingCostSchedule = [
  { period: '1403', amounts: [50446960, 0, 0, 441856, 149806.82, 446706.13, 0, 176397.01, 167722.87, 1637525] },
  { period: '1404', amounts: [56752830, 0, 0, 441856, 162552.16, 484711.23, 0, 181461.41, 172538.24, 1637525] },
  { period: '1405', amounts: [63058700, 0, 0, 441856, 176670.08, 526809.19, 0, 187071.21, 177872.18, 1637525] },
  ...Array.from({ length: 12 }, (_, index) => ({
    period: String(1406 + index),
    amounts: [63058700, 0, 0, 441856, 176474, 526224.50, 0, 186993.30, 177798.10, 1637525],
  })),
].map(({ period, amounts }) => ({
  period,
  rows: coldRollingFactoryCostNames.map((name, index) => ({ name, amount: amounts[index] })),
}))

const integratedSteelCapexDetailRows: ComfarSourceCapexDetailRow[] = [
  { name: 'محوطه‌سازی و بهبود زمین', amount: 2456550, source: 'CAPEX.xlsx؛ شیت سرمایه‌گذاری ثابت طرح و محوطه‌سازی؛ COMFAR صفحه ۳' },
  { name: 'ساختمان‌های غیرصنعتی و ابنیه', amount: 2676921, source: 'CAPEX.xlsx؛ شیت ساختمان‌ها؛ COMFAR صفحه ۳' },
  { name: 'ماشین‌آلات و تجهیزات کارخانه', amount: 427304778, source: 'CAPEX.xlsx؛ شیت ماشین‌آلات؛ COMFAR صفحه ۳' },
  { name: 'تأسیسات زیربنایی و واحدهای جنبی', amount: 16992000, source: 'CAPEX.xlsx؛ شیت تأسیسات زیربنایی' },
  { name: 'وسائط نقلیه', amount: 2693752, source: 'CAPEX.xlsx؛ شیت وسائط نقلیه' },
  { name: 'تجهیزات اداری و خدماتی', amount: 469844, source: 'CAPEX.xlsx؛ شیت وسایل اداری' },
  { name: 'هزینه‌های احتمالی و پیش‌بینی‌نشده', amount: 1264453, source: 'CAPEX.xlsx؛ شیت سرمایه‌گذاری ثابت طرح؛ COMFAR صفحه ۳' },
]
const integratedSteelTechnicalRows: ComfarSourceTechnicalRow[] = [
  { name: 'ظرفیت اسمی فولادسازی و ریخته‌گری تختال', value: '1,200,000', unit: 'تن در سال', source: 'گزارش COMFAR؛ صفحه ۱' },
  { name: 'ظرفیت اسمی احیای مستقیم هات‌لینک', value: '1,760,000', unit: 'تن DRI در سال', source: 'گزارش COMFAR؛ صفحه ۱ و OPEX.xlsx؛ شیت مواد خام' },
  { name: 'خوراک گندله واحد احیا', value: '2,552,000', unit: 'تن در سال؛ 1.45 تن به ازای هر تن DRI', source: 'OPEX.xlsx؛ شیت مواد خام، ردیف گندله' },
  { name: 'آهن اسفنجی مازاد قابل فروش', value: '460,000', unit: 'تن در سال در ظرفیت کامل', source: 'OPEX.xlsx؛ شیت قیمت فروش و برنامه فروش COMFAR' },
  { name: 'مصرف داخلی DRI در فولادسازی', value: '1,300,000', unit: 'تن در سال؛ حاصل ظرفیت DRI منهای فروش مازاد', source: 'محاسبه تراز جرمی از ظرفیت‌های COMFAR و فروش Extra DRI' },
  { name: 'ترکیب تولید تختال دریایی', value: '240,000 (20%)', unit: 'تن در سال', source: 'OPEX.xlsx؛ شیت قیمت فروش' },
  { name: 'ترکیب تولید تختال API', value: '660,000 (55%)', unit: 'تن در سال', source: 'OPEX.xlsx؛ شیت قیمت فروش' },
  { name: 'ترکیب تولید تختال مخازن تحت فشار', value: '180,000 (15%)', unit: 'تن در سال', source: 'OPEX.xlsx؛ شیت قیمت فروش' },
  { name: 'ترکیب تولید تختال ساختمانی', value: '120,000 (10%)', unit: 'تن در سال', source: 'OPEX.xlsx؛ شیت قیمت فروش' },
  { name: 'تعداد نیروی انسانی مستقیم و پشتیبانی', value: '1,000', unit: 'نفر', source: 'OPEX.xlsx؛ شیت نیروی انسانی' },
  { name: 'مساحت زمین خریداری/آماده‌سازی‌شده در برآورد', value: '525,000', unit: 'مترمربع؛ بهای خرید زمین در CAPEX صفر درج شده', source: 'CAPEX.xlsx؛ شیت خرید زمین' },
  { name: 'مصرف سالانه برق دو واحد', value: '875,200,000', unit: 'کیلووات‌ساعت', source: 'OPEX.xlsx؛ شیت انرژی' },
  { name: 'مصرف سالانه گاز صنعتی', value: '464,000,000', unit: 'Nm³', source: 'OPEX.xlsx؛ شیت انرژی' },
  { name: 'مصرف سالانه آب کل', value: '5,621,680', unit: 'مترمکعب', source: 'OPEX.xlsx؛ شیت انرژی' },
  { name: 'مصرف سالانه اکسیژن', value: '74,400,000', unit: 'Nm³', source: 'OPEX.xlsx؛ شیت انرژی' },
]
const integratedSteelMaterialBalanceRows: ComfarSourcePhysicalRow[] = [
  { name: 'گندله آهن واحد احیا مستقیم', quantity: 2552000, unit: 'تن در سال', unitPrice: 115, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴؛ 1.45 تن به ازای هر تن DRI', flowType: 'input' },
  { name: 'حمل داخلی گندله', quantity: 1, unit: 'مقطوع در سال', unitPrice: 62268800, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵؛ مبلغ سالانه، بدون مقدار فیزیکی مستقل', flowType: 'input' },
  { name: 'آهک پخته واحد احیا', quantity: 3520000, unit: 'کیلوگرم در سال', unitPrice: 0.03, source: 'OPEX.xlsx؛ مواد خام، ردیف ۶', flowType: 'input' },
  { name: 'کاتالیست واحد احیا', quantity: 60720, unit: 'کیلوگرم در سال', unitPrice: 3, source: 'OPEX.xlsx؛ مواد خام، ردیف ۷', flowType: 'input' },
  { name: 'لوله‌های ریفرمر', quantity: 140800, unit: 'کیلوگرم در سال', unitPrice: 12.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۸', flowType: 'input' },
  { name: 'مواد شیمیایی واحد احیا', quantity: 5280000, unit: 'کیلوگرم در سال', unitPrice: 0.22, source: 'OPEX.xlsx؛ مواد خام، ردیف ۹', flowType: 'input' },
  { name: 'روغن و گریس واحد احیا', quantity: 44000, unit: 'کیلوگرم در سال', unitPrice: 23.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۰', flowType: 'input' },
  { name: 'قراضه قابل خرید پس از کسر برگشتی', quantity: 60000, unit: 'تن در سال', unitPrice: 424, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۲', flowType: 'input' },
  { name: 'حمل قراضه', quantity: 1, unit: 'مقطوع در سال', unitPrice: 480000, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۳؛ مبلغ سالانه، بدون مقدار فیزیکی مستقل', flowType: 'input' },
  { name: 'دولومیت پخته', quantity: 31200000, unit: 'کیلوگرم در سال', unitPrice: 0.04, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۴', flowType: 'input' },
  { name: 'فرومنگنز پرکربن', quantity: 9600000, unit: 'کیلوگرم در سال', unitPrice: 1.23, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۵', flowType: 'input' },
  { name: 'فروسیلیسیم', quantity: 4800000, unit: 'کیلوگرم در سال', unitPrice: 1.12, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۶', flowType: 'input' },
  { name: 'آلومینیوم گرانوله', quantity: 7200000, unit: 'کیلوگرم در سال', unitPrice: 1.61, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۷', flowType: 'input' },
  { name: 'کک', quantity: 18000000, unit: 'کیلوگرم در سال', unitPrice: 0.21, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۸', flowType: 'input' },
  { name: 'پودر کربن', quantity: 1200000, unit: 'کیلوگرم در سال', unitPrice: 0.5, source: 'OPEX.xlsx؛ مواد خام، ردیف ۱۹', flowType: 'input' },
  { name: 'فلورین', quantity: 1200000, unit: 'کیلوگرم در سال', unitPrice: 0.07, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۰', flowType: 'input' },
  { name: 'آهک پخته فولادسازی', quantity: 76800000, unit: 'کیلوگرم در سال', unitPrice: 0.03, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۱', flowType: 'input' },
  { name: 'مخلوط Gunning', quantity: 1200000, unit: 'کیلوگرم در سال', unitPrice: 0.32, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۲', flowType: 'input' },
  { name: 'الکترود گرافیتی', quantity: 1920000, unit: 'کیلوگرم در سال', unitPrice: 3.05, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۳', flowType: 'input' },
  { name: 'نسوز کوره‌های قوس و پاتیلی', quantity: 8640000, unit: 'کیلوگرم در سال', unitPrice: 1.57, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۴', flowType: 'input' },
  { name: 'نسوز تاندیش', quantity: 1920000, unit: 'کیلوگرم در سال', unitPrice: 0.81, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۵', flowType: 'input' },
  { name: 'نسوز تعمیرات موضعی', quantity: 1920000, unit: 'کیلوگرم در سال', unitPrice: 1.08, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۶', flowType: 'input' },
  { name: 'پودر تاندیش', quantity: 420000, unit: 'کیلوگرم در سال', unitPrice: 0.36, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۷', flowType: 'input' },
  { name: 'رابط مجرای خروجی مذاب', quantity: 1200, unit: 'عدد در سال', unitPrice: 0.43, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۸', flowType: 'input' },
  { name: 'پودر قالب', quantity: 660000, unit: 'کیلوگرم در سال', unitPrice: 1.08, source: 'OPEX.xlsx؛ مواد خام، ردیف ۲۹', flowType: 'input' },
  { name: 'نازل انتقال مذاب', quantity: 480, unit: 'عدد در سال', unitPrice: 0.12, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۰', flowType: 'input' },
  { name: 'میله متوقف‌کننده مذاب', quantity: 480, unit: 'عدد در سال', unitPrice: 0.43, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۱', flowType: 'input' },
  { name: 'قالب مسی ریخته‌گری مداوم', quantity: 24000, unit: 'کیلوگرم در سال', unitPrice: 6.09, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۲', flowType: 'input' },
  { name: 'لوله اکسیژن‌کاری', quantity: 66000, unit: 'شاخه در سال', unitPrice: 4.46, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۳', flowType: 'input' },
  { name: 'روغن هیدرولیک و گریس فولادسازی', quantity: 24000, unit: 'کیلوگرم در سال', unitPrice: 23.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۴', flowType: 'input' },
  { name: 'ترموکوپل', quantity: 96000, unit: 'عدد در سال', unitPrice: 0.56, source: 'OPEX.xlsx؛ مواد خام، ردیف ۳۵', flowType: 'input' },
  { name: 'نیکل گرید دریایی', quantity: 144000, unit: 'کیلوگرم در سال', unitPrice: 22, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۰؛ تولید ۲۴۰ هزار تن', flowType: 'input' },
  { name: 'مس گرید دریایی', quantity: 192000, unit: 'کیلوگرم در سال', unitPrice: 8.3, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۱؛ تولید ۲۴۰ هزار تن', flowType: 'input' },
  { name: 'فروکروم ۶۵٪ گرید دریایی', quantity: 355200, unit: 'کیلوگرم در سال', unitPrice: 6.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۲؛ تولید ۲۴۰ هزار تن', flowType: 'input' },
  { name: 'نیکل گرید API', quantity: 660000, unit: 'کیلوگرم در سال', unitPrice: 22, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۷؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'فرومنگنز کم‌کربن گرید API', quantity: 13959000, unit: 'کیلوگرم در سال', unitPrice: 1, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۸؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'فرومولیبدن گرید API', quantity: 1188000, unit: 'کیلوگرم در سال', unitPrice: 18, source: 'OPEX.xlsx؛ مواد خام، ردیف ۴۹؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'فرونایوبیوم گرید API', quantity: 382800, unit: 'کیلوگرم در سال', unitPrice: 29.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۰؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'فرووانادیم گرید API', quantity: 316800, unit: 'کیلوگرم در سال', unitPrice: 13.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۱؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'فروتیتانیوم گرید API', quantity: 237600, unit: 'کیلوگرم در سال', unitPrice: 6.9, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۲؛ تولید ۶۶۰ هزار تن', flowType: 'input' },
  { name: 'نیکل گرید مخازن تحت فشار', quantity: 270000, unit: 'کیلوگرم در سال', unitPrice: 22, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۷؛ تولید ۱۸۰ هزار تن', flowType: 'input' },
  { name: 'فرومنگنز کم‌کربن گرید مخازن تحت فشار', quantity: 2538000, unit: 'کیلوگرم در سال', unitPrice: 1, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۸؛ تولید ۱۸۰ هزار تن', flowType: 'input' },
  { name: 'فرومولیبدن گرید مخازن تحت فشار', quantity: 288000, unit: 'کیلوگرم در سال', unitPrice: 18, source: 'OPEX.xlsx؛ مواد خام، ردیف ۵۹؛ تولید ۱۸۰ هزار تن', flowType: 'input' },
  { name: 'فرونایوبیوم گرید مخازن تحت فشار', quantity: 59400, unit: 'کیلوگرم در سال', unitPrice: 29.4, source: 'OPEX.xlsx؛ مواد خام، ردیف ۶۰؛ تولید ۱۸۰ هزار تن', flowType: 'input' },
  { name: 'آهن اسفنجی تولیدی واحد احیا', quantity: 1760000, unit: 'تن در سال', unitPrice: 0, source: 'ظرفیت نامی گزارش COMFAR؛ خروجی فرایند احیا', flowType: 'output' },
  { name: 'آهن اسفنجی مصرفی در فولادسازی', quantity: 1300000, unit: 'تن در سال', unitPrice: 0, source: 'تراز محاسباتی ظرفیت DRI منهای Extra DRI فروخته‌شده؛ نیازمند تأیید طراحی شارژ', flowType: 'input' },
  { name: 'آهن اسفنجی مازاد قابل فروش', quantity: 460000, unit: 'تن در سال', unitPrice: 275, source: 'COMFAR؛ برنامه فروش Extra DRI و OPEX.xlsx؛ شیت قیمت فروش', flowType: 'output' },
  { name: 'تختال فولادی قابل فروش', quantity: 1200000, unit: 'تن در سال', unitPrice: 634, source: 'COMFAR؛ برنامه تولید و فروش تختال، قیمت متوسط وزنی', flowType: 'output' },
]
const integratedSteelUtilityRows: ComfarSourcePhysicalRow[] = [
  { name: 'آب صنعتی واحد احیا مستقیم', quantity: 2464000, unit: 'مترمکعب در سال', unitPrice: 0.13, source: 'OPEX.xlsx؛ انرژی، ردیف ۳', flowType: 'input' },
  { name: 'آب شرب واحد احیا', quantity: 52560, unit: 'مترمکعب در سال', unitPrice: 0.13, source: 'OPEX.xlsx؛ انرژی، ردیف ۴؛ ۶ مترمکعب بر ساعت', flowType: 'input' },
  { name: 'برق واحد احیا', quantity: 193600000, unit: 'کیلووات‌ساعت در سال', unitPrice: 0.04, source: 'OPEX.xlsx؛ انرژی، ردیف ۵', flowType: 'input' },
  { name: 'اکسیژن واحد احیا', quantity: 26400000, unit: 'Nm³ در سال', unitPrice: 0.08, source: 'OPEX.xlsx؛ انرژی، ردیف ۶', flowType: 'input' },
  { name: 'گاز صنعتی واحد احیا', quantity: 440000000, unit: 'Nm³ در سال', unitPrice: 0.06, source: 'OPEX.xlsx؛ انرژی، ردیف ۷', flowType: 'input' },
  { name: 'آب صنعتی فولادسازی', quantity: 3000000, unit: 'مترمکعب در سال', unitPrice: 0.13, source: 'OPEX.xlsx؛ انرژی، ردیف ۹', flowType: 'input' },
  { name: 'آب شرب فولادسازی', quantity: 105120, unit: 'مترمکعب در سال', unitPrice: 0.13, source: 'OPEX.xlsx؛ انرژی، ردیف ۱۰؛ ۱۲ مترمکعب بر ساعت', flowType: 'input' },
  { name: 'برق فولادسازی و ریخته‌گری', quantity: 681600000, unit: 'کیلووات‌ساعت در سال', unitPrice: 0.04, source: 'OPEX.xlsx؛ انرژی، ردیف ۱۱', flowType: 'input' },
  { name: 'اکسیژن فولادسازی', quantity: 48000000, unit: 'Nm³ در سال', unitPrice: 0.08, source: 'OPEX.xlsx؛ انرژی، ردیف ۱۲', flowType: 'input' },
  { name: 'گاز صنعتی فولادسازی', quantity: 24000000, unit: 'Nm³ در سال', unitPrice: 0.06, source: 'OPEX.xlsx؛ انرژی، ردیف ۱۳', flowType: 'input' },
  { name: 'هوای فشرده، نیتروژن و آرگون', quantity: 1, unit: 'اقلام فاقد قیمت در پیوست', unitPrice: 0, source: 'OPEX.xlsx؛ شیت انرژی؛ مقدار/هزینه تفصیلی برای قیمت‌گذاری ارائه نشده', flowType: 'input' },
]
const integratedSteelProductMixRows: ComfarSourceProductMixRow[] = [
  { name: 'تختال گرید دریایی', quantity: 240000, unitPrice: 600, source: 'OPEX.xlsx؛ قیمت فروش؛ ۲۰٪ ظرفیت تختال' },
  { name: 'تختال گرید API', quantity: 660000, unitPrice: 660, source: 'OPEX.xlsx؛ قیمت فروش؛ ۵۵٪ ظرفیت تختال' },
  { name: 'تختال گرید مخازن تحت فشار', quantity: 180000, unitPrice: 640, source: 'OPEX.xlsx؛ قیمت فروش؛ ۱۵٪ ظرفیت تختال' },
  { name: 'تختال گرید ساختمانی', quantity: 120000, unitPrice: 550, source: 'OPEX.xlsx؛ قیمت فروش؛ ۱۰٪ ظرفیت تختال' },
]
export const COMFAR_PROJECT_INPUTS: Record<string, ComfarSourceInputData> = {
  'comfar-hr-coil-200k': {
    fixedInvestment: [
      { name: 'خرید زمین', assetClass: 'land', periods: [{ period: '1403', amount: 2015000 }] },
      { name: 'محوطه‌سازی و بهبود زمین', assetClass: 'site', periods: [{ period: '1403', amount: 301005.60 }, { period: '1404', amount: 129002.40 }] },
      { name: 'کارهای عمرانی، بنا و ساختمان‌ها', assetClass: 'buildings', periods: [{ period: '1403', amount: 1084284.40 }, { period: '1404', amount: 1313137.60 }] },
      { name: 'ماشین‌آلات و تجهیزات کارخانه', assetClass: 'machinery', periods: [{ period: '1403', amount: 8087192 }, { period: '1404', amount: 2385548 }] },
      { name: 'تجهیزات خدماتی و جانبی کارخانه', assetClass: 'infrastructure', periods: [{ period: '1403', amount: 722627.70 }, { period: '1404', amount: 1546020.30 }] },
      { name: 'هزینه‌های احتمالی', assetClass: 'other', periods: [{ period: '1403', amount: 439595.50 }, { period: '1404', amount: 439595.50 }] },
    ],
    preproduction: [
      { period: '1403', net: 71948.10, capitalizedInterest: 1186151.73 },
      { period: '1404', net: 167878.90, capitalizedInterest: 2112481.33 },
    ],
    operatingCostYear: 1408,
    operatingCostSchedule: [{"period":"1405","rows":[{"name":"مواد خام","amount":28988098.13},{"name":"انرژی","amount":206977.53},{"name":"قطعات یدکی مصرف‌شده","amount":135492.82},{"name":"تعمیرات و نگهداری","amount":287732.4},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":135974.21}]},{"period":"1406","rows":[{"name":"مواد خام","amount":32732157.78},{"name":"انرژی","amount":226746.73},{"name":"قطعات یدکی مصرف‌شده","amount":148434.24},{"name":"تعمیرات و نگهداری","amount":315214.8},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":143264.46}]},{"period":"1407","rows":[{"name":"مواد خام","amount":36816586.48},{"name":"انرژی","amount":248313.13},{"name":"قطعات یدکی مصرف‌شده","amount":162552.16},{"name":"تعمیرات و نگهداری","amount":345195.6},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":151217.46}]},{"period":"1408","rows":[{"name":"مواد خام","amount":40901015.18},{"name":"انرژی","amount":269879.53},{"name":"قطعات یدکی مصرف‌شده","amount":176670.08},{"name":"تعمیرات و نگهداری","amount":375176.4},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159170.46}]},{"period":"1409","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1410","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1411","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1412","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1413","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1414","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1415","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1416","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1417","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1418","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]},{"period":"1419","rows":[{"name":"مواد خام","amount":40844287},{"name":"انرژی","amount":269580},{"name":"قطعات یدکی مصرف‌شده","amount":176474},{"name":"تعمیرات و نگهداری","amount":374760},{"name":"دستمزد","amount":650052.86},{"name":"بالاسری دستمزد","amount":130010.57},{"name":"سربار کارخانه","amount":159060}]}],
    capacityUtilization: [70, 80, 90, 100],
    salesUnitPrice: 307,
    salesPriceSource: 'گزارش مرجع، صفحه ۳۵؛ میانگین قیمت فروش خالص هر تن',
    reportedTotalSalesSchedule: [
      {period:'1405',amount:43581720,sourceReference:'COMFAR III Expert, printed page 29, net sales; million Rial'},
      {period:'1406',amount:49807680,sourceReference:'COMFAR III Expert, printed page 29, net sales; million Rial'},
      {period:'1407',amount:56033640,sourceReference:'COMFAR III Expert, printed page 29, net sales; million Rial'},
      ...Array.from({length:12},(_,index)=>({period:String(1408+index),amount:62259600,sourceReference:'COMFAR III Expert, printed pages 29–31, net sales; million Rial'})),
    ],
    productionSalesSchedule: [{"period":"1405","openingInventory":0,"production":141944.44,"sales":140000,"closingInventory":1944.44,"netUnitPrice":307,"salesRevenue":42980000},{"period":"1406","openingInventory":1944.44,"production":160277.78,"sales":160000,"closingInventory":2222.22,"netUnitPrice":307,"salesRevenue":49120000},{"period":"1407","openingInventory":2222.22,"production":180277.78,"sales":180000,"closingInventory":2500,"netUnitPrice":307,"salesRevenue":55260000},{"period":"1408","openingInventory":2500,"production":200277.78,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1409","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1410","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1411","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1412","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1413","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1414","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1415","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1416","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1417","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1418","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000},{"period":"1419","openingInventory":2777.78,"production":200000,"sales":200000,"closingInventory":2777.78,"netUnitPrice":307,"salesRevenue":61400000}],
    byproductSalesSchedule: [{"productName":"Scrape#","period":"1405","openingInventory":0,"production":2838.89,"sales":2800,"closingInventory":38.89,"netUnitPrice":214.9,"salesRevenue":601720},{"productName":"Scrape#","period":"1406","openingInventory":38.89,"production":3205.56,"sales":3200,"closingInventory":44.44,"netUnitPrice":214.9,"salesRevenue":687680},{"productName":"Scrape#","period":"1407","openingInventory":44.44,"production":3605.56,"sales":3600,"closingInventory":50,"netUnitPrice":214.9,"salesRevenue":773640},{"productName":"Scrape#","period":"1408","openingInventory":50,"production":4005.56,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1409","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1410","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1411","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1412","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1413","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1414","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1415","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1416","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1417","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1418","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600},{"productName":"Scrape#","period":"1419","openingInventory":55.56,"production":4000,"sales":4000,"closingInventory":55.56,"netUnitPrice":214.9,"salesRevenue":859600}],
    financingSchedule: [{"period":"1403","loanDisbursement":3816496,"principalRepayment":0,"interestExpense":0,"capitalizedInterest":1186151.73,"closingDebt":5002647.73},{"period":"1404","loanDisbursement":1794355,"principalRepayment":0,"interestExpense":0,"capitalizedInterest":2112481.33,"closingDebt":8909484.06},{"period":"1405","loanDisbursement":0,"principalRepayment":964925.63,"interestExpense":2399043.44,"capitalizedInterest":0,"closingDebt":7944558.42},{"period":"1406","loanDisbursement":0,"principalRepayment":1264820.67,"interestExpense":2099148.4,"capitalizedInterest":0,"closingDebt":6679737.75},{"period":"1407","loanDisbursement":0,"principalRepayment":1657921.89,"interestExpense":1706047.18,"capitalizedInterest":0,"closingDebt":5021815.87},{"period":"1408","loanDisbursement":0,"principalRepayment":2173197.39,"interestExpense":1190771.67,"capitalizedInterest":0,"closingDebt":2848618.47},{"period":"1409","loanDisbursement":0,"principalRepayment":2848618.47,"interestExpense":515350.59,"capitalizedInterest":0,"closingDebt":0}],
    depreciationSchedule: [{"period":"1405","totalDepreciation":1432554.34},{"period":"1406","totalDepreciation":1432554.34},{"period":"1407","totalDepreciation":1432554.34},{"period":"1408","totalDepreciation":1425537.64},{"period":"1409","totalDepreciation":1365962.59},{"period":"1410","totalDepreciation":1316912.59},{"period":"1411","totalDepreciation":1316912.59},{"period":"1412","totalDepreciation":1316912.59},{"period":"1413","totalDepreciation":98840.49},{"period":"1414","totalDepreciation":98840.49},{"period":"1415","totalDepreciation":98840.49},{"period":"1416","totalDepreciation":98840.49},{"period":"1417","totalDepreciation":94540.41},{"period":"1418","totalDepreciation":60745.69},{"period":"1419","totalDepreciation":52751.46}],
    cashFlowOperatingCostSchedule: [
      { period:'1405',amount:30130083.97,sourceReference:'COMFAR III Expert؛ جریان نقدی مالی، صفحه ۵۹' },
      { period:'1406',amount:34288130.79,sourceReference:'COMFAR III Expert؛ جریان نقدی مالی، صفحه ۵۹' },
      { period:'1407',amount:38446177.61,sourceReference:'COMFAR III Expert؛ جریان نقدی مالی، صفحه ۵۹' },
      ...Array.from({length:12},(_,index)=>({period:String(1408+index),amount:42604224.43,sourceReference:'COMFAR III Expert؛ جریان نقدی مالی، صفحات ۶۰ تا ۶۲'})),
    ],
    equityCashFlowOutflowSchedule: [
      {period:'1403',amount:8905157.30,sourceReference:'COMFAR III Expert؛ جریان نقدی سهامداران، صفحه ۷۶'},
      {period:'1404',amount:4186827.70,sourceReference:'COMFAR III Expert؛ جریان نقدی سهامداران، صفحه ۷۶'},
    ],
    otherIncomeSchedule: [
      {period:'1420',amount:13735466.82,sourceReference:'COMFAR III Expert, pages 62 and 71, other-income row (liquidation period)'},
    ],
    taxAmountSchedule: [
      {period:'1403',amount:0,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1404',amount:0,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1405',amount:477888.91,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1406',amount:596279.32,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1407',amount:719330.04,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1408',amount:848840.31,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1409',amount:885590.12,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1410',amount:4569050.75,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1411',amount:4569050.75,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1412',amount:4569050.75,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1413',amount:4569050.75,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1414',amount:4873568.77,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1415',amount:4873568.77,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1416',amount:4873568.77,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1417',amount:4874643.79,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1418',amount:4883092.47,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1419',amount:4885091.03,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
      {period:'1420',amount:0,sourceReference:'COMFAR III Expert, pages 59–62 and 67–71, corporate income-tax row'},
    ],
    variableCostSharePercent: 91.83,
    foreignFixedInvestmentSharePercent: 43.19,
    operatingCostRows: [
      { name: 'مواد خام', amount: 40901015.18 },
      { name: 'ملزومات کارخانه', amount: 0 },
      { name: 'یوتیلیتی', amount: 0 },
      { name: 'انرژی', amount: 269879.53 },
      { name: 'قطعات یدکی مصرف‌شده', amount: 176670.08 },
      { name: 'تعمیرات و نگهداری', amount: 375176.40 },
      { name: 'حق امتیاز', amount: 0 },
      { name: 'دستمزد', amount: 650052.86 },
      { name: 'هزینه‌های بالاسری دستمزد', amount: 130010.57 },
      { name: 'سربار کارخانه', amount: 159170.46 },
      { name: 'بازاریابی مستقیم', amount: 62260 },
    ],
    workingCapital: [
      { period: '1403', inventory: 0, cash: 0 },
      { period: '1404', inventory: 0, cash: 0 },
      { period: '1405', inventory: 3108516.19, cash: 200628.34 },
      { period: '1406', inventory: 3511936.83, cash: 206423.78 },
      { period: '1407', inventory: 3946782.02, cash: 212746.08 },
      { period: '1408', inventory: 4381627.22, cash: 219068.38 },
      ...Array.from({ length: 12 }, (_, index) => ({ period: String(1409 + index), inventory: 4376389.79, cash: 218980.57 })),
    ],
    missingSourceDetails: ['مقادیر فیزیکی مواد اولیه و ضرایب مصرف ویژه', 'مقادیر مصرف آب، برق و گاز به تفکیک تجهیز', 'عمر مفید و روش استهلاک تفکیکی هر دارایی', 'نرخ سود، دوره تنفس و قرارداد تفصیلی تسهیلات'],
  },
  'comfar-hr-plate-250k': {
    fixedInvestment: [
      { name: 'خرید زمین', assetClass: 'land', periods: [{ period: '1403', amount: 1000000 }] },
      { name: 'محوطه‌سازی و بهبود زمین', assetClass: 'site', periods: [{ period: '1403', amount: 75700 }] },
      { name: 'کارهای عمرانی، بنا و ساختمان‌ها', assetClass: 'buildings', periods: [{ period: '1402', amount: 427314.60 }, { period: '1403', amount: 932876.40 }] },
      { name: 'ماشین‌آلات و تجهیزات کارخانه', assetClass: 'machinery', periods: [{ period: '1402', amount: 4570408.32 }, { period: '1403', amount: 4253281.52 }] },
      { name: 'تجهیزات خدماتی و جانبی کارخانه', assetClass: 'infrastructure', periods: [{ period: '1402', amount: 638634 }, { period: '1403', amount: 1214646 }] },
      { name: 'هزینه‌های احتمالی', assetClass: 'other', periods: [{ period: '1402', amount: 107229.50 }, { period: '1403', amount: 107229.50 }] },
    ],
    preproduction: [
      { period: '1402', net: 214460.80, capitalizedInterest: 1787136.19 },
      { period: '1403', net: 53615.20, capitalizedInterest: 3627653.13 },
      { period: '1404', net: 0, capitalizedInterest: 3738117.99 },
    ],
    operatingCostYear: 1407,
    variableCostSharePercent: 87.62,
    foreignFixedInvestmentSharePercent: 38.07,
    operatingCostRows: [
      { name: 'مواد خام', amount: 38162283.50 },
      { name: 'ملزومات کارخانه', amount: 0 },
      { name: 'یوتیلیتی', amount: 0 },
      { name: 'انرژی', amount: 347779.50 },
      { name: 'قطعات یدکی مصرف‌شده', amount: 551805.14 },
      { name: 'تعمیرات و نگهداری', amount: 236488.06 },
      { name: 'حق امتیاز', amount: 0 },
      { name: 'دستمزد', amount: 653708 },
      { name: 'هزینه‌های بالاسری دستمزد', amount: 130742 },
      { name: 'سربار کارخانه', amount: 154777.98 },
    ],
    workingCapital: [
      { period: '1404', inventory: 1313822.72, cash: 91388.51, payables: 1172.42 },
      { period: '1405', inventory: 1491745.91, cash: 93535.11, payables: 1287.98 },
      { period: '1406', inventory: 1675054.83, cash: 95755.72, payables: 1410.56 },
      { period: '1407', inventory: 1858363.74, cash: 97976.34, payables: 1533.13 },
      ...Array.from({ length: 11 }, (_, index) => ({ period: String(1408 + index), inventory: 1857466.12, cash: 97964, payables: 1532.11 })),
    ],
    salesUnitPrice: 193.58,
    salesPriceSource: 'COMFAR III Expert، صفحات ۳۵ تا ۳۷؛ میانگین قیمت فروش خالص هر تن Plate',
    productionSalesSchedule: [
      { period: '1404', openingInventory: 0, production: 175972.22, sales: 175000, closingInventory: 972.22, netUnitPrice: 193.58, salesRevenue: 33876500 },
      { period: '1405', openingInventory: 972.22, production: 200138.89, sales: 200000, closingInventory: 1111.11, netUnitPrice: 193.58, salesRevenue: 38716000 },
      { period: '1406', openingInventory: 1111.11, production: 225138.89, sales: 225000, closingInventory: 1250, netUnitPrice: 193.58, salesRevenue: 43555500 },
      { period: '1407', openingInventory: 1250, production: 250138.89, sales: 250000, closingInventory: 1388.89, netUnitPrice: 193.58, salesRevenue: 48395000 },
      ...Array.from({ length: 11 }, (_, index) => ({ period: String(1408 + index), openingInventory: 1388.89, production: 250000, sales: 250000, closingInventory: 1388.89, netUnitPrice: 193.58, salesRevenue: 48395000 })),
    ],
    byproductSalesSchedule: [
      { productName: 'Scrape#', period: '1404', openingInventory: 0, production: 21996.53, sales: 21875, closingInventory: 121.53, netUnitPrice: 130.90, salesRevenue: 2863437.50 },
      { productName: 'Scrape#', period: '1405', openingInventory: 121.53, production: 25017.36, sales: 25000, closingInventory: 138.89, netUnitPrice: 130.90, salesRevenue: 3272500 },
      { productName: 'Scrape#', period: '1406', openingInventory: 138.89, production: 28142.36, sales: 28125, closingInventory: 156.25, netUnitPrice: 130.90, salesRevenue: 3681562.50 },
      { productName: 'Scrape#', period: '1407', openingInventory: 156.25, production: 31267.36, sales: 31250, closingInventory: 173.61, netUnitPrice: 130.90, salesRevenue: 4090625 },
      ...Array.from({ length: 11 }, (_, index) => ({ productName: 'Scrape#', period: String(1408 + index), openingInventory: 173.61, production: 31250, sales: 31250, closingInventory: 173.61, netUnitPrice: 130.90, salesRevenue: 4090625 })),
    ],
    financingSchedule: [
      { period: '1402', loanDisbursement: 6238555.38, principalRepayment: 0, interestExpense: 0, capitalizedInterest: 1787136.19, closingDebt: 8025691.57 },
      { period: '1403', loanDisbursement: 4637761.30, principalRepayment: 0, interestExpense: 0, capitalizedInterest: 3627653.13, closingDebt: 16291106 },
      { period: '1404', loanDisbursement: 1317715.93, principalRepayment: 520657.43, interestExpense: 1315266.57, capitalizedInterest: 3738117.98, closingDebt: 20826282.49 },
      { period: '1405', loanDisbursement: 0, principalRepayment: 2569900.33, interestExpense: 5173346.32, capitalizedInterest: 0, closingDebt: 18256382.16 },
      { period: '1406', loanDisbursement: 0, principalRepayment: 3307401.34, interestExpense: 4435845.31, capitalizedInterest: 0, closingDebt: 14948980.82 },
      { period: '1407', loanDisbursement: 0, principalRepayment: 4256556.14, interestExpense: 3486690.51, capitalizedInterest: 0, closingDebt: 10692424.68 },
      { period: '1408', loanDisbursement: 0, principalRepayment: 5478109.23, interestExpense: 2265137.42, capitalizedInterest: 0, closingDebt: 5214315.46 },
      { period: '1409', loanDisbursement: 0, principalRepayment: 5214315.46, interestExpense: 693007.19, capitalizedInterest: 0, closingDebt: 0 },
    ],
    missingSourceDetails: ['مقادیر فیزیکی اسلب و مواد مصرفی به ازای هر تن پلیت', 'مصرف ویژه آب، برق و گاز و تلفات خط', 'عمر مفید و روش استهلاک تفکیکی دارایی‌ها', 'نرخ قراردادی وام و جزئیات وثایق و کارمزد تسهیلات'],
  },
  'comfar-cold-coil-200k': {
    fixedInvestment: [
      { name: 'خرید زمین', assetClass: 'land', periods: [{ period: '1401-07', amount: 2015000 }] },
      { name: 'محوطه‌سازی و بهبود زمین', assetClass: 'site', periods: [{ period: '1401-07', amount: 764640.80 }, { period: '1402', amount: 327703.20 }] },
      { name: 'کارهای عمرانی، بنا و ساختمان‌ها', assetClass: 'buildings', periods: [{ period: '1401-07', amount: 765144.40 }, { period: '1402', amount: 1147716.60 }] },
      { name: 'ماشین‌آلات و تجهیزات کارخانه', assetClass: 'machinery', periods: [{ period: '1401-07', amount: 1986050 }, { period: '1402', amount: 6128750 }] },
      { name: 'تجهیزات خدماتی و جانبی کارخانه', assetClass: 'infrastructure', periods: [{ period: '1401-07', amount: 970850 }] },
      { name: 'هزینه‌های احتمالی', assetClass: 'other', periods: [{ period: '1401-07', amount: 68405.50 }, { period: '1402', amount: 213711.50 }] },
    ],
    preproduction: [
      { period: '1401-07', net: 90720, capitalizedInterest: 0 },
      { period: '1402', net: 211680, capitalizedInterest: 350000 },
    ],
    operatingCostYear: 1405,
    operatingCostSchedule: coldRollingOperatingCostSchedule,
    // Cash-flow statement operating-cost totals (pp. 49, 58–61) are a separate source basis
    // from the detailed factory-cost rows on pp. 24–27; both are retained without netting.
    cashFlowOperatingCostSchedule: [
      { period: '1403', amount: 53459511.66, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۴۹' },
      { period: '1404', amount: 59832541.28, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۴۹' },
      { period: '1405', amount: 66205570.90, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۴۹ و ۵۸' },
      ...Array.from({ length: 12 }, (_, index) => ({
        period: String(1406 + index),
        amount: 66205570.90,
        sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحات ۵۸ تا ۶۱',
      })),
    ],
    variableCostSharePercent: 95.60,
    foreignFixedInvestmentSharePercent: 48.28,
    capacityUtilization: [81.11, 90.14, 100.14, 100],
    operatingCostRows: [
      { name: 'مواد خام', amount: 63058700 },
      { name: 'ملزومات کارخانه', amount: 0 },
      { name: 'یوتیلیتی', amount: 0 },
      { name: 'انرژی', amount: 441856 },
      { name: 'قطعات یدکی مصرف‌شده', amount: 176670.08 },
      { name: 'تعمیرات و نگهداری', amount: 526809.19 },
      { name: 'حق امتیاز', amount: 0 },
      { name: 'دستمزد', amount: 187071.21 },
      { name: 'هزینه‌های بالاسری دستمزد', amount: 177872.18 },
      { name: 'سربار کارخانه', amount: 1637525 },
      { name: 'بازاریابی مستقیم', amount: 79000 },
    ],
    workingCapital: [
      { period: '1403', inventory: 2292317.03, cash: 101181.29 },
      { period: '1404', inventory: 2573679.11, cash: 103176.50 },
      { period: '1405', inventory: 2855059.33, cash: 105386.57 },
      ...Array.from({ length: 12 }, (_, index) => ({ period: String(1406 + index), inventory: 2855056.74, cash: 105355.87 })),
    ],
    salesUnitPrice: 395,
    salesPriceSource: 'COMFAR III Expert، صفحات ۲۹ تا ۳۱؛ قیمت فروش خالص متوسط هر تن کلاف سرد',
    productionSalesSchedule: [
      { period: '1403', openingInventory: 0, production: 162222.22, sales: 160000, closingInventory: 2222.22, netUnitPrice: 395, salesRevenue: 63200000 },
      { period: '1404', openingInventory: 2222.22, production: 180277.78, sales: 180000, closingInventory: 2500, netUnitPrice: 395, salesRevenue: 71100000 },
      { period: '1405', openingInventory: 2500, production: 200277.78, sales: 200000, closingInventory: 2777.78, netUnitPrice: 395, salesRevenue: 79000000 },
      ...Array.from({ length: 12 }, (_, index) => ({ period: String(1406 + index), openingInventory: 2777.78, production: 200000, sales: 200000, closingInventory: 2777.78, netUnitPrice: 395, salesRevenue: 79000000 })),
    ],
    financingSchedule: [
      { period: '1402', loanDisbursement: 5000000, principalRepayment: 0, interestExpense: 0, capitalizedInterest: 350000, closingDebt: 5350000 },
      { period: '1403', loanDisbursement: 0, principalRepayment: 1327878.79, interestExpense: 1366423.77, capitalizedInterest: 0, closingDebt: 4022121.21 },
      { period: '1404', loanDisbursement: 0, principalRepayment: 1740578.22, interestExpense: 953724.34, capitalizedInterest: 0, closingDebt: 2281542.99 },
      { period: '1405', loanDisbursement: 0, principalRepayment: 2281542.99, interestExpense: 412759.57, capitalizedInterest: 0, closingDebt: 0 },
    ],
    // Aggregate depreciation is transcribed from the COMFAR product-cost schedule (pp. 24–27).
    // It is an annual source total, not an asset-by-asset useful-life register.
    depreciationSchedule: [
      { period: '1403', totalDepreciation: 1195263.55 },
      { period: '1404', totalDepreciation: 1195263.55 },
      { period: '1405', totalDepreciation: 1195263.55 },
      { period: '1406', totalDepreciation: 1194168.55 },
      { period: '1407', totalDepreciation: 1176286.05 },
      { period: '1408', totalDepreciation: 1160046.05 },
      { period: '1409', totalDepreciation: 1160046.05 },
      { period: '1410', totalDepreciation: 1160046.05 },
      { period: '1411', totalDepreciation: 1160046.05 },
      { period: '1412', totalDepreciation: 240604.35 },
      { period: '1413', totalDepreciation: 210364.35 },
      { period: '1414', totalDepreciation: 210364.35 },
      { period: '1415', totalDepreciation: 180312.30 },
      { period: '1416', totalDepreciation: 0 },
      { period: '1417', totalDepreciation: 0 },
    ],
    // Reported cash tax amounts are used as documented overrides; no uniform 25% rate is inferred.
    taxAmountSchedule: [
      { period: '1403', amount: 354990.05, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۴۹' },
      { period: '1404', amount: 451973.54, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۴۹' },
      { period: '1405', amount: 555370.30, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحات ۴۹ و ۵۸' },
      { period: '1406', amount: 576063.03, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۸' },
      { period: '1407', amount: 576957.15, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۸' },
      { period: '1408', amount: 2888845.76, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۸' },
      { period: '1409', amount: 2888845.76, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۹' },
      { period: '1410', amount: 2888845.76, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۹' },
      { period: '1411', amount: 2888845.76, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۹' },
      { period: '1412', amount: 3118706.19, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۵۹' },
      { period: '1413', amount: 3126266.19, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۶۰' },
      { period: '1414', amount: 3126266.19, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۶۰' },
      { period: '1415', amount: 3133779.20, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۶۰' },
      { period: '1416', amount: 3178857.27, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۶۰' },
      { period: '1417', amount: 3178857.27, sourceReference: 'COMFAR III Expert، جریان نقدی مالی، صفحه ۶۱' },
    ],
    // The first amount represents 7/1401–12/1401; the following amounts are annual.
    equityContributionSchedule: [
      { period: '1401', amount: 6660810.70 },
      { period: '1402', amount: 3029561.30 },
      { period: '1403', amount: 2393498.00 },
    ],
    missingSourceDetails: ['مقادیر و مشخصات کلاف گرم ورودی و ضریب تبدیل به کلاف سرد', 'مصرف ویژه اسید، روغن نورد، آب و برق', 'عمر مفید و روش استهلاک تفکیکی دارایی‌ها', 'نرخ قراردادی و جزئیات وثایق و کارمزد تسهیلات'],
  },
  'comfar-integrated-steel-dri': {
    // COMFAR is the controlling calendar: construction periods 1–4 and operating periods 5–19,
    // with the valuation date at 12/1401. Cash flow.xlsx labels its corresponding 19 periods
    // 1403–1421; map those external labels back by two years rather than shifting COMFAR.
    calendarReconciliation: {
      comfarStartYear: 1401,
      comfarEndYear: 1419,
      cashFlowWorkbookStartYear: 1403,
      cashFlowWorkbookEndYear: 1421,
      cashFlowWorkbookYearOffsetToComfar: -2,
      sourceReference: 'COMFAR III Expert، صفحه‌های ۱ تا ۲ و تاریخ ارزش‌گذاری 12/01؛ Cash flow.xlsx، شیت جریان نقدی کل، سرستون سال‌های 1403 تا 1421',
    },
    // The EUR 18,632,333.14 is the portion of total working capital not covered by the
    // EUR 49,523,442.75 short-term facility. It is not a construction funding shortfall:
    // construction uses are exactly funded by equity plus long-term debt. The remaining
    // working-capital build is covered by operating cash surpluses in the COMFAR cash plan.
    fundingReconciliation: {
      totalInvestment: 639138100.89,
      constructionUses: 570982325,
      equity: 139982325,
      longTermLoans: 431000000,
      shortTermWorkingCapitalLoan: 49523442.75,
      totalWorkingCapital: 68155775.89,
      residualWorkingCapital: 18632333.14,
      firstOperatingYearCashSurplus: 26379475.106586,
      sourceExplanation: 'مانده سرمایه در گردش پس از تسهیلات کوتاه‌مدت از مازاد جریان نقدی عملیاتی دوره‌های بهره‌برداری تأمین می‌شود؛ در سال نخست بهره‌برداری مازاد نقدی 26,379,475.11 یورو است و از مبلغ باقیمانده بیشتر است.',
    },
    terminalSalvageValue: 224704008.39,
    fixedInvestment: [
      { name: 'محوطه‌سازی و بهبود زمین', assetClass: 'site', periods: [{ period: '1401', amount: 368482.50 }, { period: '1402', amount: 466744.50 }, { period: '1403', amount: 1007185.50 }, { period: '1404', amount: 614137.50 }] },
      { name: 'کارهای عمرانی، بنا و ساختمان‌ها', assetClass: 'buildings', periods: [{ period: '1401', amount: 267692.10 }, { period: '1402', amount: 535384.20 }, { period: '1403', amount: 803076.30 }, { period: '1404', amount: 1070768.40 }] },
      { name: 'ماشین‌آلات و تجهیزات کارخانه', assetClass: 'machinery', periods: [{ period: '1401', amount: 99980360.16 }, { period: '1402', amount: 128191433.40 }, { period: '1403', amount: 123627543.84 }, { period: '1404', amount: 75505440.60 }] },
      { name: 'تجهیزات خدماتی و جانبی کارخانه', assetClass: 'infrastructure', periods: [{ period: '1401', amount: 1746184.40 }, { period: '1402', amount: 3445384.40 }, { period: '1403', amount: 5683334.80 }, { period: '1404', amount: 9280692.40 }] },
      { name: 'هزینه‌های احتمالی', assetClass: 'other', periods: [{ period: '1401', amount: 316113.25 }, { period: '1402', amount: 316113.25 }, { period: '1403', amount: 316113.25 }, { period: '1404', amount: 316113.25 }] },
    ],
    preproduction: [
      { period: '1401', net: 1656006.75, capitalizedInterest: 9760000 },
      { period: '1402', net: 1656006.75, capitalizedInterest: 22920000 },
      { period: '1403', net: 1656006.75, capitalizedInterest: 36080000 },
      { period: '1404', net: 1656006.75, capitalizedInterest: 41740000 },
    ],
    capexDetailRows: integratedSteelCapexDetailRows,
    technicalRows: integratedSteelTechnicalRows,
    materialBalanceRows: integratedSteelMaterialBalanceRows,
    utilityRows: integratedSteelUtilityRows,
    productMixRows: integratedSteelProductMixRows,
    capacityUtilization: [70, 80, 90, 100],
    operatingCostYear: 1405,
    // OPEX.xlsx break-even schedule: cash variable cost EUR 610,812,950.12 and
    // cash fixed cost EUR 33,150,549.28; depreciation is excluded and modeled separately.
    variableCostSharePercent: 94.8521074081,
    variableCostSharePercentByPeriod: [
      { period: '1405', percent: 92.896180 }, { period: '1406', percent: 93.657209 },
      { period: '1407', percent: 94.320916 }, { period: '1408', percent: 94.858880 },
      ...Array.from({ length: 11 }, (_, index) => ({ period: String(1409 + index), percent: 94.852107 })),
    ],
    operatingCostSchedule: [
      { period: '1405', rows: [
        { name: 'مواد خام', amount: 381465091.19 }, { name: 'انرژی', amount: 53384216.93 },
        { name: 'تعمیرات و نگهداری', amount: 13802562.23 }, { name: 'دستمزد', amount: 10272936 },
        { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 }, { name: 'سربار کارخانه', amount: 5678679.94 },
      ] },
      { period: '1406', rows: [
        { name: 'مواد خام', amount: 430734555.03 }, { name: 'انرژی', amount: 58483143.58 },
        { name: 'تعمیرات و نگهداری', amount: 15120896.68 }, { name: 'دستمزد', amount: 10272936 },
        { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 }, { name: 'سربار کارخانه', amount: 5983142.06 },
      ] },
      { period: '1407', rows: [
        { name: 'مواد خام', amount: 484483061.03 }, { name: 'انرژی', amount: 64045609.02 },
        { name: 'تعمیرات و نگهداری', amount: 16559079.72 }, { name: 'دستمزد', amount: 10272936 },
        { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 }, { name: 'سربار کارخانه', amount: 6315282.56 },
      ] },
      { period: '1408', rows: [
        { name: 'مواد خام', amount: 538231567.03 }, { name: 'انرژی', amount: 69608074.46 },
        { name: 'تعمیرات و نگهداری', amount: 17997262.76 }, { name: 'دستمزد', amount: 10272936 },
        { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 }, { name: 'سربار کارخانه', amount: 6647423.06 },
      ] },
      ...Array.from({ length: 11 }, (_, index) => ({
        period: String(1409 + index),
        rows: [
          { name: 'مواد خام', amount: 537485060 }, { name: 'انرژی', amount: 69530818 },
          { name: 'تعمیرات و نگهداری', amount: 17977288 }, { name: 'دستمزد', amount: 10272936 },
          { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 }, { name: 'سربار کارخانه', amount: 6642810 },
        ],
      })),
    ],
    foreignFixedInvestmentSharePercent: 43.87,
    operatingCostRows: [
      { name: 'مواد خام', amount: 537485060 },
      { name: 'ملزومات کارخانه', amount: 0 },
      { name: 'یوتیلیتی', amount: 0 },
      { name: 'انرژی', amount: 69530818 },
      { name: 'قطعات یدکی مصرف‌شده', amount: 0 },
      { name: 'تعمیرات و نگهداری', amount: 17977288 },
      { name: 'حق امتیاز', amount: 0 },
      { name: 'دستمزد', amount: 10272936 },
      { name: 'هزینه‌های بالاسری دستمزد', amount: 2054587 },
      { name: 'سربار کارخانه', amount: 6642810 },
    ],
    workingCapital: [
      { period: '1405', inventory: 44300800.78, cash: 5301460.86 },
      { period: '1406', inventory: 49933989.25, cash: 5571926.96 },
      { period: '1407', inventory: 56002162.92, cash: 5866980.88 },
      { period: '1408', inventory: 62070336.59, cash: 6162034.80 },
      ...Array.from({ length: 11 }, (_, index) => ({ period: String(1409 + index), inventory: 61997839.06, cash: 6157936.83 })),
    ],
    salesUnitPrice: 634,
    salesPriceSource: 'COMFAR III Expert؛ جدول‌های برنامه تولید و فروش Steel Slab و Extra DRI؛ یورو به ازای تن',
    productionSalesSchedule: [
      { period: '1405', openingInventory: 0, production: 851666.67, sales: 840000, closingInventory: 11666.67, netUnitPrice: 634, salesRevenue: 532560000 },
      { period: '1406', openingInventory: 11666.67, production: 961666.67, sales: 960000, closingInventory: 13333.33, netUnitPrice: 634, salesRevenue: 608640000 },
      { period: '1407', openingInventory: 13333.33, production: 1081666.67, sales: 1080000, closingInventory: 15000, netUnitPrice: 634, salesRevenue: 684720000 },
      { period: '1408', openingInventory: 15000, production: 1201666.67, sales: 1200000, closingInventory: 16666.67, netUnitPrice: 634, salesRevenue: 760800000 },
      ...Array.from({ length: 11 }, (_, index) => ({ period: String(1409 + index), openingInventory: 16666.67, production: 1200000, sales: 1200000, closingInventory: 16666.67, netUnitPrice: 634, salesRevenue: 760800000 })),
    ],
    byproductSalesSchedule: [
      { productName: 'Extra DRI', period: '1405', openingInventory: 0, production: 373111.11, sales: 368000, closingInventory: 5111.11, netUnitPrice: 275, salesRevenue: 101200000 },
      { productName: 'Extra DRI', period: '1406', openingInventory: 5111.11, production: 414638.89, sales: 414000, closingInventory: 5750, netUnitPrice: 275, salesRevenue: 113850000 },
      { productName: 'Extra DRI', period: '1407', openingInventory: 5750, production: 460638.89, sales: 460000, closingInventory: 6388.89, netUnitPrice: 275, salesRevenue: 126500000 },
      ...Array.from({ length: 12 }, (_, index) => ({ productName: 'Extra DRI', period: String(1408 + index), openingInventory: 6388.89, production: 460000, sales: 460000, closingInventory: 6388.89, netUnitPrice: 275, salesRevenue: 126500000 })),
    ],
    financingSchedule: [
      // Facility-level schedule transcribed from Cash flow.xlsx / وامها and reconciled to COMFAR pages 58–61.
      ...[
        { period: '1401', draw: 84000000, principal: 0, interest: 8400000, closing: 84000000 },
        { period: '1402', draw: 118000000, principal: 0, interest: 20200000, closing: 202000000 },
        { period: '1403', draw: 118000000, principal: 0, interest: 32000000, closing: 320000000 },
        { period: '1404', draw: 43000000, principal: 0, interest: 36300000, closing: 363000000 },
        { period: '1405', draw: 0, principal: 84000000, interest: 27900000, closing: 279000000 },
        { period: '1406', draw: 0, principal: 118000000, interest: 16100000, closing: 161000000 },
        { period: '1407', draw: 0, principal: 118000000, interest: 4300000, closing: 43000000 },
        { period: '1408', draw: 0, principal: 43000000, interest: 0, closing: 0 },
      ].map(row => ({ period: row.period, loanType: 'long-term' as const, facilityName: 'بانک ملی هامبورگ ـ تسهیلات ارزی و معادل ارزی ریالی', annualRatePercent: 10, loanDisbursement: row.draw, principalRepayment: row.principal, interestExpense: row.interest, capitalizedInterest: 0, closingDebt: row.closing })),
      ...[
        { period: '1401', draw: 17000000, principal: 0, interest: 1360000, closing: 17000000 },
        { period: '1402', draw: 17000000, principal: 0, interest: 2720000, closing: 34000000 },
        { period: '1403', draw: 17000000, principal: 0, interest: 4080000, closing: 51000000 },
        { period: '1404', draw: 17000000, principal: 0, interest: 5440000, closing: 68000000 },
        { period: '1405', draw: 0, principal: 17000000, interest: 4080000, closing: 51000000 },
        { period: '1406', draw: 0, principal: 17000000, interest: 4080000, closing: 34000000 },
        { period: '1407', draw: 0, principal: 17000000, interest: 1360000, closing: 17000000 },
        { period: '1408', draw: 0, principal: 17000000, interest: 0, closing: 0 },
      ].map(row => ({ period: row.period, loanType: 'long-term' as const, facilityName: 'بانک تجارت ـ تسهیلات ارزی', annualRatePercent: 8, loanDisbursement: row.draw, principalRepayment: row.principal, interestExpense: row.interest, capitalizedInterest: 0, closingDebt: row.closing })),
      ...[
        { period: '1405', draw: 49523442.75, principal: 0, interest: 8914219.70, closing: 49523442.75 },
        { period: '1406', draw: 0, principal: 12380860.69, interest: 7892798.69, closing: 37142582.06 },
        { period: '1407', draw: 0, principal: 12380860.69, interest: 5664243.76, closing: 24761721.38 },
        { period: '1408', draw: 0, principal: 12380860.69, interest: 3435688.84, closing: 12380860.69 },
        { period: '1409', draw: 0, principal: 12380860.69, interest: 1207133.92, closing: 0 },
      ].map(row => ({ period: row.period, loanType: 'short-term' as const, facilityName: 'تسهیلات کوتاه‌مدت داخلی سرمایه در گردش', annualRatePercent: 18, loanDisbursement: row.draw, principalRepayment: row.principal, interestExpense: row.interest, capitalizedInterest: 0, closingDebt: row.closing })),
    ],
    depreciationSchedule: [
      { period: '1405', totalDepreciation: 38388721.26 },
      { period: '1406', totalDepreciation: 34986519.18 },
      { period: '1407', totalDepreciation: 31933067.3 },
      { period: '1408', totalDepreciation: 29194294.41 },
      { period: '1409', totalDepreciation: 26727770.59 },
      { period: '1410', totalDepreciation: 25851995.48 },
      { period: '1411', totalDepreciation: 25623883.74 },
      { period: '1412', totalDepreciation: 25433935.68 },
      { period: '1413', totalDepreciation: 25196701.1 },
      { period: '1414', totalDepreciation: 25192800.07 },
      { period: '1415', totalDepreciation: 25183652.51 },
      { period: '1416', totalDepreciation: 25180187.8 },
      { period: '1417', totalDepreciation: 25180187.8 },
      { period: '1418', totalDepreciation: 25180187.8 },
      { period: '1419', totalDepreciation: 25180187.8 },
    ],
    taxAmountSchedule: [
      { period: '1401', amount: 0, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1402', amount: 0, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1403', amount: 0, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1404', amount: 0, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1405', amount: 4687872.25, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1406', amount: 6881488.65, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1407', amount: 9254024.25, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1408', amount: 10535325.89, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1409', amount: 53850399.12, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1410', amount: 54371126.38, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1411', amount: 54428154.32, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1412', amount: 54475641.33, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1413', amount: 54534949.98, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1414', amount: 54535925.23, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1415', amount: 54538212.12, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1416', amount: 54539078.3, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1417', amount: 54539078.3, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1418', amount: 54539078.3, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
      { period: '1419', amount: 54539078.3, sourceReference: 'COMFAR III Expert؛ خلاصه و جریان نقدی مالی، صفحات ۲ و ۵۹ تا ۶۱' },
    ],
    equityContributionSchedule: [
      { period: '1401', amount: 13094839.16 },
      { period: '1402', amount: 22531066.5 },
      { period: '1403', amount: 34173260.44 },
      { period: '1404', amount: 70183158.9 },
      { period: '1405', amount: 0 },
      { period: '1406', amount: 0 },
      { period: '1407', amount: 0 },
      { period: '1408', amount: 0 },
      { period: '1409', amount: 0 },
      { period: '1410', amount: 0 },
      { period: '1411', amount: 0 },
      { period: '1412', amount: 0 },
      { period: '1413', amount: 0 },
      { period: '1414', amount: 0 },
      { period: '1415', amount: 0 },
      { period: '1416', amount: 0 },
      { period: '1417', amount: 0 },
      { period: '1418', amount: 0 },
      { period: '1419', amount: 0 },
    ],
    missingSourceDetails: ['محل دقیق اجرای طرح و مشخصات ثبتی زمین در گزارش COMFAR درج نشده است', 'نسبت دقیق شارژ گرم DRI، ترکیب شیمیایی و بازده متالورژیکی مسیر احیا تا فولادسازی در پیوست‌ها مشخص نشده؛ مصرف داخلی ۱٫۳ میلیون تن صرفاً از ظرفیت DRI منهای Extra DRI فروخته‌شده محاسبه شده است', 'عمر مفید، روش و ارزش اسقاط تفکیکی هر گروه دارایی در فایل‌ها کامل نیست؛ برنامه استهلاک سالانه COMFAR مستقیماً در مدل مالی استفاده می‌شود', 'جزئیات قراردادهای تسهیلات، وثایق، کارمزدها و سازوکار تغییر نرخ شناور بانک هامبورگ فراتر از نرخ‌های ۱۰٪، ۸٪ و ۱۸٪ ثبت‌شده در فایل جریان نقدی ارائه نشده است', 'هوای فشرده، نیتروژن و آرگون در OPEX.xlsx مقدار/هزینه تفصیلی کامل برای قیمت‌گذاری ندارند'],
  },
}

export type ComfarProjectEngineSchedules = {
  depreciationByPeriod?: number[]
  equityContributionsByPeriod?: number[]
  taxAmountOverridesByPeriod?: number[]
  cashFlowOpexByPeriod?: number[]
  cashFlowCostOfSalesByPeriod?: number[]
  cashFlowFixedCostByPeriod?: number[]
}

/** Align report-extracted COMFAR schedules to the exact project-period sequence used by the engine. */
export function buildComfarProjectEngineSchedules(
  projectId: string,
  startYear: number,
  periodCount: number,
): ComfarProjectEngineSchedules | null {
  const source = COMFAR_PROJECT_INPUTS[projectId]
  if (!source || !Number.isInteger(startYear) || !Number.isInteger(periodCount) || periodCount < 1) return null
  const years = Array.from({ length: periodCount }, (_, index) => startYear + index)
  const byYear = <T extends { period: string }>(rows: T[] | undefined) =>
    new Map((rows ?? []).map(row => [Number(row.period), row]))
  const depreciation = byYear(source.depreciationSchedule)
  const equity = byYear(source.equityCashFlowOutflowSchedule ?? source.equityContributionSchedule)
  const tax = byYear(source.taxAmountSchedule)
  const cashFlowOpex = byYear(source.cashFlowOperatingCostSchedule)
  const marketingCost = source.operatingCostRows.find(row => row.name.includes('بازاریابی'))?.amount ?? 0
  const operatingYears = new Set([
    ...(source.operatingCostSchedule ?? []).map(row => Number(row.period)),
    ...(source.cashFlowOperatingCostSchedule ?? []).map(row => Number(row.period)),
  ])
  return {
    ...(depreciation.size ? { depreciationByPeriod: years.map(year => depreciation.get(year)?.totalDepreciation ?? 0) } : {}),
    ...(equity.size ? { equityContributionsByPeriod: years.map(year => equity.get(year)?.amount ?? 0) } : {}),
    ...(tax.size ? { taxAmountOverridesByPeriod: years.map(year => tax.get(year)?.amount ?? 0) } : {}),
    ...(cashFlowOpex.size ? {
      cashFlowOpexByPeriod: years.map(year => cashFlowOpex.get(year)?.amount ?? 0),
      cashFlowCostOfSalesByPeriod: years.map(year => cashFlowOpex.has(year)
        ? (cashFlowOpex.get(year)?.amount ?? 0) + marketingCost : 0),
    } : {}),
    // Product operating schedules already include factory production costs.
    // Keep separately reported marketing costs, but never fall back to the
    // simplified model's aggregate fixed-cost estimate when COMFAR OPEX exists.
    ...(operatingYears.size ? {
      cashFlowFixedCostByPeriod: years.map(year => operatingYears.has(year) ? marketingCost : 0),
    } : {}),
  }
}

/** Restore report-derived integrated-steel sales, production-cost and tax schedules when a legacy backup stored empty parallel form arrays.
 * Non-empty user-entered schedules and explicit non-COMFAR tax policies are preserved.
 */
type ComfarImportedFinancialForms = {
  sales: unknown[]
  productionCosts: unknown[]
  tax: {
    system: string | null
    rates: unknown[]
    documentedAmounts?: unknown[]
    allowances: unknown[]
    lossCarryForward: boolean | null
    lossCarryForwardYears: number | null
    openingLossVintages: unknown[]
  }
}
export function mergeComfarImportedFinancialForms<T extends ComfarImportedFinancialForms>(
  projectId: string,
  saved: T,
  defaults: T,
): T {
  if (projectId !== 'comfar-integrated-steel-dri') return { ...defaults, ...saved }
  const sales = saved.sales.length ? saved.sales : defaults.sales
  const productionCosts = saved.productionCosts.length ? saved.productionCosts : defaults.productionCosts
  const defaultDocumentedAmounts = defaults.tax.documentedAmounts ?? []
  const savedDocumentedAmounts = saved.tax.documentedAmounts ?? []
  const restoreDocumentedTax = defaultDocumentedAmounts.length > 0 &&
    savedDocumentedAmounts.length === 0 &&
    (saved.tax.system === 'corporate' || saved.tax.system === null) &&
    saved.tax.lossCarryForward === null && saved.tax.lossCarryForwardYears === null &&
    saved.tax.allowances.length === 0 && saved.tax.openingLossVintages.length === 0
  const tax = restoreDocumentedTax
    ? { ...saved.tax, system: 'corporate', rates: [], documentedAmounts: defaultDocumentedAmounts }
    : saved.tax
  return { ...defaults, ...saved, sales, productionCosts, tax } as T
}

/** Preserve the 18-period HRCR200 calendar while applying COMFAR's terminal salvage to the final operating period for valuation at 12/1404. */
export function buildComfarOtherIncomeByPeriod(projectId:string,startYear:number,periodCount:number,rows:Array<{period:string;amount:number}>):number[]{
  const values=Array.from({length:periodCount},(_,index)=>rows.filter(row=>Number(row.period)===startYear+index).reduce((sum,row)=>sum+row.amount,0))
  if(projectId==='comfar-hr-coil-200k'&&periodCount>1){
    const terminalIndex=rows.reduce((max,row)=>Math.max(max,Number(row.period)-startYear),-1)
    if(terminalIndex>0&&terminalIndex<periodCount){values[terminalIndex-1]+=values[terminalIndex];values[terminalIndex]=0}
  }
  return values
}
