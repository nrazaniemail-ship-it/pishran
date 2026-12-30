/**
 * Step-by-step glossary of the terms a user meets while building a feasibility project.
 * The step ids match the wizard steps, so the wizard can open the glossary on the matching tab.
 * Each term explains: what it means, the unit/format to enter, where the value usually comes from, and a typical mistake.
 */
export type GlossaryStepId = 'profile' | 'stage' | 'process' | 'balance' | 'capex' | 'opex' | 'finance' | 'cashflow' | 'results' | 'reports'

export type GlossaryTerm = {
  term: string
  en: string
  meaning: string
  meaningEn: string
  /** unit or entry format */
  unit?: string
  /** where the number normally comes from (COMFAR report, Excel sheet, vendor offer, contract…) */
  source?: string
  /** a common mistake or a rule of thumb */
  caution?: string
  /** extra search words */
  keywords?: string
}

export type GlossaryStep = {
  id: GlossaryStepId
  number: number
  title: string
  en: string
  summary: string
  summaryEn: string
  /** what has to be filled so that the step counts as complete */
  toComplete: string[]
  terms: GlossaryTerm[]
}

const T = (term: string, en: string, meaning: string, meaningEn: string, extra: Partial<Pick<GlossaryTerm, 'unit' | 'source' | 'caution' | 'keywords'>> = {}): GlossaryTerm => ({ term, en, meaning, meaningEn, ...extra })

