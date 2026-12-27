import '@ant-design/v5-patch-for-react-19'
import { useEffect, useState, type ReactNode } from 'react'
import { HashRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Refine } from '@refinedev/core'
import routerProvider from '@refinedev/react-router'
import { App as AntApp, ConfigProvider, theme } from 'antd'
import faIR from 'antd/locale/fa_IR'
import enUS from 'antd/locale/en_US'
import { localDataProvider } from '../core/admin/refineDataProvider'

/**
 * Application providers, outermost first:
 *   React Router  - URL / history layer (hash based so GitHub Pages and the Capacitor shell need no server rewrite)
 *   TanStack Query - client-side data cache (project list, settings)
 *   Refine        - resource, data-provider and access-control layer for enterprise screens
 *   Ant Design    - design system (RTL, Persian locale, Vazirmatn, brand tokens)
 */
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
})

const RESOURCES = [
  { name: 'projects', list: '/projects', show: '/projects/:id', meta: { label: 'پروژه‌ها' } },
]

/** The page direction is owned by <html dir>; Ant Design follows it so both languages lay out correctly. */
function useDocumentDirection(): 'rtl' | 'ltr' {
  const read = () => (document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl')
  const [direction, setDirection] = useState<'rtl' | 'ltr'>(read)
  useEffect(() => {
    const observer = new MutationObserver(() => setDirection(read()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'lang'] })
    return () => observer.disconnect()
  }, [])
  return direction
}

function DesignSystem({ children }: { children: ReactNode }) {
  const direction = useDocumentDirection()
  return (
    <ConfigProvider
      direction={direction}
      locale={direction === 'rtl' ? faIR : enUS}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: { colorPrimary: '#0f6ab4', borderRadius: 8, fontFamily: "'Vazirmatn', system-ui, -apple-system, 'Segoe UI', sans-serif" },
      }}
    >
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  )
}

export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <HashRouter>
      <QueryClientProvider client={queryClient}>
        <Refine
          dataProvider={localDataProvider}
          routerProvider={routerProvider}
          resources={RESOURCES}
          options={{ syncWithLocation: false, warnWhenUnsavedChanges: false, disableTelemetry: true }}
        >
          <DesignSystem>{children}</DesignSystem>
        </Refine>
      </QueryClientProvider>
    </HashRouter>
  )
}
