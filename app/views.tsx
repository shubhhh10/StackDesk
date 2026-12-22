import { useState, type FormEvent } from 'react'
import Papa from 'papaparse'
import { Upload, Download, Plus } from 'lucide-react'
import { Badge, bookOf, reader, Title, Select, Table, useDesk, matches, dateLabel } from './ui'
import { status, late, fineDue, live, type Loan, type Copy } from '../lib/model'
export function download(name: string, rows: object[]) {
  const blob = new Blob([Papa.unparse(rows, { escapeFormulae: true })], {
    type: 'text/csv;charset=utf-8',
  })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function SearchBox({ label }: { label: string }) {
  const { q, setQ } = useDesk()
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={q}
      onChange={(e) => setQ(e.target.value)}
    />
  )
}
export function Catalog() {
  const { state: s, staff, actor, show, q, run, notify } = useDesk()
  const [filter, set] = useState('All statuses'),
    [category, cat] = useState('All categories'),
    [sort, order] = useState('Title')
  const rows = s.copies
    .map((c) => ({ c, b: bookOf(s, c.id), st: status(s, c) }))
    .filter(
      ({ c, b, st }) =>
        matches(q, b.title, b.author, b.genre, b.publisher, b.isbn, c.id, c.shelf) &&
        (filter === 'All statuses' ? !c.archived : filter === st) &&
        (category === 'All categories' || b.category === category),
    )
    .sort((a, b) =>
      sort === 'Title'
        ? a.b.title.localeCompare(b.b.title)
        : sort === 'Author'
          ? a.b.author.localeCompare(b.b.author)
          : sort === 'Newest year'
            ? b.b.year - a.b.year
            : a.c.id.localeCompare(b.c.id),
    )
  function exportBooks() {
    download(
      'books',
      rows.map(({ c, b }) => ({
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category,
        genre: b.genre,
        publisher: b.publisher,
        year: b.year,
        cover: b.cover,
        barcode: c.id,
        shelf: c.shelf,
      })),
    )
  }
  async function importBooks(file: File) {
    if (file.size > 450000) return notify('CSV must be under 450 KB.')
    const data = Papa.parse(await file.text(), { header: true, skipEmptyLines: 'greedy' })
    if (data.errors.length || !data.data.length) return notify('Invalid CSV. Use the sample headers.')
    if (confirm('Import ' + data.data.length + ' copies? Changes are all or nothing.'))
      await run({ type: 'import', rows: data.data })
  }
  function reserve(c: Copy) {
    if (staff) show({ type: 'reserve', copy: c })
    else if (confirm('Join the queue for ' + c.id + '?'))
      run({ type: 'reserve', copy: c.id, member: actor.id })
  }
  return (
    <section>
      <div className="filters">
        <SearchBox label="Search books or barcode" />
        <Select
          value={filter}
          set={set}
          options={[
            'All statuses',
            'Available',
            'Issued',
            'Reserved',
            ...(staff ? ['Overdue', 'Archived'] : []),
          ]}
          label="Status"
        />
        <Select
          value={category}
          set={cat}
          options={['All categories', ...s.categories.map((x) => x.id)]}
          label="Category"
        />
        <Select
          value={sort}
          set={order}
          options={['Title', 'Author', 'Barcode', 'Newest year']}
          label="Sort"
        />
        {staff && (
          <>
            <label className="btn">
              <Upload />
              Import CSV
              <input
                type="file"
                className="sr-only"
                accept=".csv"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) importBooks(f)
                  e.target.value = ''
                }}
              />
            </label>
            <button onClick={exportBooks} disabled={!rows.length}>
              <Download />
              Export
            </button>
            <a href="/books.csv" download>
              Template
            </a>
          </>
        )}
      </div>
      <Table
        key={q + filter + category + sort}
        heads={['Book', 'Category', 'Barcode / shelf', 'Status', 'Actions']}
        rows={rows.map(({ c, b, st }) => [
          <button key="book" className="plain" onClick={() => show({ type: 'details', copy: c })}>
            <Title book={b} />
          </button>,
          b.category,
          <div key="copy">
            {c.id}
            <small>{c.shelf}</small>
          </div>,
          <Badge key="status">{st}</Badge>,
          <div key="actions" className="actions">
            {staff && <button onClick={() => show({ type: 'edit', copy: c })}>Edit</button>}
            {staff && (
              <button onClick={() => show({ type: 'copy', copy: c })}>
                <Plus />
                Copy
              </button>
            )}
            {staff && ['Available', 'Reserved'].includes(st) && (
              <button onClick={() => show({ type: 'lend', copy: c })}>Issue</button>
            )}
            {!['Available', 'Archived'].includes(st) && (
              <button onClick={() => reserve(c)}>Reserve</button>
            )}
          </div>,
        ])}
      />
    </section>
  )
}
export function Members() {
  const { state: s, q, show } = useDesk(),
    [filter, set] = useState('All members')
  return (
    <section>
      <div className="filters">
        <SearchBox label="Name, ID or email" />
        <Select
          label="Membership"
          value={filter}
          set={set}
          options={['All members', 'Active', 'Inactive']}
        />
      </div>
      <Table
        key={q + filter}
        heads={['Member', 'ID', 'Department', 'Status', 'On loan', 'Due', 'Actions']}
        rows={s.members
          .filter(
            (m) =>
              matches(q, m.id, m.name, m.email, m.course) &&
              (filter === 'All members' || m.active === (filter === 'Active')),
          )
          .map((m) => {
            const ls = s.loans.filter((l) => l.member === m.id)
            return [
              <div key="name">
                <b>{m.name}</b>
                <small>{m.email}</small>
              </div>,
              m.id,
              m.course,
              <Badge key="active">{m.active ? 'Active' : 'Inactive'}</Badge>,
              ls.filter((l) => !l.returned).length,
              '₹' + ls.reduce((v, l) => v + fineDue(s, l), 0),
              <div key="buttons" className="actions">
                <button onClick={() => show({ type: 'member', member: m })}>Edit</button>
                <button onClick={() => show({ type: 'history', member: m })}>History</button>
              </div>,
            ]
          })}
      />
    </section>
  )
}
export function LoanTable({ loans }: { loans: Loan[] }) {
  const { state: s, staff, run } = useDesk()
  return (
    <Table
      heads={['Title', 'Reader', 'Issued', 'Due date', 'Status', 'Actions']}
      rows={loans.map((l) => [
        <Title key="t" book={bookOf(s, l.copy)} sub={l.copy} />,
        reader(s, l.member),
        dateLabel(l.issued),
        dateLabel(l.due),
        <Badge key="s">
          {l.returned ? 'Returned' : late(l) ? 'Overdue ' + late(l) + 'd' : 'Issued'}
        </Badge>,
        l.returned ? (
          dateLabel(l.returned)
        ) : staff ? (
          <div key="a" className="actions">
            <button
              onClick={() => {
                if (confirm('Extend this loan by ' + s.settings[0].days + ' days?'))
                  run({ type: 'renew', id: l.id })
              }}
            >
              Renew
            </button>
            <button
              onClick={() => {
                if (confirm('Return ' + l.copy + '? Fine ₹' + fineDue(s, l)))
                  run({ type: 'return', id: l.id })
              }}
            >
              Return
            </button>
          </div>
        ) : (
          l.renewals + ' renewals'
        ),
      ])}
    />
  )
}
export function Loans() {
  const { state: s, q } = useDesk(),
    [filter, set] = useState('On loan')
  const ls = s.loans
    .filter(
      (l) =>
        l.member &&
        matches(q, reader(s, l.member), l.member, l.copy, bookOf(s, l.copy).title) &&
        (filter === 'All loans' ||
          (filter === 'Returned' ? l.returned : !l.returned && (filter === 'On loan' || late(l)))),
    )
    .sort((a, b) => b.issued.localeCompare(a.issued))
  return (
    <section>
      <div className="filters">
        <SearchBox label="Find a loan" />
        <Select
          label="Loan status"
          value={filter}
          set={set}
          options={['On loan', 'Returned', 'Overdue', 'All loans']}
        />
      </div>
      <LoanTable key={q + filter} loans={ls} />
    </section>
  )
}
export function Reservations() {
  const { state: s, run, staff, show } = useDesk(),
    [filter, set] = useState('Active')
  return (
    <section>
      <div className="filters">
        <Select label="Reservation status" value={filter} set={set} options={['Active', 'History']} />
        {staff && <button onClick={() => show({ type: 'reserve' })}>New reservation</button>}
      </div>
      <Table
        heads={['Title', 'Reader', 'Position', 'Status', 'Collect before', 'Actions']}
        rows={s.reservations
          .filter((h) => h.member && live(h) === (filter === 'Active'))
          .sort((a, b) => a.ticket - b.ticket)
          .map((h) => [
            <Title key="t" book={bookOf(s, h.copy)} sub={h.copy} />,
            reader(s, h.member),
            h.position || '—',
            <Badge key="s">{h.status}</Badge>,
            h.expires || '—',
            live(h) ? (
              <button
                key="c"
                onClick={() => {
                  if (confirm('Cancel this reservation?')) run({ type: 'cancel', id: h.id })
                }}
              >
                Cancel
              </button>
            ) : (
              '—'
            ),
          ])}
      />
    </section>
  )
}
export function Fines() {
  const { state: s, staff, run } = useDesk()
  const ls = s.loans.filter((l) => l.member && late(l) * l.rate > 0)
  return (
    <section>
      <div className="pad">
        <h2>₹{ls.reduce((v, l) => v + fineDue(s, l), 0)} outstanding</h2>
        <p>Charges stop on return. Payments are recorded at the desk.</p>
      </div>
      <Table
        heads={['Copy', 'Reader', 'Days late', 'Amount', 'Settlement']}
        rows={ls
          .sort((a, b) => fineDue(s, b) - fineDue(s, a))
          .map((l) => [
            l.copy,
            reader(s, l.member),
            late(l),
            '₹' + late(l) * l.rate,
            !l.returned ? (
              'Accruing'
            ) : fineDue(s, l) ? (
              staff ? (
                <button
                  key="p"
                  onClick={() => {
                    if (confirm('Confirm receipt of ₹' + fineDue(s, l) + ' at the desk?'))
                      run({ type: 'pay', id: l.id })
                  }}
                >
                  Mark paid
                </button>
              ) : (
                'Unpaid'
              )
            ) : (
              'Paid ' + s.payments.find((p) => p.fine === l.id)?.paid
            ),
          ])}
      />
    </section>
  )
}
export function Account({ settings }: { settings: boolean }) {
  const { state: s, actor, run, busy } = useDesk(),
    m = s.members.find((x) => x.id === actor.id)!,
    cfg = s.settings[0]
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    run({
      type: settings ? 'settings' : 'profile',
      ...Object.fromEntries(new FormData(e.currentTarget)),
    })
  }
  return (
    <section className="pad max-w-xl">
      <h2>{settings ? 'Circulation rules' : m.email}</h2>
      <p>
        {settings
          ? 'Rates are captured at checkout. New rules apply to future transactions.'
          : m.id + ' · ' + actor.role}
      </p>
      <form onSubmit={save} className="grid gap-5 mt-5">
        {settings ? (
          <>
            <label>
              Loan duration in days
              <input type="number" name="days" min="1" max="180" required defaultValue={cfg.days} />
            </label>
            <label>
              Daily fine in rupees
              <input type="number" name="rate" min="0" max="1000" required defaultValue={cfg.rate} />
            </label>
            <label>
              Pickup window in days
              <input type="number" name="pickup" min="1" max="30" required defaultValue={cfg.pickup} />
            </label>
          </>
        ) : (
          <>
            <label>
              Full name
              <input required name="name" defaultValue={m.name} />
            </label>
            <label>
              Department
              <input required name="course" defaultValue={m.course} />
            </label>
          </>
        )}
        <button disabled={busy} className="primary">
          Save changes
        </button>
      </form>
    </section>
  )
}
