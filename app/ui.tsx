import { createContext, useContext, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { type Actor, type State, type Book, type Copy, type Member, type Role } from '../lib/model'
export type Props = {
  error: string
  state: State
  actor: Actor
  demo: boolean
  enter: (role: Role, reset?: boolean) => void
  logout: () => void
  run: (input: unknown) => Promise<boolean>
  busy: boolean
  notify: (msg: string) => void
}
export type Dialog = { type: string; copy?: Copy; member?: Member; id?: string }
type Desk = Props & {
  go: (page: string, q?: string) => void
  show: (dialog: Dialog | null) => void
  staff: boolean
  q: string
  setQ: (v: string) => void
}
export const Context = createContext<Desk | null>(null)
export const useDesk = () => useContext(Context)!
export function Title({ book, sub }: { book: Book; sub?: string }) {
  const palette = ['#266255', '#925537', '#405586', '#7d4857', '#705d39', '#304d63']
  return (
    <div className="flex items-center gap-3">
      <div
        className="cover"
        style={{ backgroundColor: palette[book.title.charCodeAt(0) % palette.length] }}
      >
        {book.cover ? (
          <img alt="" referrerPolicy="no-referrer" src={book.cover} />
        ) : (
          book.title.slice(0, 2)
        )}
      </div>
      <div>
        <strong>{book.title}</strong>
        <small>{sub || book.author}</small>
      </div>
    </div>
  )
}
export function Badge({ children }: { children: string }) {
  return <span className={'badge ' + children.split(' ')[0]}>{children}</span>
}
export function Table({
  heads,
  rows,
  size = 8,
}: {
  heads: string[]
  rows: ReactNode[][]
  size?: number
}) {
  const [n, set] = useState(0),
    max = Math.max(0, Math.ceil(rows.length / size) - 1),
    p = Math.min(n, max)
  if (!rows.length)
    return (
      <div className="empty">
        <Inbox />
        No matching records
      </div>
    )
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(p * size, (p + 1) * size).map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} data-label={heads[j]}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {max > 0 && (
        <div className="row pad">
          <small>
            {p * size + 1}–{Math.min(rows.length, (p + 1) * size)} of {rows.length}
          </small>
          <div className="flex gap-2">
            <button aria-label="Previous page" disabled={!p} onClick={() => set(p - 1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next page" disabled={p === max} onClick={() => set(p + 1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
export function Select({
  value,
  set,
  options,
  label,
}: {
  value: string
  set: (x: string) => void
  options: string[]
  label: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {options.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  )
}
export function matches(q: string, ...values: string[]) {
  return values.join(' ').toLowerCase().includes(q.toLowerCase().trim())
}
export function dateLabel(d: string) {
  return new Date(d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
export function bookOf(s: State, copy: string) {
  const id = s.copies.find((c) => c.id === copy)!.book
  return s.books.find((b) => b.id === id)!
}
export function reader(s: State, id: string) {
  return s.members.find((m) => m.id === id)?.name ?? id
}
