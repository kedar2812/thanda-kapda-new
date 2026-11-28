import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity as ActivityIcon, Archive, ImagePlus, Pencil, Plus, RotateCcw, Send, Trash2, Undo2, Upload } from 'lucide-react'
import { Page } from '@/components/Layout'
import { useIsDesktop } from '@/components/Sheet'
import { DataTable, ExcelButton, FilterSelect, Panel, downloadSheet } from '@/components/desk'
import { matches } from '@/components/common'
import { Toolbar } from '@/components/common'
import { Badge, Empty, Group, Loading, Row, SearchField, Segmented, Stat, StatGrid, cx } from '@/components/ui'
import { get } from '@/lib/api'
import { date, dateTime, relative } from '@/lib/format'
import type { Activity } from '@/lib/types'

const ICONS: Record<string, { icon: typeof Plus; tone: string }> = {
  added: { icon: Plus, tone: 'bg-green-soft text-green' },
  edited: { icon: Pencil, tone: 'bg-accent-soft text-accent' },
  deleted: { icon: Trash2, tone: 'bg-red-soft text-red' },
  archived: { icon: Archive, tone: 'bg-orange-soft text-orange' },
  restored: { icon: RotateCcw, tone: 'bg-accent-soft text-accent' },
  imported: { icon: Upload, tone: 'bg-accent-soft text-accent' },
  exported: { icon: Upload, tone: 'bg-fill text-label-2' },
  published: { icon: Send, tone: 'bg-green-soft text-green' },
  uploaded: { icon: ImagePlus, tone: 'bg-accent-soft text-accent' },
  discarded: { icon: Undo2, tone: 'bg-orange-soft text-orange' },
}

type ActionFilter = 'all' | 'added' | 'edited' | 'removed'

const SCREENS: Record<string, string> = {
  sales: 'Sales', sale_payments: 'Sales', samples: 'Samples', expenses: 'Expenses', amazon_orders: 'Amazon', amazon_settlements: 'Amazon payouts',
  gst_purchases: 'GST Purchase', gst_sales: 'GST Sales', account_entries: 'Balance', account_transfers: 'Balance', stock_adjustments: 'Inventory',
  stock_transfers: 'Inventory', todos: 'To-do', designs: 'Settings', locations: 'Settings', accounts: 'Settings', categories: 'Settings', people: 'Settings',
  users: 'Settings', backup: 'Settings', website: 'Website', media: 'Photos',
}
const screen = (entity: string) => SCREENS[entity] ?? entity.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
const TONES: Record<string, 'green' | 'red' | 'orange' | 'accent' | 'gray'> = { added: 'green', deleted: 'red', archived: 'orange', edited: 'accent' }

export default function ActivityPage() {
  const { data, isLoading } = useQuery({ queryKey: ['list', 'activity'], queryFn: () => get<Activity[]>('activity?limit=500') })
  const [q, setQ] = useState('')
  const [action, setAction] = useState<ActionFilter>('all')
  const shown = useMemo(
    () => (data ?? []).filter((a) => (action === 'all' || (action === 'removed' ? ['deleted', 'archived'].includes(a.action) : a.action === action)) && matches(q, a.summary, a.user, a.action)),
    [data, q, action],
  )
  const desktop = useIsDesktop()
  const byDay = useMemo(() => {
    const groups: { day: string; items: Activity[] }[] = []
    for (const a of shown) {
      const day = a.at.slice(0, 10)
      if (groups.at(-1)?.day === day) groups.at(-1)!.items.push(a)
      else groups.push({ day, items: [a] })
    }
    return groups
  }, [shown])

  if (desktop) {
    const all = data ?? []
    const count = (...actions: string[]) => all.filter((a) => actions.includes(a.action)).length
    return (
      <Page title="Audit trail — who changed what, and when" subtitle="Every add, edit and delete is recorded here with the time and the person signed in. Newest first." wide>
        <StatGrid>
          <Stat label="Total events" value={all.length.toLocaleString('en-IN')} />
          <Stat label="Added" value={count('added').toLocaleString('en-IN')} tone="green" />
          <Stat label="Edited" value={count('edited').toLocaleString('en-IN')} tone="accent" />
          <Stat label="Deleted" value={count('deleted', 'archived').toLocaleString('en-IN')} tone="red" />
        </StatGrid>
        <Panel
          title="Activity log"
          toolbar={
            <>
              <div className="w-72"><SearchField value={q} onChange={setQ} placeholder="Search user / entry / detail…" /></div>
              <FilterSelect label="Action" value={action} onChange={(x) => setAction(x as ActionFilter)}>
                <option value="all">All actions</option>
                <option value="added">Added</option>
                <option value="edited">Edited</option>
                <option value="removed">Deleted</option>
              </FilterSelect>
              <ExcelButton onClick={() => downloadSheet('Audit trail', ['Date & time', 'User', 'Action', 'Screen', 'Entry / detail'], shown.map((a) => [a.at, a.user, a.action, screen(a.entity), a.summary]))} />
            </>
          }
        >
          {isLoading ? <Loading /> : (
            <DataTable
              rows={shown}
              empty={<Empty icon={<ActivityIcon className="size-7" />} title="Nothing yet" />}
              cols={[
                { label: 'Date & time', cell: (a) => <span title={relative(a.at)}>{dateTime(a.at)}</span>, className: 'num whitespace-nowrap text-label-2' },
                { label: 'User', cell: (a) => a.user ?? 'Someone', className: 'whitespace-nowrap' },
                { label: 'Action', cell: (a) => <Badge tone={TONES[a.action] ?? 'gray'}>{a.action}</Badge> },
                { label: 'Screen', cell: (a) => screen(a.entity), className: 'whitespace-nowrap' },
                { label: 'Entry / detail', cell: (a) => a.summary, className: 'min-w-[16rem]' },
              ]}
            />
          )}
          {shown.length >= 500 && <p className="mt-3 text-[0.8125rem] text-label-2">Showing the latest 500 events.</p>}
        </Panel>
      </Page>
    )
  }

  return (
    <Page
      title="Activity"
      subtitle="Who added, changed or deleted what — newest first. Includes the old dashboard’s audit trail once it’s brought over."
      toolbar={
        <Toolbar>
          <div className="md:w-80"><SearchField value={q} onChange={setQ} placeholder="Search activity, person or screen" /></div>
          <Segmented<ActionFilter> value={action} onChange={setAction} options={[{ value: 'all', label: 'All' }, { value: 'added', label: 'Added' }, { value: 'edited', label: 'Edited' }, { value: 'removed', label: 'Deleted' }]} className="md:w-80" />
        </Toolbar>
      }
    >
      {isLoading ? (
        <Loading />
      ) : !shown.length ? (
        <Empty icon={<ActivityIcon className="size-7" />} title="Nothing yet" />
      ) : (
        byDay.map((g) => (
          <Group key={g.day} title={date(g.day)}>
            {g.items.map((a) => {
              const meta = ICONS[a.action] ?? ICONS.edited
              return (
                <Row
                  key={a.id}
                  leading={<span className={cx('grid size-8 shrink-0 place-items-center rounded-full', meta.tone)}><meta.icon className="size-4" strokeWidth={2.4} /></span>}
                  title={<><span className="font-medium">{a.user ?? 'Someone'}</span> <span className="text-label-2">{a.action}</span></>}
                  subtitle={a.summary}
                  trailingSub={relative(a.at)}
                />
              )
            })}
          </Group>
        ))
      )}
    </Page>
  )
}
