import { useEffect, useState } from 'react'
import { Factory, Plus, Trash2, FolderOpen, Pencil, Check, X, LogIn, Copy, Upload, Download } from 'lucide-react'
import { localStore } from '../../core/storage/localStore'
import { FormatIcon, FORMAT_LABELS } from '../../core/export/ExportIcons'
import { requestReportExport, type ReportFormat } from '../../core/export/reportExport'
import { exportProjectFile, type FeasibilityProject } from '../../core/projects/projectRepository'

interface Props {
  projects: FeasibilityProject[]
  storageInfo: { backend: string }
  onCreate: (input: Pick<FeasibilityProject, 'name' | 'industry' | 'projectType' | 'capacity' | 'location' | 'steelStage' | 'templateId'>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onDuplicate?: (id: string) => Promise<void>
  onImport?: (text: string) => Promise<void>
  onUpdate?: (id: string, patch: Partial<Pick<FeasibilityProject, 'name' | 'location' | 'capacity'>>) => Promise<void>
  confirmBeforeDelete: boolean
  onOpenProject: (project: FeasibilityProject) => void
  language?: 'fa' | 'en'
}

const STEEL_INDUSTRY = 'فولاد و صنایع معدنی'
const STEEL_PROJECT_OPTIONS = [
  { name: 'معدن سنگ آهن', stage: 'استخراج سنگ‌آهن' },
  { name: 'کنستانتره', stage: 'فرآوری و کنسانتره' },
  { name: 'گندله سازی', stage: 'گندله‌سازی' },
  { name: 'احیاء', stage: 'احیای مستقیم' },
  { name: 'ذوب و ریخته گری', stage: 'فولادسازی و ریخته‌گری' },
  { name: 'نورد ورق گرم- تولید پلیت', stage: 'نورد گرم ورق - تولید پلیت' },
  { name: 'نورد ورق گرم- تولید کلاف', stage: 'نورد گرم ورق - تولید کلاف' },
  { name: 'نورد سرد ورق', stage: 'نورد سرد و پوشش‌دهی' },
  { name: 'نورد میلگرد', stage: 'نورد میلگرد' },
  { name: 'نورد نبشی', stage: 'نورد نبشی' },
  { name: 'نورد تیرآهن', stage: 'نورد تیرآهن' },
  { name: 'سایر', stage: 'سایر' },
]

export default function ProjectsView({ projects, storageInfo, onCreate, onDelete, onUpdate, onDuplicate, onImport, confirmBeforeDelete, onOpenProject, language = 'fa' }: Props) {
  const en = language === 'en'
  const t = (fa: string, english: string) => en ? english : fa
  const projectNames: Record<string, string> = { 'معدن سنگ آهن':'Iron Ore Mining', 'کنستانتره':'Iron Ore Concentration', 'گندله سازی':'Pelletizing', 'احیاء':'Direct Reduction', 'ذوب و ریخته گری':'Steelmaking & Casting', 'نورد ورق گرم- تولید پلیت':'Hot-Rolled Plate', 'نورد ورق گرم- تولید کلاف':'Hot-Rolled Coil', 'نورد سرد ورق':'Cold Rolling', 'نورد میلگرد':'Rebar Rolling', 'نورد نبشی':'Angle Rolling', 'نورد تیرآهن':'Beam Rolling', 'سایر':'Other' }
  const industryNames: Record<string,string> = { [STEEL_INDUSTRY]:'Steel & Mining', 'انرژی و نیروگاه':'Energy & Power', 'نفت، گاز و پتروشیمی':'Oil, Gas & Petrochemicals', 'ساختمان و زیرساخت':'Construction & Infrastructure', 'سایر صنایع':'Other Industries' }
  const stageNames: Record<string,string> = { 'استخراج سنگ‌آهن':'Iron Ore Mining', 'فرآوری و کنسانتره':'Processing & Concentration', 'گندله‌سازی':'Pelletizing', 'احیای مستقیم':'Direct Reduction', 'فولادسازی و ریخته‌گری':'Steelmaking & Casting', 'نورد گرم ورق - تولید پلیت':'Hot-Rolled Plate', 'نورد گرم ورق - تولید کلاف':'Hot-Rolled Coil', 'نورد سرد و پوشش‌دهی':'Cold Rolling & Coating', 'نورد میلگرد':'Rebar Rolling', 'نورد نبشی':'Angle Rolling', 'نورد تیرآهن':'Beam Rolling', 'سایر':'Other' }
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [projectType, setProjectType] = useState('')
  const [steelStage, setSteelStage] = useState('')
  const [industry, setIndustry] = useState(STEEL_INDUSTRY)
  const [capacity, setCapacity] = useState('')
  const [location, setLocation] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editCapacity, setEditCapacity] = useState('')
  const [progress, setProgress] = useState<Record<string, { percent: number; readiness: number; started: boolean }>>({})
  useEffect(() => {
    let cancelled = false
    void Promise.all(projects.map(async project => {
      const record = await localStore.get<{ information?: number; readiness?: number }>('feasibility:progress:' + project.id).catch(() => null)
      return [project.id, record && Number.isFinite(record.information) ? { percent: record.information as number, readiness: Number.isFinite(record.readiness) ? record.readiness as number : 0, started: true } : { percent: 0, readiness: 0, started: false }] as const
    })).then(entries => { if (!cancelled) setProgress(Object.fromEntries(entries)) })
    return () => { cancelled = true }
  }, [projects])
  const startEdit = (project: FeasibilityProject) => { setEditingId(project.id); setEditName(project.name); setEditLocation(project.location ?? ''); setEditCapacity(project.capacity ?? '') }
  async function saveEdit(project: FeasibilityProject) {
    const nextName = editName.trim()
    if (!nextName || !onUpdate) { setEditingId(null); return }
    await onUpdate(project.id, { name: nextName, location: editLocation.trim(), capacity: editCapacity.trim() })
    setEditingId(null)
  }
  const exportFromCard = (project: FeasibilityProject, format: ReportFormat) => { requestReportExport(project.id, format); onOpenProject(project) }
  const digits = (value: number) => value.toLocaleString(en ? 'en-US' : 'fa-IR')
  const isSteel = industry === STEEL_INDUSTRY
  const isEnergy = industry === 'انرژی و نیروگاه'


