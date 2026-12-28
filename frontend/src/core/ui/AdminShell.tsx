import { useEffect, useState, type ReactNode } from 'react'
import { Breadcrumb, Drawer, Layout, Menu, type MenuProps } from 'antd'
import { Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import './pro.css'

/**
 * Administrative shell built from Ant Design components (Layout.Sider, Menu, Breadcrumb, Drawer) following the
 * Ant Design Pro layout pattern: a grouped side menu generated from the resource list, a header with a breadcrumb and
 * global actions, a content area and a footer. Below 900px the sider becomes a drawer.
 * The class names `pl-shell`, `pl-menu`, `pl-brand-btn` and `pl-burger` are kept: the browser validators address them.
 */

export type MenuEntry = {
  key: string
  label: string
  icon?: ReactNode
  badge?: string | number
  children?: MenuEntry[]
}

export type MenuGroup = { key: string; label: string; items: MenuEntry[] }

export type Crumb = { label: string; key?: string }

type Props = {
  groups: MenuGroup[]
  activeKey: string
  onNavigate: (key: string) => void
  brand: ReactNode
  headerRight?: ReactNode
  breadcrumb?: Crumb[]
  footer?: ReactNode
  language: 'fa' | 'en'
  children: ReactNode
  /** extra class on the shell, used by pages to set an accent */
  className?: string
}

type MenuItems = NonNullable<MenuProps['items']>

const COLLAPSE_KEY = 'pishran_sider_collapsed'
const NARROW_QUERY = '(max-width: 900px)'

function readCollapsed(): boolean {
  try { return window.localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false }
}
function writeCollapsed(value: boolean) {
  try { window.localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0') } catch { /* storage may be blocked */ }
}

function useNarrowScreen(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(NARROW_QUERY).matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(NARROW_QUERY)
    const update = () => setNarrow(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return narrow
}

function containsKey(entry: MenuEntry, key: string): boolean {
  return entry.key === key || !!entry.children?.some(child => containsKey(child, key))
}

function toMenuItem(entry: MenuEntry): MenuItems[number] {
  const label = entry.badge === undefined
    ? entry.label
    : <span className="pl-menu-label-with-badge">{entry.label}<span className="pl-menu-badge">{entry.badge}</span></span>
  const item: Record<string, unknown> = { key: entry.key, icon: entry.icon, label, className: 'pl-menu-item' }
  if (entry.children?.length) item.children = entry.children.map(toMenuItem)
  return item as MenuItems[number]
}

export default function AdminShell({ groups, activeKey, onNavigate, brand, headerRight, breadcrumb = [], footer, language, children, className }: Props) {
  const isEn = language === 'en'
  const narrow = useNarrowScreen()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [openKeys, setOpenKeys] = useState<string[]>([])

  useEffect(() => {
    // Keep the branch that contains the active page expanded.
    const parents = groups.flatMap(group => group.items).filter(item => item.children && containsKey(item, activeKey)).map(item => item.key)
    setOpenKeys(current => Array.from(new Set([...current, ...parents])))
    setDrawerOpen(false)
  }, [activeKey, groups])

  useEffect(() => { if (!narrow) setDrawerOpen(false) }, [narrow])

  const toggleCollapsed = () => setCollapsed(current => { writeCollapsed(!current); return !current })

  const menuItems: MenuItems = groups
    .filter(group => group.items.length > 0)
    .map(group => ({ type: 'group', key: group.key, label: group.label, children: group.items.map(toMenuItem) }) as MenuItems[number])

  const renderMenu = (inlineCollapsed: boolean) => (
    <nav className="pl-menu" aria-label={isEn ? 'Primary navigation' : 'ناوبری اصلی'}>
      <Menu
        mode="inline"
        items={menuItems}
        selectedKeys={[activeKey]}
        openKeys={inlineCollapsed ? undefined : openKeys}
        onOpenChange={keys => setOpenKeys(keys as string[])}
        inlineCollapsed={inlineCollapsed}
        onClick={info => { onNavigate(String(info.key)); setDrawerOpen(false) }}
      />
    </nav>
  )

  const lastIndex = breadcrumb.length - 1
  const crumbItems = breadcrumb.map((crumb, index) => ({
    key: crumb.label + index,
    title: crumb.key && index < lastIndex
      ? <button type="button" className="pl-crumb-link" onClick={() => onNavigate(crumb.key!)}>{crumb.label}</button>
      : <span aria-current={index === lastIndex ? 'page' : undefined}>{crumb.label}</span>,
  }))

  const collapseLabel = collapsed ? (isEn ? 'Expand menu' : 'باز کردن منو') : (isEn ? 'Collapse menu' : 'جمع کردن منو')

  return <div className={`pl-shell${collapsed && !narrow ? ' is-collapsed' : ''}${className ? ' ' + className : ''}`} dir={isEn ? 'ltr' : 'rtl'}>
    {!narrow && <Layout.Sider
      className="pl-sider" theme="light" trigger={null} collapsible collapsed={collapsed} width={248} collapsedWidth={68}
      style={{ background: 'var(--surface)' }}>
      <div className="pl-brand">{brand}</div>
      {renderMenu(collapsed)}
      <button type="button" className="pl-collapse" onClick={toggleCollapsed} aria-label={collapseLabel}>
        {(collapsed !== isEn) ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
      </button>
    </Layout.Sider>}
    {narrow && <Drawer
      open={drawerOpen} onClose={() => setDrawerOpen(false)} placement={isEn ? 'left' : 'right'} width="min(280px, 86vw)"
      closable={false} rootClassName="pl-drawer" styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column' } }}
      aria-label={isEn ? 'Primary navigation' : 'ناوبری اصلی'}>
      <div className="pl-brand">{brand}</div>
      {renderMenu(false)}
    </Drawer>}
    <div className="pl-main">
      <header className="pl-header">
        <button type="button" className="pl-burger" onClick={() => setDrawerOpen(open => !open)}
          aria-label={drawerOpen ? (isEn ? 'Close menu' : 'بستن منو') : (isEn ? 'Open menu' : 'باز کردن منو')} aria-expanded={drawerOpen}>
          {drawerOpen ? <X size={20}/> : <MenuIcon size={20}/>}
        </button>
        <nav className="pl-breadcrumb" aria-label={isEn ? 'Breadcrumb' : 'مسیر صفحه'}>
          <Breadcrumb items={crumbItems}/>
        </nav>
        <div className="pl-header-right">{headerRight}</div>
      </header>
      <main className="pl-content" id="pl-content" tabIndex={-1}>{children}</main>
      {footer && <footer className="pl-footer">{footer}</footer>}
    </div>
  </div>
}