export const GLOSSARY: GlossaryStep[] = [
  {
    id: 'profile', number: 1, title: 'تعریف پروژه و تحلیل بازار', en: 'Project definition and market',
    summary: 'شناسنامهٔ پروژه، مبنای زمانی و پولی، شرکا و تنظیمات پایهٔ مشترک (تقویم، ارز، تورم، تنزیل و مالیات). هر عددی که در گام‌های بعد وارد می‌شود بر پایهٔ همین تنظیمات خوانده می‌شود، پس اول این گام را درست پر کنید.',
    summaryEn: 'Project identity, time and currency basis, partners and the shared foundation settings (calendar, currency, inflation, discounting, tax). Every later number is read on this basis.',
    toComplete: ['نام و موقعیت پروژه', 'سرمایه‌گذار/مجری', 'سال شروع، مدت ساخت و مدت بهره‌برداری', 'واحد پول و نرخ تبدیل', 'قیمت فروش یا قیمت محصولات', 'جمع سهم شرکا ۱۰۰٪ (در پروژهٔ مشارکتی)'],
    terms: [
      T('نوع پروژه', 'Project type', 'دستهٔ فعالیت: صنعتی، معدنی، کشاورزی، زیرساختی، گردشگری و غیره. فقط برای طبقه‌بندی و گزارش است و بر محاسبه اثر مستقیم ندارد.', 'Activity category (industrial, mining…); used for classification and reporting only.'),
      T('طبقه‌بندی پروژه', 'Project classification', 'مشخص می‌کند پروژه یک واحد کاملاً جدید است یا توسعه/بازسازی واحد موجود. در توسعه و بازسازی، باید «با پروژه» و «بدون پروژه» را جدا مقایسه کرد و فقط جریان افزایشی را سنجید.', 'New plant versus expansion/rehabilitation; for existing units evaluate the incremental flow (with minus without the project).', { caution: 'اگر واحد موجود دارید، جریان نقدی کل شرکت را به‌جای جریان افزایشی وارد نکنید.', keywords: 'جدید توسعه بازسازی افزایشی' }),
      T('سطح مطالعه', 'Study level', 'مطالعهٔ فرصت (برآورد سریع و خشن) یا مطالعهٔ امکان‌سنجی (برآورد مستند). هرچه سطح بالاتر، انتظار مستندسازی منابع بیشتر است.', 'Opportunity study (rough) or feasibility study (documented estimate).'),
      T('واحد پول حسابداری', 'Accounting currency', 'ارزی که همهٔ جداول و گزارش‌ها به آن نمایش داده می‌شود (مثلاً ریال، میلیون ریال، یورو). همهٔ ارزهای دیگر با نرخ تبدیل به آن بازگردانده می‌شوند.', 'The currency in which all tables and reports are shown; other currencies convert into it.', { unit: 'کد ارز، مثل IRR یا EUR', caution: 'واحد شمارش (مثلاً «هزار» یا «میلیون») را با واحد پول اشتباه نگیرید؛ یک بار انتخاب کنید و همه‌جا ثابت بماند.' }),
      T('نرخ تبدیل ارز', 'Exchange rate', 'چند واحد از ارز محلی معادل یک واحد ارز خارجی است. اگر پروژه ارز خارجی دارد، برای هر دوره نرخ جداگانه لازم است.', 'Local-currency units per one foreign-currency unit, per period.', { unit: 'واحد ارز محلی به ازای ۱ واحد ارز خارجی' }),
      T('سال شروع پروژه', 'Start year', 'سال اولین دوره ساخت. تقویم مالی، تعدیل تورمی و گزارش‌ها از همین سال شمرده می‌شوند.', 'First construction year; the calendar and escalation start here.', { unit: 'سال، چهاررقمی (مثلاً ۱۴۰۲)' }),
      T('مدت ساخت', 'Construction period', 'تعداد سال‌هایی که فقط سرمایه‌گذاری انجام می‌شود و فروش وجود ندارد.', 'Number of years in which only investment occurs and there are no sales.', { unit: 'سال' }),
      T('مدت بهره‌برداری', 'Operating period', 'تعداد سال‌هایی که پروژه تولید و فروش دارد؛ افق ارزیابی همین مدت به‌علاوهٔ ساخت است.', 'Years with production and sales; the evaluation horizon is construction plus operation.', { unit: 'سال' }),
      T('پروژهٔ مشارکت مشترک', 'Joint venture', 'اگر چند شریک پروژه را تأمین مالی می‌کنند فعال می‌شود. آن‌وقت سهم سرمایه و سهم سود هر شریک ثبت و بازده هر شریک جداگانه محاسبه می‌شود.', 'Enabled when several partners fund the project; each partner’s share and return are computed separately.', { keywords: 'شریک سهامدار مشارکت' }),
      T('سهم سرمایه شریک', 'Capital share', 'درصدی از کل آورده سهامداران که هر شریک تأمین می‌کند. جمع همهٔ شرکا باید دقیقاً ۱۰۰٪ شود.', 'Percentage of total equity each partner contributes; must sum to 100%.', { unit: 'درصد' }),
      T('سهم مشارکت در سود', 'Profit share', 'درصدی از سود قابل تقسیم که به هر شریک می‌رسد؛ می‌تواند با سهم سرمایه فرق داشته باشد (مثلاً شریک فنی با آورده کم).', 'Share of distributable profit; may differ from the capital share.', { unit: 'درصد' }),
      T('تحلیل اقتصادی', 'Economic analysis', 'ارزیابی از دید جامعه، نه فقط سرمایه‌گذار: با قیمت‌های سایه، یارانه، مالیات و آثار جانبی. اگر فقط توجیه مالی می‌خواهید لازم نیست فعال شود.', 'Evaluation from the society’s point of view with shadow prices, subsidies and externalities.'),
      T('تحلیل مراکز هزینه', 'Cost-centre analysis', 'هزینه‌ها و دارایی‌ها را به مراکزی مثل تولید، انبار، خدمات و اداری نسبت می‌دهد تا بهای تمام‌شدهٔ هر محصول را بشود پیگیری کرد.', 'Assigns costs and assets to centres (production, store, services, admin) so unit cost can be traced.'),
      T('تحلیل ارزش افزوده', 'Value-added analysis', 'سهم پروژه در تولید ملی را (دستمزد، سود، مالیات، بهره) محاسبه و میان ذی‌نفعان توزیع می‌کند.', 'Measures the project’s contribution to national output and its distribution among stakeholders.'),
      T('تناوب دوره مالی', 'Period frequency', 'طول هر ستون جدول‌ها: سالانه، شش‌ماهه، فصلی یا ماهانه. هرچه ریزتر، محاسبه دقیق‌تر ولی ورود داده بیشتر می‌شود.', 'Length of each column: annual, semi-annual, quarterly or monthly.', { caution: 'پس از ورود داده، تغییر تناوب ستون‌ها را جابه‌جا می‌کند؛ پیش از شروع تصمیم بگیرید.' }),
      T('ماه آغاز سال مالی', 'Fiscal year start month', 'ماهی که سال مالی از آن شروع می‌شود (در ایران معمولاً فروردین = ۱). برای تجمیع دوره‌های کوتاه‌تر از سال و مالیات لازم است.', 'Month in which the fiscal year starts; needed to aggregate sub-annual periods.', { unit: 'عدد ۱ تا ۱۲' }),
      T('مبنای شمارش روز', 'Day-count basis', 'تعداد روزهای سال برای محاسبه بهره و تنزیل: ۳۶۵ روز، ۳۶۰ روز یا روزشمار واقعی. باید با قرارداد وام همخوان باشد.', 'Days per year used for interest and discounting: 365, 360 or actual days; should match the loan contract.', { unit: '۳۶۰ / ۳۶۵ / واقعی' }),
      T('زمان‌بندی جریان نقدی برای تنزیل', 'Cash-flow timing', '«پایان دوره» یعنی همهٔ جریان‌های یک دوره در آخر آن می‌افتند؛ «میانه دوره» یعنی وسط. COMFAR به‌طور معمول پایان دوره را به کار می‌برد.', 'End-of-period or mid-period timing of flows for discounting; COMFAR normally uses end of period.', { caution: 'برای تطبیق با گزارش کامفار همان قرارداد را انتخاب کنید.' }),
      T('تاریخ ارزش‌گذاری', 'Valuation date', 'تاریخی که ارزش فعلی نسبت به آن محاسبه می‌شود؛ معمولاً ابتدای ساخت.', 'Date to which present values are discounted; usually the start of construction.'),
      T('سال مرجع', 'Reference year', 'سالی که قیمت‌ها بر مبنای آن بیان شده‌اند (پایهٔ قیمت). اگر قیمت‌ها از چند سال مختلف است باید تعدیل شود.', 'Price base year in which all prices are stated.', { unit: 'سال چهاررقمی' }),
      T('تعداد دوره‌های مالی', 'Number of periods', 'تعداد ستون‌های تقویم؛ از مدت ساخت و بهره‌برداری و تناوب دوره خودکار ساخته می‌شود و دستی وارد نمی‌شود.', 'Number of calendar columns; derived from construction, operation and period frequency.'),
      T('ارز محلی و ارز مرجع', 'Local and reference currency', 'ارز محلی ارز کشور اجراست؛ ارز مرجع ارزی است که گزارش و ارزیابی به آن انجام می‌شود. COMFAR یک ارز محلی و تا ۱۹ ارز خارجی می‌پذیرد.', 'Local currency of the host country versus the reference currency for reporting; up to 19 foreign currencies.'),
      T('شاخص تورم', 'Inflation index', 'منحنی رشد قیمت که برای فروش، هزینه‌ها و سرمایه‌گذاری می‌تواند جدا باشد. هر شاخص نرخ‌های دوره‌ای دارد. اگر خاموش باشد، همهٔ ورودی‌ها قیمت ثابت هستند.', 'Price-growth curve, separate for sales, costs and investment; if off all inputs are constant prices.', { unit: 'درصد در سال' }),
      T('تعدیل واقعی قیمت و هزینه', 'Real price/cost adjustment', 'رشد یا کاهش قیمت یک قلم بیش از تورم عمومی (مثلاً قیمت جهانی فولاد). مستقل از شاخص تورم اعمال می‌شود.', 'Growth or decline of a price beyond general inflation.', { unit: 'درصد در سال' }),
      T('تجدید ارزیابی دارایی‌های ثابت', 'Fixed-asset revaluation', 'ارزش دفتری دارایی‌ها را در طول زمان با شاخص هزینه (یا شاخص مخصوص هر دارایی) بالا می‌برد؛ استهلاک و مالیات را تغییر می‌دهد.', 'Re-values book value of assets with a cost index, affecting depreciation and tax.'),
      T('سرمایه در گردش خودکار (روزهای پوشش)', 'Automatic working capital (days of cover)', 'به‌جای وارد کردن سرمایه در گردش دستی، تعداد روز مطالبات، موجودی، نقد و پرداختنی را بدهید تا برنامه آن را از فروش و هزینه‌ها حساب کند.', 'Instead of entering working capital manually, give receivable, stock, cash and payable days and let the model derive it.', { unit: 'روز (۰ تا ۳۶۵)' }),
      T('نرخ تنزیل مالی', 'Financial discount rate', 'نرخی که جریان‌های نقدی سرمایه‌گذار را به ارزش فعلی می‌برد؛ حداقل بازده مورد انتظار. NPV و IRR با آن سنجیده می‌شوند.', 'Rate that discounts investor cash flows; the minimum required return.', { unit: 'درصد در سال', source: 'WACC، نرخ بازده مورد انتظار سهامدار یا دستورالعمل بانک' }),
      T('نرخ تنزیل اقتصادی', 'Economic discount rate', 'نرخ تنزیل اجتماعی برای تحلیل اقتصادی؛ معمولاً از نرخ مالی کمتر است.', 'Social discount rate used in the economic analysis; usually lower than the financial rate.', { unit: 'درصد در سال' }),
      T('گروه سهام و نرخ تنزیل هر گروه', 'Equity group', 'اگر سهامداران با بازده مورد انتظار متفاوت دارید (محلی/خارجی)، هر گروه با سهم و نرخ تنزیل خودش ثبت می‌شود؛ جمع سهم‌ها ۱۰۰٪ است.', 'Shareholder classes with different required returns; shares sum to 100%.'),
      T('نظام مالیاتی', 'Tax regime', 'نوع مالیات بر درآمد شرکت و نرخ هر دوره؛ شامل معافیت، تعطیلات مالیاتی یا نرخ ترجیحی. اگر مبلغ مالیات گزارش مرجع مستند است همان را وارد کنید.', 'Corporate-tax type and period rates, including holidays or preferential rates.', { unit: 'درصد از سود مشمول' }),
      T('انتقال زیان مالیاتی', 'Tax-loss carry-forward', 'زیان دوره‌های اول در سال‌های بعدی از سود مشمول کسر می‌شود؛ مدت انتقال را (تعداد سال) مشخص کنید.', 'Early losses are deducted from later profits for a stated number of years.', { unit: 'سال' }),
      T('مرکز هزینه', 'Cost centre', 'واحد سازمانی یا فرآیندی که هزینه به آن تخصیص می‌یابد (تولید، انبار، محیط زیست، بازاریابی، خدمات، اداری). هر مرکز کد و نام یکتا دارد و می‌تواند والد داشته باشد.', 'Organisational/process unit to which costs are assigned; has a unique code and optional parent.'),
    ],
  },
  {
    id: 'stage', number: 2, title: 'محصولات و ظرفیت تولید', en: 'Products and capacity',
    summary: 'چه محصولی، با چه ظرفیتی، با چه قیمتی و در چه بازاری فروخته می‌شود. ظرفیت و قیمت، دو عدد تعیین‌کنندهٔ درآمدند و بیشترین اثر را بر NPV دارند.',
    summaryEn: 'What is sold, at what capacity, price and market. Capacity and price drive revenue and have the largest effect on NPV.',
    toComplete: ['حداقل یک محصول با نام، واحد و مقدار', 'ظرفیت اسمی بزرگ‌تر از صفر', 'جمع ظرفیت محصولات برابر ظرفیت اسمی کل', 'قیمت فروش (داخلی یا صادراتی)'],
    terms: [
      T('محصول اصلی و محصول جانبی', 'Main product and by-product', 'محصول اصلی دلیل وجود پروژه است؛ محصول جانبی (مثل ضایعات قابل فروش یا گوگرد) هم فروش و هم هزینه دارد و باید جدا ثبت شود.', 'The main product is the reason for the project; by-products have their own sales and costs.'),
      T('ظرفیت اسمی', 'Nameplate capacity', 'حداکثر تولید طراحی‌شدهٔ خط در شرایط مرجع (مثلاً ۲۰۰٬۰۰۰ تن در سال) طبق گارانتی سازنده.', 'Design output of the line under reference conditions, per vendor guarantee.', { unit: 'تن در سال', source: 'پیشنهاد سازنده یا گزارش COMFAR', caution: 'ظرفیت اسمی را با تولید قابل فروش یکی نگیرید.' }),
      T('ظرفیت عملی قابل فروش', 'Practical saleable capacity', 'ظرفیت اسمی × دسترس‌پذیری × بازده. تولیدی که واقعاً می‌توان فروخت و مبنای درآمد است.', 'Nameplate × availability × yield; what can really be sold and the revenue basis.', { unit: 'تن در سال' }),
      T('ساعات کار در روز و روزهای کاری', 'Hours per day and operating days', 'مبنای محاسبه ساعات مفید سالانه؛ توقفات برنامه‌ریزی‌شده و تعطیلات را از ۳۶۵ روز کم می‌کنند.', 'Basis of annual operating hours after planned stops and holidays.', { unit: 'ساعت/روز و روز/سال' }),
      T('دسترس‌پذیری', 'Availability', 'نسبت زمان آمادهٔ کار تجهیز به کل زمان؛ توقف برنامه‌ریزی‌نشده آن را پایین می‌آورد.', 'Share of time equipment is ready to run; unplanned stops lower it.', { unit: 'درصد (۰ تا ۱۰۰)', source: 'آمار بهره‌برداری واحدهای مشابه' }),
      T('بازده', 'Yield', 'نسبت محصول خوب به خوراک مصرفی؛ ضایعات و برگشتی‌ها آن را کم می‌کنند.', 'Ratio of good product to feed; scrap and rework reduce it.', { unit: 'درصد' }),
      T('ضریب ظرفیت‌گیری (رمپ)', 'Capacity ramp-up', 'درصدی از ظرفیت عملی که در سال‌های اول بهره‌برداری قابل تحقق است (مثلاً ۶۰٪، ۸۰٪، ۱۰۰٪).', 'Share of practical capacity achievable in the first operating years.', { unit: 'درصد برای هر سال' }),
      T('سهم محصول از تولید', 'Product mix share', 'سهم هر محصول از ظرفیت کل؛ جمع ظرفیت محصولات باید با ظرفیت اسمی کل برابر باشد.', 'Each product’s share of total capacity; the sum must equal total nameplate capacity.', { unit: 'تن یا درصد' }),
      T('تقاضای بازار، تولید داخلی، واردات و صادرات', 'Demand, production, imports, exports', 'اطلاعات بازار برای اثبات اینکه محصول فروش می‌رود: مصرف ظاهری = تولید + واردات − صادرات.', 'Market data proving the product can be sold: apparent consumption = production + imports − exports.', { unit: 'تن در سال' }),
      T('سهم بازار هدف', 'Target market share', 'بخشی از بازار که پروژه انتظار دارد به‌دست آورد؛ باید با ظرفیت و قیمت سازگار باشد.', 'Share of the market the project expects to capture.', { unit: 'درصد' }),
      T('قیمت داخلی و قیمت صادراتی', 'Domestic and export price', 'قیمت خالص فروش هر واحد (بدون مالیات بر ارزش افزوده) در بازار داخل و خارج. قیمت ترکیبی از وزن این دو به‌دست می‌آید.', 'Net selling price per unit in domestic and export markets; the blended price weights both.', { unit: 'واحد پول به ازای هر تن', source: 'قیمت بورس کالا، قراردادها یا گزارش بازار', caution: 'قیمت با مالیات را به‌جای قیمت خالص وارد نکنید.' }),
      T('برنامه فروش', 'Sales schedule', 'مقدار و قیمت خالص فروش هر محصول در هر دوره. جدول درآمد از ضرب این دو ساخته می‌شود.', 'Quantity and net price per product per period; revenue is their product.'),
      T('مالیات فروش', 'Sales tax', 'درصد مالیات غیرمستقیم (مثل ارزش افزوده) روی فروش که از مشتری گرفته و به دولت پرداخت می‌شود؛ جزء درآمد پروژه نیست.', 'Indirect tax collected from the customer and paid to the state; not project revenue.', { unit: 'درصد' }),
      T('سیاست موجودی کالای ساخته‌شده', 'Finished-goods inventory policy', 'چند روز فروش به‌صورت موجودی نگه داشته می‌شود. «روزهای پوشش» مقدار موجودی را از برنامه فروش حساب می‌کند.', 'How many days of sales are held in stock; "days of cover" derives stock from the sales schedule.', { unit: 'روز' }),
      T('ارزش‌گذاری موجودی', 'Inventory valuation', 'ارزش کالای ساخته‌شده با «بهای تمام‌شده کامل» یا «هزینه متغیر» محاسبه شود؛ بر سرمایه در گردش و سود اثر دارد.', 'Finished goods valued at full cost or variable cost; affects working capital and profit.'),
    ],
  },
  {
    id: 'process', number: 3, title: 'فرآیند تولید و موازنه مواد', en: 'Process and material balance',
    summary: 'مسیر تولید و رابطهٔ مقدار خوراک و محصول. اگر موازنه جرم درست نباشد، هزینهٔ مواد و ظرفیت واقعی هر دو غلط برآورد می‌شوند.',
    summaryEn: 'The production route and the quantity relation between feed and product. A wrong mass balance misstates both material cost and real capacity.',
    toComplete: ['فناوری یا مسیر فرآیندی', 'پارامترهای فنی با نام، واحد، منبع و مقدار', 'ردیف‌های موازنه مواد با مقدار مثبت', 'حداقل یک ماده/ورودی اصلی'],
    terms: [
      T('فناوری و مسیر فرآیندی', 'Technology and process route', 'روش تولید انتخاب‌شده (مثلاً نورد گرم کلاف از اسلب، احیای مستقیم هات‌لینک). با محصول، ظرفیت و خوراک سازگار باشد.', 'Chosen production method; must match product, capacity and feed.'),
      T('تجهیز اصلی', 'Key equipment', 'ماشین‌آلات تعیین‌کنندهٔ ظرفیت خط (کوره، قفسهٔ نورد، مبدل). ظرفیت هر یک با برنامهٔ تولید مقایسه می‌شود.', 'Machines that determine line capacity; each is compared with the production plan.'),
      T('گلوگاه', 'Bottleneck', 'کندترین تجهیز یا مرحله که ظرفیت کل خط را محدود می‌کند؛ ظرفیت اسمی نباید از ظرفیت گلوگاه بیشتر باشد.', 'The slowest unit that caps total line output; nameplate must not exceed it.', { unit: 'تن در سال' }),
      T('پارامتر فنی', 'Technical parameter', 'عدد مشخصهٔ فرآیند (ضخامت، عرض، دمای کوره، مصرف ویژه). نام، واحد، مقدار و منبع آن لازم است تا قابل ردیابی باشد.', 'A process characteristic with name, unit, value and source for traceability.', { source: 'کاتالوگ سازنده، گزارش مهندسی' }),
      T('موازنه جرم', 'Mass balance', 'ورودی = خروجی + ضایعات + تغییر موجودی. برای کل خط و هر مرحله باید بسته شود.', 'Input = output + losses + change in stock; must close for the line and each stage.'),
      T('ضریب مصرف ویژه', 'Specific consumption', 'مقدار ماده یا انرژی به ازای هر تن محصول خوب (مثلاً ۱٫۰۵ تن اسلب به ازای هر تن کلاف).', 'Quantity of material/energy per tonne of good product.', { unit: 'واحد ماده به ازای هر تن محصول' }),
      T('ضایعات', 'Scrap / losses', 'بخشی از خوراک که محصول نمی‌شود (برش‌ها، پوسته، ریخته‌گری ناقص). در بازده لحاظ می‌شود.', 'Feed that does not become product; reflected in yield.', { unit: 'درصد' }),
      T('ورودی و خروجی', 'Input and output', 'نوع هر ردیف موازنه: خوراکی که مصرف می‌شود یا محصولی که تولید می‌شود. نوع را درست انتخاب کنید تا هزینه و درآمد جابه‌جا نشود.', 'Row type in the balance: consumed feed or produced output.'),
      T('منبع داده', 'Data source', 'مرجع هر عدد (گزارش، قرارداد، پیشنهاد). عدد بدون منبع «برآورد» حساب می‌شود و در گزارش با هشدار می‌آید.', 'Reference for each number; unsourced numbers are treated as estimates and flagged.'),
      T('مقدار متنی', 'Text value', 'برای مشخصه‌هایی که عدد نیستند (گرید فولاد، استاندارد) یا بازه (۰٫۲ تا ۳ میلی‌متر).', 'For non-numeric characteristics (grade, standard) or ranges.'),
    ],
  },
  {
    id: 'balance', number: 4, title: 'مصارف زیربنایی و فرآیندی', en: 'Utilities and process consumption',
    summary: 'آب، برق، گاز و مواد مصرفی؛ مصرف فنی را به هزینهٔ سالانه تبدیل می‌کند. قیمت واحد این اقلام معمولاً از تعرفه‌های رسمی گرفته می‌شود.',
    summaryEn: 'Water, power, gas and consumables; converts technical consumption into annual cost using tariffs.',
    toComplete: ['برای هر قلم: نام، واحد، مقدار مصرف و قیمت واحد', 'مقدار و قیمت بزرگ‌تر از صفر'],
    terms: [
      T('یوتیلیتی', 'Utility', 'خدمات زیربنایی مورد نیاز تولید: برق، گاز طبیعی، آب، بخار، هوای فشرده.', 'Services needed for production: power, natural gas, water, steam, compressed air.'),
      T('برق', 'Electricity', 'هم توان نصب‌شده (kW یا MW) برای هزینهٔ انشعاب، هم مصرف انرژی (kWh) برای هزینهٔ جاری مطرح است.', 'Both connected load (kW/MW, for connection cost) and energy (kWh, running cost).', { unit: 'kWh به ازای هر تن' }),
      T('گاز طبیعی', 'Natural gas', 'مصرف حرارتی کوره‌ها و دیگ‌ها؛ با واحد استاندارد حجم یا انرژی وارد می‌شود.', 'Thermal consumption of furnaces and boilers.', { unit: 'Nm³ به ازای هر تن' }),
      T('آب', 'Water', 'آب صنعتی، خنک‌کننده و آشامیدنی؛ مصرف و قیمت هر کدام جدا ثبت شود.', 'Process, cooling and potable water; record each separately.', { unit: 'متر مکعب به ازای هر تن' }),
      T('مواد و اقلام مصرفی', 'Consumables', 'اقلامی که با تولید تمام می‌شوند و جزء خوراک نیستند (الکترود، گاز صنعتی، مواد شیمیایی، سیال نورد).', 'Items consumed by production that are not the main feed.'),
      T('تعرفه', 'Tariff', 'قیمت رسمی انرژی و آب؛ معمولاً پلکانی یا فصلی است. قیمت میانگین سالانه را وارد کنید و تعرفه ساعت اوج را فراموش نکنید.', 'Official price of energy/water, often tiered or seasonal; enter the annual average.', { source: 'ابلاغیهٔ شرکت برق، گاز و آب' }),
      T('هزینه یوتیلیتی به ازای هر تن', 'Utility cost per tonne', 'جمع هزینه مصرف تقسیم بر تولید خوب؛ برای مقایسه با واحدهای مشابه به‌کار می‌رود.', 'Total utility cost divided by good product, used for benchmarking.', { unit: 'واحد پول به ازای هر تن' }),
      T('هزینه سالانه در ظرفیت عملی', 'Annual cost at practical capacity', 'مصرف × قیمت × ظرفیت عملی؛ همان عددی که در هزینه‌های بهره‌برداری دیده می‌شود.', 'Consumption × price × practical capacity; the number that appears in operating costs.'),
      T('ظرفیت اتصال', 'Connection capacity', 'حداکثر توانی که شبکه باید تأمین کند؛ هزینهٔ انشعاب و تأسیسات آن در سرمایه‌گذاری ثابت می‌آید، نه در هزینه جاری.', 'Maximum load the network must supply; its cost belongs to fixed investment, not running cost.'),
    ],
  },
  {
    id: 'capex', number: 5, title: 'هزینه‌های دوره ساخت (CAPEX)', en: 'Construction-period costs (CAPEX)',
    summary: 'هزینه ایجاد دارایی‌ها تا آمادهٔ بهره‌برداری شدن، به تفکیک طبقه، ارز، دورهٔ تحصیل و شرایط استهلاک. اینجا بیشترین ردیف و بیشترین اصطلاح تخصصی هست.',
    summaryEn: 'Cost of creating the assets until operational readiness, by class, currency, acquisition period and depreciation terms.',
    toComplete: ['هر قلم: عنوان، مقدار و قیمت واحد', 'جمع سرمایه‌گذاری ثبت‌شده بزرگ‌تر از صفر', 'هر قلم دارایی: ارز، مرکز هزینه و دورهٔ تحصیل', 'شرایط استهلاک مستند یا تأییدشده'],
    terms: [
      T('سرمایه‌گذاری ثابت (CAPEX)', 'Fixed investment (CAPEX)', 'مجموع هزینه‌های ایجاد داراییِ بلندمدت: زمین، ساختمان، ماشین‌آلات و تجهیزات، تأسیسات، نصب، مهندسی و غیره.', 'Total cost of creating long-lived assets.'),
      T('طبقهٔ دارایی', 'Asset class', 'گروه دارایی: زمین، محوطه‌سازی، ساختمان و ابنیه، ماشین‌آلات، تأسیسات زیربنایی، وسایل نقلیه، تجهیزات اداری، نامشهود، قبل از بهره‌برداری، سایر. روش استهلاک و گزارش بر پایهٔ طبقه است.', 'Group of the asset; depreciation and reports are by class.', { caution: 'زمین استهلاک ندارد؛ برای آن روش استهلاک انتخاب نکنید.' }),
      T('منشأ دارایی', 'Asset origin', '«محلی» یعنی خرید در داخل با ارز محلی؛ «خارجی» یعنی وارداتی با ارز خارجی. تفکیک برای سهم ارزی و ریسک نرخ ارز لازم است.', 'Local (domestic currency) or foreign (imported, foreign currency); separates foreign-exchange exposure.'),
      T('ارز دارایی', 'Asset currency', 'ارزی که قیمت قلم به آن ثبت شده است. دارایی محلی باید به ارز محلی و دارایی خارجی به یکی از ارزهای خارجی تعریف‌شده باشد.', 'Currency in which the item price is recorded.'),
      T('مقدار و قیمت واحد', 'Quantity and unit price', 'مبلغ هر ردیف = مقدار × قیمت واحد. حمل، بیمه، عوارض گمرکی و نصب را یا در قیمت لحاظ کنید یا ردیف جدا بزنید، ولی دوبار نشمارید.', 'Row amount = quantity × unit price; include freight, insurance, duties and installation once.', { source: 'پیشنهاد فنی-بازرگانی، فایل CAPEX' }),
      T('دورهٔ تحصیل / نوبت تحصیل', 'Acquisition period', 'دوره‌ای که هزینه پرداخت می‌شود (سال یا ماه). یک قلم می‌تواند در چند دوره بخش‌بخش خرید شود. زمان‌بندی، جریان نقدی و بهره دوران ساخت را تعیین می‌کند.', 'Period in which the cost is paid; one item can be bought over several periods.'),
      T('مبنای دورهٔ تحصیل', 'Acquisition-period basis', '«مستند به فایل منبع» یعنی از جدول منبع آمده؛ «تأییدشده توسط کاربر» یعنی خودتان تأیید کرده‌اید؛ «برآورد تناسبی» تقسیم تقریبی است؛ «تخصیص‌نیافته» هنوز زمان‌بندی نشده. دو مورد آخر تا تأیید مبنای جریان نقدی قطعی نیستند.', 'Documented, user-confirmed, proportional estimate or unallocated; the last two are not final until confirmed.'),
      T('نرخ تبدیل به ارز محلی', 'Conversion rate', 'برای خرید خارجی، نرخی که مبلغ را به ارز محلی می‌برد؛ باید مثبت و مربوط به همان دوره باشد.', 'Rate converting a foreign purchase to local currency; positive and period-specific.'),
      T('مرکز هزینه دارایی', 'Asset cost centre', 'مرکزی که هزینه و استهلاک این دارایی به آن بار می‌شود (در صورت فعال بودن تحلیل مراکز هزینه اجباری است).', 'The centre to which the asset’s cost and depreciation are charged.'),
      T('روش استهلاک', 'Depreciation method', 'قاعدهٔ تقسیم بهای دارایی در عمر مفید: خط مستقیم، نزولی، مجموع سنوات و غیره. بعضی روش‌ها فقط در فهرست‌اند و محاسبه فعال ندارند.', 'Rule that spreads cost over the useful life: straight-line, declining balance, etc.'),
      T('شروع استهلاک', 'Depreciation start', 'از کجا شروع می‌شود: پس از راه‌اندازی/بهره‌برداری یا از تحصیل. در ایران معمولاً از شروع بهره‌برداری.', 'When depreciation starts: after commissioning or from acquisition.'),
      T('نرخ و مدت استهلاک', 'Rate and life', 'نرخ سالانهٔ استهلاک (درصد) یا عمر مفید به سال و ماه؛ این دو باید سازگار باشند (نرخ ۲۰٪ = ۵ سال).', 'Annual rate or useful life; the two must agree (20% = 5 years).', { unit: 'درصد در سال یا سال/ماه', source: 'جدول استهلاک قانون مالیات‌های مستقیم' }),
      T('ماه‌های سال اول استهلاک', 'First-year depreciation months', 'اگر دارایی وسط سال آماده شود، فقط ماه‌های باقی‌مانده در سال اول استهلاک می‌خورد.', 'Only the remaining months of the first year are depreciated.', { unit: 'عدد ۱ تا ۱۲' }),
      T('ارزش اسقاط', 'Scrap value', 'درصدی از بهای اولیه که در پایان عمر باقی می‌ماند و مشمول استهلاک نیست.', 'Share of the original cost left at end of life.', { unit: 'درصد (۰ تا ۱۰۰)' }),
      T('ارزش بازیافتی', 'Recovery / residual value', 'ارزش دارایی‌های ثابت در پایان افق به‌علاوهٔ آزادسازی سرمایه در گردش؛ در COMFAR در ستون جدا (دورهٔ n+1) می‌آید و به جریان نقدی آخر اضافه می‌شود.', 'Residual value of fixed assets plus working-capital release at the end of the horizon, shown in a separate column.', { caution: 'جریان نقدی بدون ارزش بازیافتی NPV را کمتر از کامفار نشان می‌دهد.', keywords: 'recovery salvage باقی‌مانده' }),
      T('فروش و واگذاری دارایی', 'Asset sale', 'فروش داراییِ تحصیل‌شده در میانهٔ عمر: قیمت فروش (دستی یا به ارزش دفتری)، تاریخ و ارز. عایدی یا زیان فروش در سود و زیان و مالیات اثر دارد.', 'Selling an acquired asset mid-life; the gain or loss affects profit and tax.'),
      T('ارزش دفتری', 'Book value', 'بهای اولیه منهای استهلاک انباشته؛ مبنای تعیین عایدی یا زیان فروش.', 'Original cost less accumulated depreciation.'),
      T('مخارج پیش از تولید (قبل از بهره‌برداری)', 'Pre-production expenditure', 'هزینه‌های ایجاد شرکت، مطالعه، آموزش، راه‌اندازی آزمایشی و بهره دوران ساخت که قبل از تولید تجاری رخ می‌دهد و معمولاً مستهلک می‌شود.', 'Company set-up, studies, training, trial runs and construction-period interest before commercial production.'),
      T('بهره سرمایه‌ای‌شده', 'Capitalised interest', 'بهره وام در دوران ساخت که به‌جای هزینه، به بهای دارایی اضافه می‌شود. در جدول «مخارج پیش از تولید» دیده می‌شود.', 'Construction-period interest added to the asset cost instead of expensed.'),
      T('هزینه‌های احتمالی', 'Contingencies', 'ذخیرهٔ درصدی برای خطای برآورد و رویدادهای پیش‌بینی‌نشده؛ معمولاً ۵ تا ۱۰٪ مجموع قبل از آن.', 'A percentage reserve for estimation error; typically 5–10%.', { unit: 'درصد' }),
      T('سهم خارجی', 'Foreign share', 'درصدی از سرمایه‌گذاری که به ارز خارجی خرید می‌شود؛ برای مدیریت ریسک ارز و تأمین مالی ارزی لازم است.', 'Percentage of investment purchased in foreign currency.', { unit: 'درصد' }),
      T('تطبیق دفتر دارایی با CAPEX', 'Asset-ledger reconciliation', 'کنترلی که جمع نوبت‌های تحصیل را با CAPEX هدف مقایسه می‌کند؛ باید «منطبق» باشد.', 'Check comparing summed acquisitions with the target CAPEX; must show matched.'),
    ],
  },
  {
    id: 'opex', number: 6, title: 'هزینه‌های دوره بهره‌برداری (OPEX)', en: 'Operating costs (OPEX)',
    summary: 'هزینه سالانهٔ پایدار تولید و فروش، شامل مواد، انرژی، نیروی انسانی، تعمیرات و سربار، و نیاز به سرمایه در گردش.',
    summaryEn: 'Steady annual production and selling cost, plus working-capital need.',
    toComplete: ['هر قلم هزینه: عنوان، مقدار و قیمت', 'جمع هزینه بهره‌برداری بزرگ‌تر از صفر', 'درصد ثابت/متغیر هر قلم', 'سرمایه در گردش (روزها یا مبلغ)'],
    terms: [
      T('هزینه تولید (کارخانه)', 'Factory production cost', 'مواد اولیه، انرژی، دستمزد مستقیم، تعمیرات و سربار کارخانه. استهلاک و هزینه مالی جدا نشان داده می‌شوند.', 'Materials, energy, direct labour, maintenance and plant overhead; depreciation and financing are shown separately.'),
      T('هزینهٔ مستقیم و غیرمستقیم', 'Direct and indirect cost', 'مستقیم: قابل انتساب به یک محصول (مواد، انرژی). غیرمستقیم: مشترک بین محصولات (سربار، اداری).', 'Direct: attributable to one product; indirect: shared across products.'),
      T('هزینه ثابت و متغیر', 'Fixed and variable cost', 'متغیر با تولید تغییر می‌کند (مواد، انرژی)؛ ثابت مستقل از تولید است (حقوق، بیمه). نقطهٔ سربه‌سر از همین تفکیک ساخته می‌شود.', 'Variable moves with output; fixed does not; break-even comes from this split.', { unit: 'درصد ثابت و درصد متغیر هر قلم (جمع ۱۰۰٪)' }),
      T('مبنای هزینه', 'Cost basis', '«ظرفیت اسمی»: مبلغ برای ظرفیت کامل وارد می‌شود و با تولید تعدیل می‌شود؛ «به ازای واحد محصول»: مقدار × تولید؛ «تعدیل دوره‌ای»: هر دوره مبلغ مخصوص خودش.', 'At nominal capacity, per unit of output, or period-by-period adjustments.'),
      T('مقدار و قیمت استاندارد', 'Standard quantity and price', 'مقدار و قیمت واحد در شرایط عادی؛ جمع استاندارد = مقدار × قیمت و پایهٔ تعدیل‌های دوره‌ای است.', 'Quantity and price under normal conditions; the base of period adjustments.'),
      T('ماهیت هزینه', 'Cost nature', 'مواد، نیروی انسانی، بازاریابی یا سایر؛ برای جدول مشارکت و گزارش تحلیلی لازم است.', 'Material, personnel, marketing or other; used in the contribution table.'),
      T('مواد اولیه', 'Raw materials', 'مهم‌ترین هزینهٔ فولاد؛ مقدار از موازنه جرم و قیمت از قرارداد یا بازار می‌آید.', 'The largest steel cost item; quantity from the mass balance, price from contracts.'),
      T('نیروی انسانی', 'Personnel', 'حقوق، مزایا و بیمهٔ کارکنان؛ تعداد نفر × هزینهٔ سالانهٔ هر نفر.', 'Wages, benefits and insurance: headcount × annual cost per person.', { unit: 'واحد پول در سال' }),
      T('تعمیرات و نگهداری', 'Maintenance', 'معمولاً درصدی از ارزش دارایی (۱ تا ۴٪ در سال)؛ با افزایش عمر دارایی بیشتر می‌شود.', 'Usually a percentage of asset value per year, rising with age.', { unit: '٪ از سرمایه‌گذاری' }),
      T('سربار اداری و هزینه بازاریابی', 'Administrative overhead and marketing', 'هزینه‌های ستادی و فروش که در تولید کارخانه نیستند؛ در کامفار جدا از هزینه کارخانه گزارش می‌شوند.', 'Head-office and selling costs, reported separately from factory cost.'),
      T('سرمایه در گردش', 'Working capital', 'وجه نقد لازم برای فاصله بین پرداخت هزینه‌ها و دریافت فروش: مطالبات + موجودی‌ها + نقد − پرداختنی‌ها.', 'Cash tied up between paying costs and collecting sales: receivables + stock + cash − payables.', { caution: 'افزایش سرمایه در گردش یک خروج نقدی است، نه هزینه سود و زیان.' }),
      T('روزهای مطالبات، موجودی، نقد و پرداختنی', 'Receivable, stock, cash, payable days', 'تعداد روز پوشش هر جزء: مطالبات به فروش، موجودی و نقد و پرداختنی به بهای تمام‌شده نسبت داده می‌شوند.', 'Days of cover of each component, related to sales or cost.', { unit: 'روز' }),
      T('هزینه نقدی سالانه', 'Annual cash cost', 'هزینه‌های بهره‌برداری بدون استهلاک؛ مبنای محاسبه ظرفیت سربه‌سر و سرمایه در گردش.', 'Operating cost excluding depreciation.'),
      T('تعدیل دوره‌ای', 'Period adjustment', 'تغییر مقدار یا قیمت یک قلم در دوره‌های مشخص (مثلاً افزایش قیمت گاز از سال سوم).', 'Changing quantity or price of an item in selected periods.'),
    ],
  },
  {
    id: 'finance', number: 7, title: 'تأمین مالی و نرخ تنزیل', en: 'Financing and discount rate',
    summary: 'پول از کجا می‌آید (آورده سهامدار، وام) و هزینه آن چقدر است؛ همچنین نرخی که ارزش فعلی با آن حساب می‌شود.',
    summaryEn: 'Where the money comes from (equity, loans), what it costs, and the rate used for present values.',
    toComplete: ['درصد آورده + درصد وام = ۱۰۰', 'هزینه سهام و هزینه بدهی (در صورت وجود سهم)', 'نرخ مالیات بین ۰ تا ۱۰۰', 'سال‌های استهلاک', 'نرخ تنزیل فعال (دستی یا WACC)'],
    terms: [
      T('ساختار سرمایه', 'Capital structure', 'نسبت آورده سهامداران به وام در کل منابع؛ مثلاً ۳۰٪ سهام و ۷۰٪ وام.', 'Ratio of equity to debt in total funding.', { unit: 'درصد (جمع ۱۰۰)' }),
      T('حقوق صاحبان سهام (آورده)', 'Equity', 'پول شخصی/شرکتی سرمایه‌گذاران که بازپرداخت قطعی ندارد و از سود بازده می‌گیرد.', 'Owners’ money without fixed repayment, earning from profit.'),
      T('وام بلندمدت', 'Long-term loan', 'تسهیلات بانکی با بازپرداخت چندساله؛ به ارز محلی یا خارجی، با نرخ بهره، تنفس و برنامه بازپرداخت.', 'Multi-year bank facility with rate, grace and repayment schedule.'),
      T('وام کوتاه‌مدت', 'Short-term loan', 'تسهیلات سرمایه در گردش؛ در COMFAR معمولاً خودکار برای پوشش کسری نقدینگی ایجاد می‌شود.', 'Working-capital facility, often created automatically to cover cash shortfalls.'),
      T('هزینه حقوق صاحبان سهام (Ke)', 'Cost of equity', 'بازده‌ای که سهامدار به‌خاطر ریسک پروژه انتظار دارد؛ معمولاً از هزینهٔ بدهی بیشتر است.', 'Return shareholders require for the project’s risk; usually above cost of debt.', { unit: 'درصد در سال' }),
      T('هزینه بدهی (Kd)', 'Cost of debt', 'نرخ بهرهٔ مؤثر وام پیش از تعدیل مالیاتی.', 'Effective interest rate on debt before tax shield.', { unit: 'درصد در سال', source: 'قرارداد تسهیلات بانکی' }),
      T('WACC', 'Weighted average cost of capital', 'میانگین موزون هزینه سرمایه: سهم سهام × Ke + سهم وام × Kd × (۱ − نرخ مالیات). نرخ تنزیل پروژه و حداقل بازده قابل قبول است.', 'Weighted cost of capital: E% × Ke + D% × Kd × (1 − tax); the project discount rate.', { unit: 'درصد در سال' }),
      T('نرخ تنزیل دستی و نرخ فعال', 'Manual and active rate', 'می‌توانید خودتان نرخ را بدهید (مثلاً ۲۵٪ مطابق دستورالعمل) یا WACC محاسبه‌شده را بپذیرید؛ «نرخ فعال» همانی است که در NPV استفاده می‌شود.', 'You may fix the rate or accept the calculated WACC; the active rate is the one used for NPV.', { caution: 'برای تطبیق با گزارش کامفار همان نرخ گزارش را دستی وارد کنید.' }),
      T('مانده افتتاحیه وام', 'Opening balance', 'بدهی موجود در ابتدای پروژه (در طرح توسعه با وام قبلی).', 'Debt outstanding at project start (for expansions with existing loans).'),
      T('نرخ بهره وام', 'Loan interest rate', 'نرخ سالانهٔ بهره؛ ثابت یا شناور، با مبنای محاسبهٔ روز (۳۶۰/۳۶۵/واقعی).', 'Annual interest rate, fixed or floating, on a chosen day-count.', { unit: 'درصد در سال' }),
      T('تنفس (دورهٔ مهلت)', 'Grace period', 'تعداد دوره‌هایی که فقط بهره پرداخت می‌شود و اصل بازپرداخت نمی‌شود؛ معمولاً هم‌اندازهٔ دوره ساخت.', 'Periods in which only interest is paid.', { unit: 'تعداد دوره' }),
      T('نوع بازپرداخت', 'Repayment type', 'اقساط مساوی (annuity): قسط ثابت؛ اصل مساوی: اصل ثابت و بهره نزولی؛ پروفایل: برنامه دستی هر دوره.', 'Annuity (equal instalments), constant principal, or manual profile.'),
      T('فاصله بازپرداخت و تعداد اقساط', 'Repayment interval and number', 'هر چند وقت یک قسط (ماهانه تا سالانه) و تعداد کل اقساط؛ از اولین تاریخ بازپرداخت شروع می‌شود.', 'How often and how many instalments, starting from the first repayment date.'),
      T('برداشت‌ها (پرداخت وام)', 'Disbursements', 'تاریخ و مبلغ دریافت هر نوبت وام؛ معمولاً همزمان با خرید دارایی‌ها. بهره از روز برداشت محاسبه می‌شود.', 'Dates and amounts of loan drawdowns, usually aligned with asset purchases.'),
      T('کارمزد تعهد', 'Commitment fee', 'کارمزد روی بخش برداشت‌نشدهٔ وام؛ هزینهٔ مالی است و در دوران ساخت سرمایه‌ای می‌شود.', 'Fee on the undrawn part of a loan.', { unit: 'درصد در سال' }),
      T('مالیات بر درآمد شرکت', 'Corporate income tax', 'درصدی از سود مشمول مالیات؛ نرخ می‌تواند در هر دوره فرق کند.', 'Percentage of taxable profit, may vary per period.', { unit: 'درصد' }),
      T('سال‌های استهلاک', 'Depreciation years', 'عمر مفید میانگین برای محاسبه سریع استهلاک وقتی دفتر دارایی تفصیلی تکمیل نشده.', 'Average useful life used for quick depreciation when the detailed asset ledger is missing.', { unit: 'سال' }),
    ],
  },
  {
    id: 'cashflow', number: 8, title: 'جریان نقدی و شاخص‌های مالی', en: 'Cash flow and financial indicators',
    summary: 'نتیجهٔ محاسبه: جریان نقدی هر دوره و شاخص‌هایی که برای تصمیم‌گیری به کار می‌روند. در این گام ورودی تازه نمی‌دهید؛ فقط چک‌لیست تکمیل را می‌بینید.',
    summaryEn: 'The calculated cash flow per period and the decision indicators. No new inputs; review the completion checklist.',
    toComplete: ['محاسبه دوره‌ای معتبر (دوره‌ها، نرخ تنزیل، مالیات)', 'بدون خطای ورودی مالی', 'در پروژه مشارکتی: محاسبه شرکا معتبر'],
    terms: [
      T('جریان نقدی آزاد کل سرمایه (FCFF)', 'Project free cash flow', 'درآمد − هزینه نقدی − مالیات − سرمایه‌گذاری − افزایش سرمایه در گردش، بدون هیچ معامله تأمین مالی. بازده خودِ پروژه را می‌سنجد.', 'Revenue − cash cost − tax − investment − working-capital increase, excluding financing.'),
      T('جریان نقدی حقوق صاحبان سهام (FCFE)', 'Equity cash flow', 'جریان پروژه پس از تأمین مالی: وام دریافتی، بازپرداخت اصل و بهره و آورده سهامدار لحاظ شده است. بازده سرمایه‌گذار را می‌سنجد.', 'Cash flow after financing: loans, repayments, interest and equity contributions.'),
      T('NPV (خالص ارزش فعلی)', 'Net present value', 'مجموع جریان‌های نقدی تنزیل‌شده. مثبت یعنی پروژه بیش از حداقل بازده مورد انتظار ارزش می‌سازد.', 'Sum of discounted cash flows; positive means the project exceeds the required return.', { unit: 'واحد پول گزارش' }),
      T('IRR (نرخ بازده داخلی)', 'Internal rate of return', 'نرخی که NPV را صفر می‌کند. اگر از نرخ تنزیل بیشتر باشد پروژه جذاب است.', 'The rate that makes NPV zero; attractive if above the discount rate.', { unit: 'درصد در سال' }),
      T('MIRR', 'Modified IRR', 'IRR اصلاح‌شده با فرض سرمایه‌گذاری مجدد جریان‌ها به نرخ مشخص؛ از IRR واقع‌بینانه‌تر است.', 'IRR assuming reinvestment of flows at a stated rate.'),
      T('PI / NPVR', 'Profitability index', 'NPV تقسیم بر ارزش فعلی سرمایه‌گذاری؛ ارزش‌آفرینی به ازای هر واحد سرمایه.', 'NPV divided by present value of investment.'),
      T('دوره بازگشت ساده و تنزیل‌شده', 'Payback period', 'زمانی که جمع جریان‌های (ساده یا تنزیل‌شده) برای اولین بار مثبت می‌شود.', 'Time until the cumulative (simple or discounted) flow turns positive.', { unit: 'سال' }),
      T('ستون بازیافت', 'Recovery column', 'ارزش اسقاط دارایی‌ها و آزادسازی سرمایه در گردش در انتهای افق؛ به جریان آخر اضافه می‌شود.', 'Residual value and working-capital release at the end of the horizon.'),
      T('CFADS و DSCR', 'CFADS and DSCR', 'CFADS جریان در دسترس برای خدمت بدهی است؛ DSCR = CFADS ÷ (اصل + بهره). بانک‌ها معمولاً DSCR بالاتر از ۱٫۲ تا ۱٫۳ می‌خواهند.', 'Cash available for debt service; DSCR = CFADS ÷ (principal + interest); lenders look for 1.2–1.3+.', { unit: 'نسبت' }),
      T('برنامه سالانه بدهی', 'Annual debt schedule', 'مانده اول دوره، برداشت، بهره، اصل و مانده پایان دوره برای هر وام و مجموع آن‌ها.', 'Opening balance, drawdown, interest, principal and closing balance per loan.'),
      T('ظرفیت سربه‌سر', 'Break-even capacity', 'حداقل تولیدی که درآمد آن هزینه ثابت و متغیر را می‌پوشاند: هزینه ثابت ÷ (قیمت − هزینه متغیر واحد).', 'Minimum output that covers fixed and variable cost.', { unit: 'تن در سال' }),
      T('چک‌لیست کنترل تکمیل', 'Completion checklist', 'وضعیت «تکمیل اولیه» یا «نیازمند تکمیل» برای هر گام؛ با تکمیل همهٔ آن‌ها گزارش مالی فعال می‌شود.', 'Per-step status of initial completion; the financial report becomes active when all are done.'),
      T('تکمیل اطلاعات و آمادگی محاسبات', 'Information completion and calculation readiness', 'تکمیل اطلاعات: درصد فیلدهای پر و معتبر. آمادگی محاسبات: درصد شرایط فنی لازم برای اجرای مدل دوره‌ای (تقویم، نرخ، مالیات، زمان‌بندی دارایی‌ها). درصد پیشرفت روی کارت پروژه همان تکمیل اطلاعات است.', 'Information completion = valid filled fields; calculation readiness = technical conditions to run the periodic model. The card’s progress bar shows information completion.'),
    ],
  },
  {
    id: 'results', number: 9, title: 'جمع‌بندی و ارزیابی نهایی', en: 'Summary and final evaluation',
    summary: 'مقایسه سناریوها، آزمون حساسیت و تحلیل‌های تکمیلی (اقتصادی، ارزش افزوده، شرکا) برای تصمیم نهایی.',
    summaryEn: 'Scenario comparison, sensitivity and supplementary analyses for the final decision.',
    toComplete: ['محاسبه دوره‌ای معتبر', 'جریان نقدی ارزیابی بدون مقدار نامعتبر', 'در پروژه مشارکتی: بازده شرکا معتبر'],
    terms: [
      T('سناریو', 'Scenario', 'مجموعه‌ای از فرض‌ها (پایه، خوش‌بینانه، بدبینانه) که با هم تغییر می‌کنند تا دامنه نتایج دیده شود.', 'A coherent set of assumptions (base, optimistic, pessimistic).'),
      T('سناریوی پایه', 'Base case', 'فرض‌های فعلی و محتمل‌ترین حالت؛ مبنای مقایسهٔ سایر سناریوهاست.', 'Current, most-likely assumptions; the comparison base.'),
      T('تحلیل حساسیت', 'Sensitivity analysis', 'تغییر یک متغیر در هر بار (قیمت، ظرفیت، هزینه، سرمایه‌گذاری) و مشاهده اثر آن بر NPV و IRR. متغیرهایی که اثر بیشتری دارند «محرک‌های ارزش»اند.', 'Varying one input at a time to see its effect on NPV and IRR.'),
      T('نقطه شکست اقتصادی', 'Economic break-point', 'مقدار متغیر که در آن NPV صفر می‌شود (مثلاً حداقل قیمتی که پروژه هنوز توجیه‌پذیر است).', 'Input value at which NPV becomes zero.'),
      T('ارزش افزوده ناخالص داخلی', 'Gross domestic value added', 'ارزش فروش منهای نهاده‌های واسطه‌ای؛ سهم کل پروژه در تولید داخلی.', 'Sales less intermediate inputs.'),
      T('ارزش افزوده خالص ملی', 'Net national value added', 'ارزش افزوده پس از کسر استهلاک و پرداخت‌های خارجی (بهره و سود خارجی)؛ سهم واقعی ملی.', 'Value added after depreciation and payments abroad.'),
      T('نسبت کارایی مطلق', 'Absolute efficiency ratio', 'ارزش افزوده تولیدشده به ازای هر واحد سرمایه‌گذاری؛ برای مقایسه پروژه‌ها از دید ملی.', 'Value added per unit of investment.'),
      T('تحلیل افزایشی', 'Incremental analysis', 'در طرح‌های توسعه: جریان «با پروژه» منهای «بدون پروژه» تا فقط ارزش اضافه‌شدهٔ توسعه سنجیده شود.', 'For expansions: with-project minus without-project cash flow.'),
      T('بازده شرکا', 'Partner returns', 'NPV و IRR هر شریک بر اساس سهم سرمایه و سهم سود؛ می‌تواند از بازده کل پروژه فرق داشته باشد.', 'NPV and IRR per partner from capital and profit shares.'),
      T('آثار اشتغال و غیرمستقیم', 'Employment and indirect effects', 'اشتغال مستقیم و غیرمستقیم و آثار جانبی که در تحلیل اقتصادی لحاظ می‌شوند.', 'Direct and indirect employment and spill-over effects.'),
    ],
  },
  {
    id: 'reports', number: 10, title: 'گزارش و خروجی‌ها', en: 'Reports and outputs',
    summary: 'گزارش نهایی به ترتیب خروجی COMFAR و سه نوع گزارش دیگر. می‌توانید کل گزارش را به PDF، Word یا Excel بگیرید.',
    summaryEn: 'The final report in COMFAR order and other report types; export the whole report as PDF, Word or Excel.',
    toComplete: ['محاسبه دوره‌ای معتبر', 'نام پروژه ثبت‌شده', 'بدون خطای ورودی مالی'],
    terms: [
      T('گزارش خروجی (ترتیب کامفار)', 'Output report (COMFAR order)', 'گزارش ۱۶ بخشی که به همان ترتیب صفحات COMFAR III Expert چیده شده و ارقامش با موتور محاسبه یکی است؛ پیش‌فرض گام دهم.', 'The 16-section report arranged like the COMFAR III Expert printout; default for step 10.'),
      T('گزارش ورودی‌ها (۱۰ گام)', 'Input record (10 steps)', 'مستند همهٔ اطلاعاتی که در ده گام وارد شده، به‌علاوه نتایج دوره‌ای؛ برای ممیزی و بازبینی ورودی‌ها.', 'A record of everything entered in the ten steps, plus periodic results.'),
      T('گزارش خلاصه', 'Summary report', 'نمای فشردهٔ شاخص‌ها و جدول‌های اصلی برای ارائه سریع.', 'A compact view of indicators and key tables.'),
      T('جدول خلاصه عملکرد پروژه', 'Project performance summary', 'صفحهٔ اول کامفار: مشخصات پروژه، هزینه‌های سرمایه‌گذاری، منابع مالی، درآمد و هزینه سال اول/مرجع/آخر و شاخص‌های NPV و IRR.', 'First COMFAR sheet: identity, investment, funding, income/cost for first/reference/last year and key ratios.'),
      T('هزینه‌های ثابت سرمایه‌گذاری', 'Fixed investment costs', 'جدول CAPEX به تفکیک طبقه دارایی و دوره، با سهم خارجی و نمودار خارجی/داخلی.', 'CAPEX by asset class and period with foreign share.'),
      T('مخارج پیش از تولید', 'Pre-production expenditure', 'جدول هزینه‌های قبل از بهره‌برداری و بهره سرمایه‌ای‌شده.', 'Pre-operating cost and capitalised interest table.'),
      T('سرمایه در گردش خالص', 'Net working capital', 'موجودی‌ها، نقد و سپرده‌ها و افزایش سرمایه در گردش در هر دوره.', 'Stocks, cash, deposits and the working-capital increase per period.'),
      T('بهای تمام‌شده سالانه محصولات', 'Annual product cost', 'هزینه متغیر، ثابت، استهلاک و هزینه مالی هر دوره و جمع بهای تمام‌شده.', 'Variable, fixed, depreciation and financing cost per period.'),
      T('جریانات نقدی مالی', 'Financial cash flow', 'ورودی‌ها (آورده، وام، فروش) و خروجی‌ها (سرمایه‌گذاری، هزینه، خدمت بدهی، مالیات) و وجه نقد پایان دوره.', 'Inflows and outflows with closing cash.'),
      T('وجوه نقد تنزیل‌شده', 'Discounted cash flows', 'خالص گردش وجوه × ضریب تنزیل؛ جمع آن + ستون بازیافت تنزیل‌شده برابر NPV است.', 'Net cash flow × discount factor; plus the discounted recovery column equals NPV.'),
      T('صورتحساب سود و زیان', 'Income statement', 'درآمد − هزینه‌ها − استهلاک − هزینه مالی − مالیات = سود خالص هر دوره.', 'Revenue − costs − depreciation − financing − tax = net profit per period.'),
      T('ترازنامه پیش‌بینی‌شده', 'Projected balance sheet', 'دارایی‌ها در برابر بدهی‌ها و حقوق صاحبان سهام؛ فقط وقتی ساخته می‌شود که مانده‌های افتتاحیه و تطبیق دوره‌ای برقرار باشد.', 'Assets versus liabilities and equity; only built when opening balances and reconciliation hold.'),
      T('نسبت‌های مالی', 'Financial ratios', 'سود خالص به فروش و به حقوق صاحبان، نسبت بدهی به ثروت خالص، DSCR و نسبت فروش به سرمایه‌گذاری.', 'Net margin, return on equity, leverage, DSCR and sales/investment.'),
      T('خروجی PDF، Word و Excel', 'PDF / Word / Excel export', 'PDF همان چاپ مرورگر است؛ Word فایل .doc راست‌چین است؛ Excel هر بخش گزارش را در یک برگه و اعداد را عددی ذخیره می‌کند. از کارت پروژه هم می‌توان مستقیم گرفت.', 'PDF via browser print; Word as .doc; Excel with one sheet per section and numeric cells; also available from the project card.'),
    ],
  },
]

export const GLOSSARY_BY_ID: Record<GlossaryStepId, GlossaryStep> = Object.fromEntries(GLOSSARY.map(step => [step.id, step])) as Record<GlossaryStepId, GlossaryStep>
export const GLOSSARY_TERM_COUNT = GLOSSARY.reduce((sum, step) => sum + step.terms.length, 0)