  function changeIndustry(value: string) {
    setIndustry(value)
    setName('')
    setProjectType('')
    setSteelStage('')
  }

  function changeSteelProject(value: string) {
    setProjectType(value)
    setName('')
    const option = STEEL_PROJECT_OPTIONS.find(item => item.name === value)
    setSteelStage(option?.stage ?? '')
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const projectName = name.trim()
    if (!projectName) return
    await onCreate({
      name: projectName,
      industry,
      ...(projectType.trim() ? { projectType: projectType.trim() } : {}),
      ...(isSteel && steelStage ? { steelStage } : {}),
      capacity: capacity.trim(),
      location: location.trim(),
      templateId: 'raw'
    })
    setName(''); setProjectType(''); setSteelStage(''); setCapacity(''); setLocation(''); setShowForm(false)
  }

  const [notice, setNotice] = useState('')
  async function downloadProjectFile(project: FeasibilityProject) {
    try {
      const file = await exportProjectFile(project.id)
      const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = project.name.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80) + '.pishran.json'
      document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { setNotice(t('خروجی فایل پروژه ممکن نشد.', 'Could not export the project file.')) }
  }
  async function importFile(file: File | undefined) {
    if (!file || !onImport) return
    try { await onImport(await file.text()); setNotice(t('پروژه وارد شد (با شناسه جدید؛ پروژه‌های موجود تغییری نکردند).', 'Project imported as a new project; existing projects were not changed.')) }
    catch { setNotice(t('فایل پروژه معتبر نیست.', 'The file is not a valid Pishran project file.')) }
  }

