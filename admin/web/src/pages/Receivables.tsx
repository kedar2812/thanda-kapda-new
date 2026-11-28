import { useState } from 'react'
import { PartyPopper } from 'lucide-react'
import { Page } from '@/components/Layout'
import { useIsDesktop } from '@/components/Sheet'
import { DataTable, ExcelButton, Panel, downloadSheet, muted, useDeleteRow } from '@/components/desk'
import { Empty, Group, Loading, Row, Stat, StatGrid, cx } from '@/components/ui'
import { useNames, useReport } from '@/lib/data'
import { date, money, moneyAuto, moneyShort, plural, qty } from '@/lib/format'
import type { Ageing, Sale } from '@/lib/types'
import { SaleSheet } from './Sales'

export default function Receivables() {
  const { data, isLoading } = useReport<Ageing>('ageing')
  const names = useNames()
  const [editing, setEditing] = useState<Sale | null>(null)
  const desktop = useIsDesktop()
  const del = useDeleteRow('sales', 'sale')

  if (desktop) {
    const sales = data?.sales ?? []
    const header = ['Sale date', 'Party', 'Design', 'Grand total', 'Received', 'Balance', 'Days overdue', 'Person', 'Notes']
    const rows = () => sales.map((s) => [s.date, s.party, names.name('designs', s.design_id), s.total, s.received, s.balance, s.days ?? 0, s.person_id ? names.name('people', s.person_id) : '', s.notes])
    const smallTable = 'w-full text-[0.8125rem] [&_td]:border-t [&_td]:border-separator [&_td]:px-2 [&_td]:py-2 [&_th]:px-2 [&_th]:py-2 [&_th]:text-[0.6875rem] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-label-2'
    return (
      <Page title="Ageing — money owed to us" subtitle="How long each unpaid balance has been outstanding, counted from the sale date to today. Chase the oldest first." wide>
        {isLoading || !data ? <Loading /> : (
          <>
            <StatGrid className="lg:grid-cols-3">
              <Stat label="Total outstanding" value={moneyShort(data.total)} tone={data.total > 0 ? 'red' : undefined} />
              <Stat label="Unpaid invoices" value={qty(data.count)} />
              <Stat label="Oldest overdue" value={`${qty(data.oldest_days)} days`} tone={data.oldest_days > 90 ? 'red' : undefined} />
            </StatGrid>
            <div className="grid items-start gap-x-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
              <Panel title="Overdue by bucket">
                <table className={smallTable}>
                  <thead><tr><th className="text-left">Age bucket</th><th className="text-right">Sales</th><th className="text-right">Amount</th></tr></thead>
                  <tbody>
                    {data.buckets.map((b) => (
                      <tr key={b.label}>
                        <td>{b.label} days</td>
                        <td className="num text-right text-label-2">{qty(b.count)}</td>
                        <td className={cx('num text-right font-medium', b.amount > 0 && 'text-red')}>{moneyAuto(b.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
              <Panel title="Outstanding by customer">
                {data.customers.length === 0 ? <p className="py-4 text-label-2">Nobody owes us anything.</p> : (
                  <div className="max-h-[22rem] overflow-y-auto thin-scrollbar">
                    <table className={smallTable}>
                      <thead><tr><th className="text-left">Customer</th><th className="text-right">Unpaid sales</th><th className="text-right">Balance owed</th></tr></thead>
                      <tbody>
                        {data.customers.map((c) => (
                          <tr key={c.party}>
                            <td className="font-medium">{c.party}</td>
                            <td className="num text-right text-label-2">{qty(c.count)}</td>
                            <td className="num text-right font-medium text-red">{moneyAuto(c.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
            <Panel title="Unpaid sales (oldest first)" action={<ExcelButton onClick={() => downloadSheet('Unpaid sales', header, rows())} />}>
              <DataTable
                rows={sales}
                empty={<Empty icon={<PartyPopper className="size-7" />} title="Nobody owes us anything" body="Every sale is fully paid." />}
                cols={[
                  { label: 'Sale date', cell: (s) => s.date, className: 'num whitespace-nowrap' },
                  { label: 'Party', cell: (s) => <span className="font-medium">{s.party}</span>, className: 'min-w-[9rem]' },
                  { label: 'Design', cell: (s) => muted(s.design_id ? names.name('designs', s.design_id) : '') },
                  { label: 'Grand total', align: 'right', cell: (s) => moneyAuto(s.total), className: 'num whitespace-nowrap', total: moneyAuto(sales.reduce((a, s) => a + s.total, 0)) },
                  { label: 'Received', align: 'right', cell: (s) => moneyAuto(s.received), className: 'num whitespace-nowrap', total: moneyAuto(sales.reduce((a, s) => a + s.received, 0)) },
                  { label: 'Balance', align: 'right', cell: (s) => <span className="font-medium text-red">{moneyAuto(s.balance)}</span>, className: 'num whitespace-nowrap', total: <span className="text-red">{moneyAuto(data.total)}</span> },
                  { label: 'Days overdue', align: 'right', cell: (s) => <span className={cx((s.days ?? 0) > 90 ? 'font-semibold text-red' : (s.days ?? 0) > 30 ? 'text-orange' : '')}>{qty(s.days ?? 0)}</span>, className: 'num', total: '' },
                  { label: 'Person', cell: (s) => muted(s.person_id ? names.name('people', s.person_id) : ''), className: 'whitespace-nowrap', total: '' },
                  { label: 'Notes', cell: (s) => muted(s.notes), className: 'min-w-[10rem]', total: '' },
                ]}
                onEdit={setEditing}
                onDelete={(s) => del.run(s.id, `${s.party} · ${moneyAuto(s.total)}`, 'Stock goes back, the money received is removed from its account, and its GST sales line goes too.')}
              />
              <p className="mt-3 text-[0.8125rem] text-label-2">To record a payment, press Edit on the sale and add it under Money received.</p>
            </Panel>
          </>
        )}
        <SaleSheet sale={editing} onClose={() => setEditing(null)} />
      </Page>
    )
  }

  return (
    <Page title="Money owed to us" subtitle="Unpaid and part-paid sales, oldest first.">
      {isLoading || !data ? (
        <Loading />
      ) : data.count === 0 ? (
        <Empty icon={<PartyPopper className="size-7" />} title="Nobody owes us anything" body="Every sale is fully paid." />
      ) : (
        <>
          <StatGrid className="lg:grid-cols-3">
            <Stat label="Total owed" value={money(data.total)} tone="red" />
            <Stat label="Unpaid sales" value={qty(data.count)} />
            <Stat label="Oldest" value={`${qty(data.oldest_days)} days`} className="col-span-2 lg:col-span-1" />
          </StatGrid>

          <Group title="How old">
            <div className="grid grid-cols-2 sm:grid-cols-4">
              {data.buckets.map((b, i) => (
                <div key={b.label} className={cx('border-separator p-4', i % 2 === 0 && 'border-r', i < 2 && 'border-b sm:border-b-0', i === 1 && 'sm:border-r', i === 2 && 'sm:border-r')}>
                  <div className="text-[0.8125rem] font-medium text-label-2">{b.label} days</div>
                  <div className={cx('num mt-1 text-[1.125rem] font-semibold', b.label === '90+' && b.amount > 0 && 'text-red')}>{money(b.amount)}</div>
                  <div className="text-[0.75rem] text-label-2">{plural(b.count, 'sale')}</div>
                </div>
              ))}
            </div>
          </Group>

          <div className="grid gap-x-6 lg:grid-cols-2">
            <Group title="By customer">
              {data.customers.map((c) => (
                <Row key={c.party} title={c.party} subtitle={plural(c.count, 'unpaid sale')} trailing={money(c.amount)} />
              ))}
            </Group>
            <Group title="Unpaid sales" footer="Tap a sale to record a payment.">
              {data.sales.map((s) => (
                <Row
                  key={s.id}
                  onClick={() => setEditing(s)}
                  title={s.party}
                  subtitle={`${date(s.date)} · ${names.name('designs', s.design_id)} · total ${money(s.total)}`}
                  trailing={money(s.balance)}
                  trailingSub={<span className={cx('font-medium', (s.days ?? 0) > 90 ? 'text-red' : (s.days ?? 0) > 30 ? 'text-orange' : '')}>{s.days === 0 ? 'Today' : `${qty(s.days ?? 0)} days`}</span>}
                />
              ))}
            </Group>
          </div>
        </>
      )}
      <SaleSheet sale={editing} onClose={() => setEditing(null)} />
    </Page>
  )
}
