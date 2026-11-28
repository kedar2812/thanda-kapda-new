// The computer layout, kept close to the old dashboard the team learnt on:
// an "Add …" panel with the form laid out across, then an "All …" panel with
// search, filters, an Excel button and one table with Edit / ✕ on each row.
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { FileSpreadsheet, X } from 'lucide-react'
import { useRemove } from '@/lib/data'
import { todayISO } from '@/lib/format'
import { workbook, type Cell } from '@/lib/xlsx'
import { downloadBlob } from './common'
import { Button, InlineFormCtx, cx, useConfirm, useToast } from './ui'

/** Renders a page's normal form as an always-open panel; it clears itself after each save. */
export function QuickAdd({ title, submitLabel, note, children }: { title: string; submitLabel: string; note?: ReactNode; children: (done: () => void) => ReactNode }) {
  const [round, setRound] = useState(0)
  const value = useMemo(() => ({ title, submitLabel, note }), [title, submitLabel, note])
  return (
    <InlineFormCtx.Provider value={value}>
      <Fragment key={round}>{children(() => setRound((r) => r + 1))}</Fragment>
    </InlineFormCtx.Provider>
  )
}

export function Panel({ title, action, toolbar, children, className }: { title: ReactNode; action?: ReactNode; toolbar?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6 rounded-2xl bg-surface p-5 shadow-card', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[1.0625rem] font-semibold text-accent">{title}</h2>
        {action}
      </div>
      {toolbar && <div className="mb-3 flex flex-wrap items-center gap-2">{toolbar}</div>}
      {children}
    </section>
  )
}

export function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 max-w-[16rem] appearance-none rounded-[0.625rem] bg-fill px-3 text-[0.875rem] font-medium text-label outline-none"
    >
      {children}
    </select>
  )
}

export function ExcelButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" onClick={onClick} icon={<FileSpreadsheet className="size-4" strokeWidth={2.2} />}>
      Excel
    </Button>
  )
}

/** One-sheet .xlsx download, dated. */
export function downloadSheet(name: string, header: string[], rows: Cell[][]) {
  downloadBlob(workbook([{ name, header, rows }]), `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${todayISO()}.xlsx`)
}

/** ✕ on a row: asks first, then deletes. */
export function useDeleteRow(table: string, what: string) {
  const remove = useRemove(table)
  const confirm = useConfirm()
  const toast = useToast()
  return {
    busy: remove.isPending,
    run: async (id: number, detail: string, consequence: string) => {
      const yes = await confirm({ title: `Delete this ${what}?`, body: `${detail}. ${consequence}`, confirm: 'Delete', destructive: true })
      if (!yes) return
      try {
        await remove.mutateAsync(id)
        toast(`${what[0].toUpperCase()}${what.slice(1)} deleted`)
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Could not delete.', 'error')
      }
    },
  }
}

export interface Col<T> {
  label: ReactNode
  cell: (row: T) => ReactNode
  align?: 'right' | 'center'
  /** Extra classes on the cells, e.g. a min width so names wrap less. */
  className?: string
  /** Shown in the totals row under this column. */
  total?: ReactNode
}

const th = 'px-2 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.04em] text-label-2 whitespace-nowrap'
const td = 'px-2 py-2.5 align-top'
const alignCls = (a?: 'right' | 'center') => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : '')

export function DataTable<T extends { id: number | string }>({
  rows, cols, onEdit, onDelete, actions, empty, rowClass,
}: {
  rows: T[]
  cols: Col<T>[]
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  /** Replaces Edit / ✕ for a row when it returns something (e.g. "Auto"). */
  actions?: (row: T) => ReactNode | undefined
  empty?: ReactNode
  rowClass?: (row: T) => string | undefined
}) {
  if (rows.length === 0) return <>{empty ?? <p className="py-10 text-center text-[0.9375rem] text-label-2">Nothing to show.</p>}</>
  const hasActions = Boolean(onEdit || onDelete || actions)
  const firstTotal = cols.findIndex((c) => c.total !== undefined)
  return (
    <div className="thin-scrollbar overflow-x-auto">
      <table className="w-full border-collapse text-[0.8125rem]">
        <thead>
          <tr className="border-b border-separator text-left">
            {cols.map((c, i) => <th key={i} className={cx(th, alignCls(c.align))}>{c.label}</th>)}
            {hasActions && <th className={th}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={cx('border-b border-separator transition-colors hover:bg-fill/50', rowClass?.(r))}>
              {cols.map((c, i) => <td key={i} className={cx(td, alignCls(c.align), c.className)}>{c.cell(r)}</td>)}
              {hasActions && (
                <td className={cx(td, 'py-2 whitespace-nowrap')}>
                  <div className="flex justify-end gap-1.5">
                    {actions?.(r) ?? (
                      <>
                        {onEdit && (
                          <button type="button" onClick={() => onEdit(r)} className="pressable h-7 rounded-lg border border-accent/40 px-2.5 text-[0.75rem] font-semibold text-accent hover:bg-accent-soft">
                            Edit
                          </button>
                        )}
                        {onDelete && (
                          <button type="button" title="Delete" aria-label="Delete" onClick={() => onDelete(r)} className="pressable grid size-7 place-items-center rounded-lg border border-red/40 text-red hover:bg-red-soft">
                            <X className="size-3.5" strokeWidth={2.8} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
        {firstTotal >= 0 && (
          <tfoot>
            <tr className="bg-surface-2 font-semibold">
              <td className={cx(td, 'whitespace-nowrap')} colSpan={Math.max(1, firstTotal)}>Total ({rows.length.toLocaleString('en-IN')} shown)</td>
              {cols.slice(Math.max(1, firstTotal)).map((c, i) => <td key={i} className={cx(td, 'num whitespace-nowrap', alignCls(c.align))}>{c.total}</td>)}
              {hasActions && <td className={td} />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Small helpers for cells. */
export const muted = (v: ReactNode) => (v === null || v === undefined || v === '' ? '' : <span className="text-label-2">{v}</span>)
export const dash = <span className="text-label-3">—</span>