  return <section className="projects-page">
    <div className="page-heading"><div><h1>{t('پروژه‌های امکان‌سنجی','Feasibility Projects')}</h1><p>{t('پروژه‌ها و مطالعات سرمایه‌گذاری خود را روی همین دستگاه مدیریت کنید.','Manage your projects and investment studies on this device.')}</p></div><div className="projects-head-actions">{onImport && <label className="secondary-button projects-head-import" title={t('ورود پروژه از فایل', 'Import project file')}><Upload size={16}/> {t('ورود از فایل', 'Import file')}<input type="file" accept=".json,application/json" hidden data-testid="import-project-file" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = '' }}/></label>} <button className="primary projects-head-create" onClick={() => setShowForm(v => !v)}><Plus size={17}/> {t('پروژه جدید','New Project')}</button></div></div>
    {notice && <p className="fw-hint" role="status">{notice}</p>}
    {showForm && <form className="project-form" onSubmit={submit}>
      <h3>{t('تعریف پروژه جدید','Create New Project')}</h3>
      <div className="form-grid">
        <label>{t('صنعت','Industry')}
          <select value={industry} onChange={e => changeIndustry(e.target.value)}>
            {Object.entries(industryNames).map(([value,label]) => <option key={value} value={value}>{en ? label : value}</option>)}
          </select>
        </label>
        {isSteel ? <>
          <label>{t('نوع پروژه','Project Type')}
            <select required value={projectType}  onChange={e => changeSteelProject(e.target.value)}>
              <option value="" disabled>{t('ابتدا نوع پروژه را انتخاب کنید','Select a project type first')}</option>
              {STEEL_PROJECT_OPTIONS.map(option => <option key={option.name} value={option.name}>{en ? (projectNames[option.name] ?? option.name) : option.name}</option>)}
            </select>
          </label>
          
          {<label>{t('نام پروژه','Project Name')}<input required value={name} onChange={e => setName(e.target.value)} placeholder={t('نام دلخواه پروژه را وارد کنید','Enter a project name')}/></label>}
        </> : <>
          <label>{t('نوع پروژه','Project Type')}<input required value={projectType} onChange={e => setProjectType(e.target.value)} placeholder={t('نوع فعالیت یا پروژه را وارد کنید','Enter the project or activity type')}/></label>
          <label>{t('نام پروژه','Project Name')}<input required value={name} onChange={e => setName(e.target.value)} placeholder={t('نام دلخواه پروژه را وارد کنید','Enter a project name')}/></label>
        </>}
        {isSteel ? <label>{t('ظرفیت اسمی (تن در سال)','Nameplate Capacity (tonnes/year)')}<input type="text" inputMode="numeric" pattern="[0-9]*" value={capacity} onChange={e => setCapacity(e.target.value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[^0-9]/g, ''))} placeholder={t('مثلاً ۵۰۰۰۰۰','e.g. 500000')}/></label> : isEnergy ? <label>{t('ظرفیت اسمی (مگاوات)','Nameplate Capacity (MW)')}<input type="text" inputMode="numeric" pattern="[0-9]*" value={capacity} onChange={e => setCapacity(e.target.value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[^0-9]/g, ''))} placeholder={t('مثلاً ۵۰۰','e.g. 500')}/></label> : <label>{t('ظرفیت اسمی','Nameplate Capacity')}<input value={capacity} onChange={e => setCapacity(e.target.value)} placeholder={t('ظرفیت پروژه را وارد کنید','Enter project capacity')}/></label>}
        <label>{t('موقعیت پروژه','Project Location')}<input value={location} onChange={e => setLocation(e.target.value)} placeholder={t('شهر، استان، کشور','City, region, country')}/></label>
      </div>
      <div className="form-actions"><button type="submit" className="primary">{t('ذخیره پروژه','Save Project')}</button><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>{t('انصراف','Cancel')}</button></div>
    </form>}
    {projects.length === 0 ? <div className="empty-state"><div className="empty-icon"><FolderOpen size={30}/></div><h3>{t('هنوز پروژه‌ای ثبت نشده است','No projects yet')}</h3><p>{t('اولین پروژه امکان‌سنجی خود را ایجاد کنید. اطلاعات فقط روی همین دستگاه ذخیره می‌شود.','Create your first feasibility project. Data is stored on this device only.')}</p><button className="primary" onClick={() => setShowForm(true)}><Plus size={17}/> {t('ایجاد اولین پروژه','Create First Project')}</button></div> :
      <div className="project-grid">{projects.map(project => {
        const editing = editingId === project.id
        const info = progress[project.id] ?? { percent: 0, readiness: 0, started: false }
        const percent = Math.max(0, Math.min(100, Math.round(info.percent)))
        const subtitle = project.steelStage ? `${en ? (industryNames[project.industry] ?? project.industry) : project.industry} · ${en ? (stageNames[project.steelStage] ?? project.steelStage) : project.steelStage}` : project.projectType ? `${en ? (industryNames[project.industry] ?? project.industry) : project.industry} · ${project.projectType}` : (en ? (industryNames[project.industry] ?? project.industry) : project.industry)
        return <article className="project-card" key={project.id} onClick={() => { if (!editing) onOpenProject(project) }} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget && !editing) onOpenProject(project) }}>
          <div className="project-card-actions" onClick={event => event.stopPropagation()}>
            {editing ? <>
              <button type="button" className="icon-button" title={t('ذخیره تغییرات','Save changes')} aria-label={t('ذخیره تغییرات','Save changes')} onClick={() => void saveEdit(project)}><Check size={17}/></button>
              <button type="button" className="icon-button" title={t('انصراف','Cancel')} aria-label={t('انصراف','Cancel')} onClick={() => setEditingId(null)}><X size={17}/></button>
            </> : <>
              <button type="button" className="icon-button" title={t('ویرایش پروژه','Edit project')} aria-label={t('ویرایش پروژه','Edit project')} onClick={() => startEdit(project)}><Pencil size={17}/></button>
              {onDuplicate && <button type="button" className="icon-button" title={t('کپی پروژه','Duplicate project')} aria-label={t('کپی پروژه','Duplicate project')} onClick={() => { void onDuplicate(project.id); setNotice(project.templateId === 'comfar-import' ? t('کپی ساخته شد. نمونه‌های مرجع کامفار قواعد ویژه‌ی وابسته به شناسه‌ی خود را دارند؛ نتایج کپی ممکن است اندکی با نمونه‌ی اصلی تفاوت داشته باشد.', 'Copy created. COMFAR reference samples use id-specific rules, so the copy may differ slightly from the original.') : '') }}><Copy size={17}/></button>}
              <button type="button" className="icon-button" title={t('ذخیره فایل پروژه','Save project file')} aria-label={t('ذخیره فایل پروژه','Save project file')} onClick={() => void downloadProjectFile(project)}><Download size={17}/></button>
              <button type="button" className="icon-button" title={t('حذف پروژه','Delete project')} aria-label={t('حذف پروژه','Delete project')} onClick={() => { if (!confirmBeforeDelete || window.confirm(t('این پروژه حذف شود؟','Delete this project?'))) void onDelete(project.id) }}><Trash2 size={17}/></button>
            </>}
          </div>
          <div className="project-card-top"><div className="module-icon"><Factory size={21}/></div></div>
          {editing ? <div className="project-edit-fields" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void saveEdit(project) } if (event.key === 'Escape') setEditingId(null) }}>
            <label>{t('نام پروژه','Project name')}<input value={editName} onChange={e => setEditName(e.target.value)} autoFocus/></label>
            <label>{t('ظرفیت','Capacity')}<input value={editCapacity} onChange={e => setEditCapacity(e.target.value)}/></label>
            <label>{t('موقعیت','Location')}<input value={editLocation} onChange={e => setEditLocation(e.target.value)}/></label>
          </div> : <>
            <h3>{project.name}</h3>
            <p>{subtitle}</p>
            <small className="draft-pill">{project.templateId === 'comfar-import' ? t('ورود از گزارش مرجع','Imported from reference report') : t('قالب خام','Blank Template')}</small>
            <div className="project-meta"><span>{project.capacity || t('ظرفیت ثبت نشده','Capacity not set')}</span><span>{project.location || t('موقعیت ثبت نشده','Location not set')}</span></div>
          </>}
          <div className="project-footer">
            <button type="button" className="primary project-enter project-card-open" onClick={event => { event.stopPropagation(); onOpenProject(project) }}><LogIn size={16}/> {t('ورود','Enter')}</button>
            <div className="project-exports" role="group" aria-label={t('خروجی کل گزارش نهایی','Full final report export')} onClick={event => event.stopPropagation()}>
              {(['pdf', 'word', 'excel'] as ReportFormat[]).map(format => <button key={format} type="button" className="project-export-button" title={FORMAT_LABELS[format][en ? 'en' : 'fa']} aria-label={FORMAT_LABELS[format][en ? 'en' : 'fa']} onClick={() => exportFromCard(project, format)}><FormatIcon format={format}/></button>)}
            </div>
          </div>
          <div className="project-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t('پیشرفت تکمیل اطلاعات پروژه','Project information completion')}>
            <div className="project-progress-label"><span>{t('پیشرفت تکمیل اطلاعات','Information completion')}</span><b dir={en ? 'ltr' : 'rtl'}>{digits(percent)}{en ? '%' : '٪'}</b><small>{info.started ? `${t('آمادگی محاسبات','Calculation readiness')} ${digits(Math.round(info.readiness))}${en ? '%' : '٪'}` : t('هنوز باز نشده','Not opened yet')}</small></div>
            <div className="project-progress-track"><span className={percent >= 100 ? 'complete' : undefined} style={{ width: percent + '%' }}/></div>
          </div>
        </article>
      })}</div>}
  </section>
}
