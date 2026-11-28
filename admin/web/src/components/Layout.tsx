import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Activity, BarChart3, Boxes, ChevronRight, Clock, FileSpreadsheet, Gift, House, LayoutGrid, ListTodo, LogOut, Moon, Package, PenLine, Receipt, ReceiptIndianRupee, Settings, ShoppingBag, Sun, Wallet, type LucideIcon,
} from 'lucide-react'
import { post, put } from '@/lib/api'
import { useBoot, useNames, useSyncState } from '@/lib/data'
import { everythingWorkbook } from '@/lib/exportAll'
import { todayISO } from '@/lib/format'
import { applyTheme, type ThemePref } from '@/lib/theme'
import { downloadBlob } from './common'
import { cx, Group, useToast } from './ui'

interface NavItem { to: string; label: string; icon: LucideIcon; hint?: string; /** Starts a new group (a divider in the top bar). */ group?: string }

// Same names and order as the old dashboard's tabs, so nothing has to be relearnt.
export const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: House },
  { to: '/sales', label: 'Sales', icon: ShoppingBag, hint: 'Direct sales and payments' },
  { to: '/samples', label: 'Samples', icon: Gift, hint: 'Free wipes given to cafés' },
  { to: '/receivables', label: 'Ageing', icon: Clock, hint: 'Who owes us, and for how long' },
  { to: '/expenses', label: 'Expenses', icon: Receipt, hint: 'Everything we spend' },
  { to: '/amazon', label: 'Amazon Orders', icon: Package, hint: 'Orders and payouts' },
  { to: '/gst/purchases', label: 'GST Purchase', icon: ReceiptIndianRupee, hint: 'GST paid on purchases' },
  { to: '/gst/sales', label: 'GST Sales', icon: ReceiptIndianRupee, hint: 'GST charged on sales, and the monthly summary' },
  { to: '/money', label: 'Balance', icon: Wallet, hint: 'Money on hand in each account' },
  { to: '/stock', label: 'Inventory', icon: Boxes, hint: 'Stock of each design at each place' },
  { to: '/todos', label: 'To-do', icon: ListTodo, hint: 'Shared tasks and reminders' },
  { to: '/activity', label: 'Audit trail', icon: Activity, hint: 'Who changed what, and when' },
  { to: '/settings', label: 'Settings', icon: Settings, hint: 'Lists, team, theme, backup' },
  { to: '/website', label: 'Website', icon: PenLine, hint: 'Edit words and photos on thandakapda.co', group: 'Website' },
  { to: '/analytics', label: 'Visitors', icon: BarChart3, hint: 'Who visits the website and what they do' },
]

const navItem = (to: string) => NAV.find((n) => n.to === to)!
const TABS: NavItem[] = [
  navItem('/'),
  navItem('/sales'),
  navItem('/stock'),
  navItem('/money'),
  { to: '/more', label: 'More', icon: LayoutGrid },
]

export function SyncBadge({ compact }: { compact?: boolean }) {
  const state = useSyncState()
  const label = state === 'live' ? 'Live' : state === 'syncing' ? 'Updating' : 'Offline'
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 text-[0.75rem] font-medium', state === 'offline' ? 'text-red' : 'text-label-2')}
      title={state === 'offline' ? 'No connection — new entries will not save until you are back online' : 'Changes from partners appear automatically'}
      role="status"
    >
      <span className="relative flex size-2">
        {state !== 'offline' && <span className={cx('absolute inline-flex size-full rounded-full opacity-60', state === 'syncing' ? 'animate-ping bg-orange' : 'bg-green')} />}
        <span className={cx('relative inline-flex size-2 rounded-full', state === 'live' && 'bg-green', state === 'syncing' && 'bg-orange', state === 'offline' && 'bg-red')} />
      </span>
      {!compact && label}
    </span>
  )
}

/**
 * Computers: the old dashboard's header, a title and quick buttons, then every
 * screen as a tab, so tables get the full width. Phones use the tab bar below.
 */
