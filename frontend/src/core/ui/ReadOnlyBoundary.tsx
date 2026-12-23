import { useEffect, useRef, type ReactNode } from 'react'
import { Eye } from 'lucide-react'

/**
 * Read-only mode for the legacy data pages. Hard enforcement lives in the storage layer
 * (`setWriteGuard` rejects every write); this wrapper mirrors it in the UI so nothing looks editable:
 *  - every input, select and textarea is disabled,
 *  - buttons whose label says they change data are disabled,
 *  - navigation buttons (open a project, switch tab, back, export) keep working.
 * A MutationObserver keeps newly rendered controls in the same state.
 */

/** Labels that mean "this changes data". Matched against text, aria-label and title. */
export const MUTATING_LABEL = /(ایجاد|افزودن|اضافه|حذف|پاک|ذخیره(?!\s*PDF)|ثبت|جدید|اعمال|بازیابی|بازنشانی|ویرایش|تغییر|محاسبه|اجرا|درون‌ریزی|وارد کردن|تکرار|پر کردن|بارگذاری فایل|\b(create|add|new|delete|remove|save|apply|restore|reset|edit|rename|calculate|import|fill|upload|clear)\b)/i

/** Buttons that only navigate or read, even when their label contains a mutating word. */
export const NAVIGATION_SELECTOR = '.ranking-project-open, .module-export-actions button, [role="tab"], [aria-expanded], .ranking-category-tab, .project-card-open'

export function shouldDisableButton(label: string, isSubmit: boolean, isNavigation: boolean): boolean {
  if (isNavigation) return false
  return isSubmit || MUTATING_LABEL.test(label)
}

function lockControls(root: HTMLElement) {
  root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach(control => {
    if (control.dataset.readonlyOk === 'true') return
    if (!control.disabled) { control.disabled = true; control.dataset.lockedByReadonly = 'true' }
  })
  root.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
    if (button.disabled) return
    const label = `${button.textContent ?? ''} ${button.getAttribute('aria-label') ?? ''} ${button.title ?? ''}`
    if (shouldDisableButton(label, button.type === 'submit', button.matches(NAVIGATION_SELECTOR))) {
      button.disabled = true
      button.dataset.lockedByReadonly = 'true'
    }
  })
}

export default function ReadOnlyBoundary({ active, language, children }: { active: boolean; language: 'fa' | 'en'; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!active || !root) return
    lockControls(root)
    let scheduled = false
    const observer = new MutationObserver(() => {
      if (scheduled) return
      scheduled = true
      window.requestAnimationFrame(() => { scheduled = false; lockControls(root) })
    })
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [active])
  if (!active) return <>{children}</>
  return <div ref={ref} className="ro-boundary" data-readonly="true">
    <div className="ro-banner" role="status"><Eye size={15} aria-hidden="true"/>{language === 'en' ? 'View-only mode: you can open and read everything, but nothing you do will be saved.' : 'حالت مشاهده: می‌توانید همه‌چیز را باز کنید و بخوانید، اما هیچ تغییری ذخیره نمی‌شود.'}</div>
    {children}
  </div>
}
