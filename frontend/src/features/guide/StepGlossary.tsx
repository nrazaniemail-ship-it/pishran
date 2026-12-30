import { useEffect, useMemo, useState } from 'react'
import { Search, BookText, Ruler, FileSearch, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { GLOSSARY, GLOSSARY_TERM_COUNT, type GlossaryStepId } from './glossaryData'

/** Reads `?step=<id>` from the hash route so the wizard can open the glossary on the matching step. */
const stepFromHash = (): GlossaryStepId | null => {
  if (typeof window === 'undefined') return null
  const match = /[?&]step=([a-z]+)/.exec(window.location.hash)
  return match && GLOSSARY.some(step => step.id === match[1]) ? (match[1] as GlossaryStepId) : null
}

export default function StepGlossary({ language = 'fa' }: { language?: 'fa' | 'en' }) {
  const en = language === 'en'
  const [active, setActive] = useState<GlossaryStepId>(() => stepFromHash() ?? 'profile')
  const [query, setQuery] = useState('')
  const num = (value: number) => value.toLocaleString(en ? 'en-US' : 'fa-IR')

  useEffect(() => {
    const onHash = () => { const next = stepFromHash(); if (next) { setActive(next); setQuery('') } }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!stepFromHash()) return
    const id = window.setTimeout(() => document.getElementById('guide-glossary')?.scrollIntoView({ block: 'start' }), 150)
    return () => window.clearTimeout(id)
  }, [])

  const normalized = query.trim().toLocaleLowerCase(en ? 'en' : 'fa')
  const step = GLOSSARY.find(item => item.id === active) ?? GLOSSARY[0]
  const matches = useMemo(() => normalized
    ? GLOSSARY.flatMap(item => item.terms.filter(term => [term.term, term.en, term.meaning, term.meaningEn, term.unit ?? '', term.source ?? '', term.caution ?? '', term.keywords ?? ''].join(' ').toLocaleLowerCase(en ? 'en' : 'fa').includes(normalized)).map(term => ({ step: item, term })))
    : [], [normalized, en])

  const card = (term: (typeof GLOSSARY)[number]['terms'][number], key: string, stepLabel?: string) => <article className="sg-term" key={key}>
    <header><h4>{en ? term.en : term.term}</h4><small>{en ? term.term : term.en}</small>{stepLabel && <span className="sg-step-chip">{stepLabel}</span>}</header>
    <p>{en ? term.meaningEn : term.meaning}</p>
    <dl>
      {term.unit && <div><dt><Ruler size={14}/> {en ? 'Unit / format' : 'واحد / قالب ورود'}</dt><dd>{term.unit}</dd></div>}
      {term.source && <div><dt><FileSearch size={14}/> {en ? 'Where it comes from' : 'مأخذ داده'}</dt><dd>{term.source}</dd></div>}
      {term.caution && !en && <div className="sg-caution"><dt><AlertTriangle size={14}/> {'نکته و خطای رایج'}</dt><dd>{term.caution}</dd></div>}
    </dl>
  </article>

  return <section className="sg-root" id="guide-glossary" aria-labelledby="sg-title">
    <header className="sg-head">
      <div className="guide-icon"><BookText size={26}/></div>
      <div>
        <h2 id="sg-title">{en ? 'Form Terms Glossary — step by step' : 'واژه‌نامه اصطلاحات فرم‌ها — گام به گام'}</h2>
        <p>{en ? `${num(GLOSSARY_TERM_COUNT)} terms in ten steps. Choose the step you are filling in, or search for a word you met in a form.` : `${num(GLOSSARY_TERM_COUNT)} اصطلاح در ده گام. گامی که در حال تکمیل آن هستید را انتخاب کنید یا واژه‌ای که در فرم دیدید را جست‌وجو کنید.`}</p>
      </div>
    </header>
    <div className="sg-search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} aria-label={en ? 'Search form terms' : 'جست‌وجوی اصطلاحات فرم‌ها'} placeholder={en ? 'Search a term: WACC, depreciation, nameplate…' : 'جست‌وجوی اصطلاح؛ مثال: WACC، استهلاک، ظرفیت اسمی، ارزش بازیافتی…'}/></div>
    {normalized ? <div className="sg-results" aria-live="polite">
      <p className="sg-count">{en ? `${num(matches.length)} matching terms` : `${num(matches.length)} اصطلاح یافت شد`}</p>
      {matches.map(({ step: item, term }) => card(term, item.id + term.term, `${num(item.number)}. ${en ? item.en : item.title}`))}
      {!matches.length && <div className="guide-empty"><Search size={26}/><p>{en ? 'No matching term. Try another word.' : 'اصطلاحی پیدا نشد؛ واژهٔ دیگری را امتحان کنید.'}</p></div>}
    </div> : <>
      <div className="sg-tabs" role="tablist" aria-label={en ? 'Wizard steps' : 'گام‌های تشکیل پروژه'}>
        {GLOSSARY.map(item => <button key={item.id} type="button" role="tab" id={'sg-tab-' + item.id} aria-selected={item.id === active} aria-controls="sg-panel" className={item.id === active ? 'active' : undefined} onClick={() => setActive(item.id)}>
          <b>{num(item.number)}</b><span>{en ? item.en : item.title}</span>
        </button>)}
      </div>
      <div className="sg-panel" id="sg-panel" role="tabpanel" aria-labelledby={'sg-tab-' + step.id}>
        <div className="sg-intro">
          <h3>{num(step.number)}. {en ? step.en : step.title}</h3>
          <p>{en ? step.summaryEn : step.summary}</p>
          {!en && <div className="sg-complete"><h5><CheckCircle2 size={15}/> برای تکمیل این گام باید پر شود</h5><ul>{step.toComplete.map(item => <li key={item}>{item}</li>)}</ul></div>}
        </div>
        <div className="sg-terms">{step.terms.map(term => card(term, step.id + term.term))}</div>
      </div>
    </>}
  </section>
}
