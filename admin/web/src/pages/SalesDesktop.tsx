// Sales on a computer, as on the old dashboard: an "Add a sale" form across the
// top (its own fields: one payment at most, GST as Yes/No then a rate) and every
// sale in one table. Phones keep the card list in Sales.tsx.
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { FormError, MasterSelect } from '@/components/common'
import { DataTable, dash, muted, useDeleteRow, type Col } from '@/components/desk'
import { Badge, Button, DateInput, Field, NumberInput, Select, TextInput, cx } from '@/components/ui'
import { useList, useNames } from '@/lib/data'
import { moneyAuto, qty, todayISO } from '@/lib/format'
import { num, useRecordForm } from '@/lib/form'
import type { Sale } from '@/lib/types'

const GST_RATES = [5, 12, 18]

// ---------------------------------------------------------------- add a sale

export function QuickAddSale() {
  // A fresh form after every save.
  const [round, setRound] = useState(0)
  return <QuickAddForm key={round} onSaved={() => setRound((r) => r + 1)} />
}

function QuickAddForm({ onSaved }: { onSaved: () => void }) {
  const { data: allSales } = useList<Sale>('sales')
  const [pay, setPay] = useState({ amount: '', date: '', account_id: '' })
  const f = useRecordForm(
    { date: todayISO(), party: '', invoice_no: '', gstin: '', design_id: '', location_id: '', quantity: '', price: '', freight: '', gst_rate: '0', person_id: '', notes: '' },
    {
      table: 'sales',
      saved: 'Sale added',
      extra: () => ({ payments: num(pay.amount) > 0 ? [{ date: pay.date || todayISO(), amount: pay.amount, account_id: pay.account_id }] : [] }),
      onDone: onSaved,
    },
  )
  const v = f.values
  const hasGst = num(v.gst_rate) > 0
  const subtotal = num(v.quantity) * num(v.price) + num(v.freight)
  const total = subtotal + Math.round(subtotal * num(v.gst_rate)) / 100
  const parties = useMemo(() => [...new Set((allSales ?? []).map((s) => s.party.trim()))].sort(), [allSales])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!v.party.trim()) return f.setError('Please enter the party / customer.')
    if (num(pay.amount) > 0 && !pay.account_id) return f.setError('Please choose which account the money went into.')
    f.save()
  }

  return (
    <section className="mb-6 rounded-2xl bg-surface p-5 shadow-card">
      <h2 className="mb-4 text-[1.0625rem] font-semibold text-accent">Add a sale</h2>
      <FormError error={f.error} />
      <form onSubmit={submit} className="grid grid-cols-2 items-end gap-x-3 gap-y-4 lg:grid-cols-4 xl:grid-cols-7">
        <Field label="Date" required>
          <DateInput value={v.date} onChange={(e) => f.set('date', e.target.value)} />
        </Field>
        <Field label="Party / Customer" required>
          <TextInput value={v.party} onChange={(e) => f.set('party', e.target.value)} list="quick-party-list" placeholder="e.g. Ghogha" autoCapitalize="words" />
          <datalist id="quick-party-list">{parties.map((p) => <option key={p} value={p} />)}</datalist>
        </Field>
        <Field label="Invoice No.">
          <TextInput value={v.invoice_no} onChange={(e) => f.set('invoice_no', e.target.value)} placeholder="e.g. TK-001" />
        </Field>
        <Field label="GST No. (GSTIN)">
          <TextInput value={v.gstin} onChange={(e) => f.set('gstin', e.target.value.toUpperCase())} placeholder="e.g. 27ABCDE1234F1Z5" className="num" maxLength={15} />
        </Field>
        <MasterSelect table="designs" label="Design" value={v.design_id} onChange={(x) => f.set('design_id', x)} />
        <MasterSelect table="locations" label="From location" value={v.location_id} onChange={(x) => f.set('location_id', x)} />
        <Field label="Quantity">
          <NumberInput decimal={false} value={v.quantity} onChange={(x) => f.set('quantity', x)} placeholder="0" />
        </Field>
        <Field label="Price / unit">
          <NumberInput prefix="₹" value={v.price} onChange={(x) => f.set('price', x)} placeholder="0" />
        </Field>
        <Field label="Freight (optional)">
          <NumberInput prefix="₹" value={v.freight} onChange={(x) => f.set('freight', x)} placeholder="0" />
        </Field>
        <Field label="Is GST applicable?">
          <Select noEmpty value={hasGst ? 'yes' : 'no'} onChange={(x) => f.set('gst_rate', x === 'yes' ? '5' : '0')}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </Select>
        </Field>
        {hasGst && (
          <Field label="GST rate">
            <Select noEmpty value={v.gst_rate} onChange={(x) => f.set('gst_rate', x)}>
              {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
            </Select>
          </Field>
        )}
        <Field label="Amount received">
          <NumberInput
            prefix="₹"
            value={pay.amount}
            onChange={(x) => {
              setPay((p) => ({ ...p, amount: x, date: p.date || (x ? todayISO() : '') }))
              f.setError(null)
            }}
            placeholder="0"
          />
        </Field>
        <Field label="Received date">
          <DateInput value={pay.date} onChange={(e) => setPay((p) => ({ ...p, date: e.target.value }))} />
        </Field>
        <MasterSelect table="accounts" label="Into account" value={pay.account_id} onChange={(x) => { setPay((p) => ({ ...p, account_id: x })); f.setError(null) }} />
        <MasterSelect table="people" label="Concerned person" value={v.person_id} onChange={(x) => f.set('person_id', x)} />
        <div className="col-span-2 flex items-center gap-3">
          <Button type="submit" disabled={f.busy}>
            {f.busy ? 'Adding…' : 'Add sale'}
          </Button>
          {total > 0 && (
            <span className="text-[0.875rem] text-label-2">
              Grand total <b className="num text-label">{moneyAuto(total)}</b>
            </span>
          )}
        </div>
      </form>
      <p className="mt-4 text-[0.8125rem] leading-snug text-label-2">
        Adding a sale with a design + location will deduct that quantity from stock. Enter an amount received to record the payment and its date. If GST applies, pick
        the rate — a matching entry is created automatically in the GST sales register (no need to enter it twice). Use Edit on a sale to add later payments.
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- all sales

export function SalesTable({ sales, empty, onEdit }: { sales: Sale[]; empty: ReactNode; onEdit: (s: Sale) => void }) {
  const names = useNames()
  const del = useDeleteRow('sales', 'sale')
  const sum = (k: 'subtotal' | 'gst' | 'total' | 'received') => sales.reduce((a, s) => a + s[k], 0)
  const due = sales.reduce((a, s) => a + Math.max(0, s.balance), 0)

  const cols: Col<Sale>[] = [
    { label: 'Date', cell: (s) => s.date, className: 'num whitespace-nowrap' },
    { label: 'Invoice', cell: (s) => muted(s.invoice_no), className: 'num whitespace-nowrap' },
    { label: 'GST No.', cell: (s) => <span title={s.gstin ?? undefined}>{muted(s.gstin)}</span>, className: 'num max-w-[7.5rem] truncate' },
    { label: 'Party', cell: (s) => <span className="font-medium">{s.party}</span>, className: 'min-w-[8rem]' },
    { label: 'Design', cell: (s) => (s.design_id ? names.name('designs', s.design_id) : dash), className: 'min-w-[7rem]' },
    { label: 'Qty', align: 'right', cell: (s) => qty(s.quantity), className: 'num whitespace-nowrap' },
    { label: 'Total', align: 'right', cell: (s) => moneyAuto(s.subtotal), className: 'num whitespace-nowrap', total: moneyAuto(sum('subtotal')) },
    {
      label: 'GST',
      align: 'right',
      cell: (s) => (s.gst ? <>{moneyAuto(s.gst)}<div className="text-[0.75rem] text-label-2">{s.gst_rate}%</div></> : dash),
      className: 'num whitespace-nowrap',
      total: moneyAuto(sum('gst')),
    },
    { label: 'Grand total', align: 'right', cell: (s) => <span className="font-medium">{moneyAuto(s.total)}</span>, className: 'num whitespace-nowrap', total: moneyAuto(sum('total')) },
    { label: 'Received', align: 'right', cell: (s) => moneyAuto(s.received), className: 'num whitespace-nowrap', total: moneyAuto(sum('received')) },
    {
      label: 'Recv. date',
      cell: (s) => (
        <span title={s.payments.length > 1 ? s.payments.map((p) => `${p.date}: ${moneyAuto(p.amount)}`).join('\n') : undefined} className="text-label-2">
          {s.payments.reduce((a, p) => (p.date > a ? p.date : a), '')}
          {s.payments.length > 1 && <div className="text-[0.75rem]">{s.payments.length} payments</div>}
        </span>
      ),
      className: 'num whitespace-nowrap',
      total: '',
    },
    {
      label: 'Balance',
      align: 'center',
      cell: (s) => (s.status === 'paid' ? <Badge tone="green">Paid</Badge> : <span className="num"><Badge tone="red">{moneyAuto(s.balance)}</Badge></span>),
      className: 'whitespace-nowrap',
      total: <span className={cx(due > 0 && 'text-red')}>{moneyAuto(due)}</span>,
    },
    { label: 'Person', cell: (s) => muted(s.person_id ? names.name('people', s.person_id) : ''), className: 'whitespace-nowrap', total: '' },
  ]

  return (
    <DataTable
      rows={sales}
      cols={cols}
      empty={empty}
      onEdit={onEdit}
      onDelete={(s) => del.run(s.id, `${s.party} · ${moneyAuto(s.total)}`, 'Stock goes back, the money received is removed from its account, and its GST sales line goes too.')}
    />
  )
}
