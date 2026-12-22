import { z } from 'zod'
export type Role = 'student' | 'librarian'
export type Actor = { role: Role; id: string }
export type Book = {
  id: string
  title: string
  author: string
  isbn: string
  genre: string
  category: string
  publisher: string
  year: number
  cover: string
  archived: boolean
}
export type Copy = { id: string; book: string; shelf: string; archived: boolean }
export type Member = { id: string; name: string; email: string; course: string; active: boolean }
export type Loan = {
  id: string
  copy: string
  member: string
  issued: string
  due: string
  returned: string | null
  rate: number
  renewals: number
}
export type Hold = {
  id: string
  copy: string
  member: string
  ticket: number
  status: 'waiting' | 'ready' | 'expired' | 'cancelled' | 'collected'
  expires: string | null
  position?: number
}
export type State = {
  settings: { id: string; days: number; rate: number; pickup: number }[]
  categories: { id: string }[]
  books: Book[]
  copies: Copy[]
  members: Member[]
  loans: Loan[]
  reservations: Hold[]
  fines: { id: string; loan: string; amount: number }[]
  payments: { id: string; fine: string; amount: number; paid: string }[]
  notifications: { id: string; member: string; message: string; created: string }[]
  activity: { id: string; actor: string; action: string; detail: string; created: string }[]
}
export const empty = (): State => ({
  settings: [{ id: 'main', days: 14, rate: 5, pickup: 3 }],
  categories: [],
  books: [],
  copies: [],
  members: [],
  loans: [],
  reservations: [],
  fines: [],
  payments: [],
  notifications: [],
  activity: [],
})
export const uid = () => crypto.randomUUID()
export const day = (offset = 0, base = Date.now()) =>
  new Date(base + offset * 86400000).toISOString().slice(0, 10)
export const late = (l: Loan, today = day()) =>
  Math.max(0, Math.round((Date.parse(l.returned || today) - Date.parse(l.due)) / 86400000))
export const fineDue = (s: State, l: Loan, today = day()) =>
  s.payments.some((p) => p.fine === l.id)
    ? 0
    : (s.fines.find((f) => f.loan === l.id)?.amount ?? late(l, today) * l.rate)
export const open = (s: State, id: string) => s.loans.find((l) => l.copy === id && !l.returned)
export const live = (h: Hold) => h.status === 'waiting' || h.status === 'ready'
export const queue = (s: State, id: string) =>
  s.reservations.filter((h) => h.copy === id && live(h)).sort((a, b) => a.ticket - b.ticket)
export function status(s: State, c: Copy) {
  const loan = open(s, c.id)
  return c.archived
    ? 'Archived'
    : loan
      ? late(loan)
        ? 'Overdue'
        : 'Issued'
      : queue(s, c.id).length
        ? 'Reserved'
        : 'Available'
}
const text = z.string().trim().min(1).max(150),
  code = z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,45}$/),
  id = z.string().min(1).max(80)
const meta = z.object({
  title: text,
  author: text,
  isbn: z
    .string()
    .trim()
    .regex(/^(?:[0-9]{9}[0-9X]|[0-9]{13})?$/),
  category: text,
  genre: z.string().trim().max(80),
  publisher: z.string().trim().max(120),
  year: z.coerce
    .number()
    .int()
    .min(1000)
    .max(new Date().getUTCFullYear() + 1),
  cover: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(500)]),
})
const book = meta.extend({ barcode: code, shelf: text })
const member = z.object({ name: text, email: z.email().max(180).toLowerCase(), course: text })
export const schema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('read') }),
  book.extend({ type: z.literal('add') }),
  meta.extend({ type: z.literal('edit'), copy: code, shelf: text }),
  z.object({ type: z.literal('import'), rows: z.array(book).min(1).max(300) }),
  z.object({ type: z.literal('copy'), book: id, barcode: code, shelf: text }),
  z.object({ type: z.literal('archive'), copy: code }),
  member.extend({ type: z.literal('member'), id: code, active: z.boolean(), edit: z.boolean() }),
  z.object({ type: z.literal('profile'), name: text, course: text }),
  z.object({ type: z.enum(['lend', 'reserve']), copy: code, member: code }),
  z.object({ type: z.enum(['return', 'renew', 'pay', 'cancel']), id }),
  z.object({
    type: z.literal('settings'),
    days: z.coerce.number().int().min(1).max(180),
    rate: z.coerce.number().int().min(0).max(1000),
    pickup: z.coerce.number().int().min(1).max(30),
  }),
])
export type Command = z.infer<typeof schema>
export class DeskError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message)
  }
}
export function check(value: unknown, message: string, status = 409): asserts value {
  if (!value) throw new DeskError(message, status)
}