function TopBar() {
  const { data } = useBoot()
  const names = useNames()
  const qc = useQueryClient()
  const toast = useToast()
  const [exporting, setExporting] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  async function excel() {
    setExporting(true)
    try {
      downloadBlob(await everythingWorkbook(names), `thanda-kapda-${todayISO()}.xlsx`)
      toast('Excel file downloaded')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error')
    } finally {
      setExporting(false)
    }
  }
  function toggleTheme() {
    const next: ThemePref = dark ? 'light' : 'dark'
    applyTheme(next)
    setDark(!dark)
    put('me', { theme: next }).then(() => qc.invalidateQueries({ queryKey: ['bootstrap'] })).catch(() => {})
  }
  async function signOut() {
    await post('auth/logout').catch(() => {})
    qc.clear()
    window.location.href = '/'
  }

  const quick = 'pressable inline-flex h-8 items-center gap-1.5 rounded-lg border border-separator px-3 text-[0.8125rem] font-medium text-label hover:bg-fill disabled:opacity-50'
  return (
    <header className="hidden border-b border-separator bg-surface md:block">
      <div className="flex items-center justify-between gap-4 px-8 pt-4 pb-3">
        <NavLink to="/" className="flex items-center gap-2.5">
          <img src="/logo-mark.png" alt="" className="size-8 rounded-lg object-contain dark:invert" />
          <span className="text-[1.125rem] font-semibold">
            Thanda Kapda <span className="text-accent">Business Manager</span>
          </span>
        </NavLink>
        <div className="flex items-center gap-2">
          <SyncBadge />
          <span className="mx-1 text-[0.8125rem] text-label-2">{data?.user.name}</span>
          <button type="button" className={quick} onClick={toggleTheme}>
            {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            {dark ? 'Light' : 'Dark'}
          </button>
          <button type="button" className={quick} onClick={excel} disabled={exporting}>
            <FileSpreadsheet className="size-3.5" />
            {exporting ? 'Preparing…' : 'Export all to Excel'}
          </button>
          <button type="button" className={quick} onClick={signOut}>
            <LogOut className="size-3.5" />
            Sign out
          </button>
        </div>
      </div>
      <nav className="flex flex-wrap items-center gap-0.5 px-6 pb-3" aria-label="Main">
        {NAV.map((n) => (
          <Fragment key={n.to}>
            {n.group && <span className="mx-2 h-5 w-px bg-separator" aria-hidden />}
            <NavLink
              to={n.to}
              end={n.to === '/'}
              title={n.hint}
              className={({ isActive }) =>
                cx(
                  'pressable rounded-[0.625rem] px-3 py-1.5 text-[0.875rem] whitespace-nowrap',
                  isActive ? 'bg-accent font-semibold text-on-accent' : 'text-label-2 hover:bg-fill hover:text-label',
                )
              }
            >
              {n.label}
            </NavLink>
          </Fragment>
        ))}
      </nav>
    </header>
  )
}

function TabBar() {
  const { pathname } = useLocation()
  const inMore = !TABS.slice(0, 4).some((t) => (t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)))
  return (
    <nav className="chrome fixed inset-x-0 bottom-0 z-40 border-t border-separator safe-bottom md:hidden" aria-label="Main">
      <div className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = t.to === '/more' ? inMore : t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)
          return (
            <NavLink key={t.to} to={t.to} className="pressable flex flex-col items-center gap-0.5 pt-2 pb-1.5" aria-current={active ? 'page' : undefined}>
              <t.icon className={cx('size-6', active ? 'text-accent' : 'text-label-3')} strokeWidth={active ? 2.2 : 1.9} />
              <span className={cx('text-[0.625rem] font-medium', active ? 'text-accent' : 'text-label-2')}>{t.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

export function Shell() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="min-w-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10">
        <Outlet />
      </main>
      <TabBar />
    </div>
  )
}

/**
 * iOS-style page: a large title that hands off to a small centred title in a
 * translucent bar once it scrolls away.
 */
export function Page({ title, subtitle, actions, toolbar, children, back, wide }: { title: string; subtitle?: ReactNode; actions?: ReactNode; toolbar?: ReactNode; children: ReactNode; back?: ReactNode; /** Use the full width (the website editor). */ wide?: boolean }) {
  const sentinel = useRef<HTMLDivElement>(null)
  const [condensed, setCondensed] = useState(false)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setCondensed(!e.isIntersecting), { rootMargin: '-52px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className={cx('mx-auto w-full', wide ? 'max-w-[110rem]' : 'max-w-6xl')}>
      <header
        className={cx(
          'sticky top-0 z-30 safe-top transition-[background-color,border-color] duration-200',
          condensed ? 'chrome border-b border-separator' : 'border-b border-transparent',
        )}
      >
        <div className="flex h-12 items-center justify-between gap-2 px-3 md:h-10 md:px-8">
          <div className="flex min-w-0 items-center gap-1">
            {back}
            <div className="md:hidden">
              <SyncBadge compact />
            </div>
          </div>
          <AnimatePresence>
            {condensed && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none absolute left-1/2 max-w-[50%] -translate-x-1/2 truncate text-[1.0625rem] font-semibold"
              >
                {title}
              </motion.span>
            )}
          </AnimatePresence>
          <div className="flex shrink-0 items-center gap-1">{actions}</div>
        </div>
      </header>
      <div className="px-4 md:px-8">
        <div ref={sentinel} className="mb-5 flex flex-wrap items-end justify-between gap-3 pt-1">
          <div className="min-w-0">
            <h1 className="display text-[2.125rem] font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-[0.9375rem] text-label-2">{subtitle}</p>}
          </div>
        </div>
        {toolbar && <div className="mb-5">{toolbar}</div>}
        {children}
      </div>
    </div>
  )
}

export function MorePage() {
  return (
    <Page title="More">
      <Group>
        {NAV.filter((n) => !['/', '/sales', '/stock', '/money'].includes(n.to)).map((n) => (
          <NavLink key={n.to} to={n.to} className="row-press group flex items-center gap-3 pl-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-on-accent">
              <n.icon className="size-[1.125rem]" strokeWidth={2} />
            </span>
            <span className="flex min-h-[3.5rem] flex-1 items-center gap-2 border-b border-separator py-2 pr-4 group-last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem]">{n.label}</span>
                <span className="block truncate text-[0.8125rem] text-label-2">{n.hint}</span>
              </span>
              <ChevronRight className="size-4 text-label-3" strokeWidth={2.5} />
            </span>
          </NavLink>
        ))}
      </Group>
    </Page>
  )
}
