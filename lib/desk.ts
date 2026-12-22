import { type State, type Actor, type Command, check, day, uid, queue, live, open, late } from './model'

export function maintain(s: State, today = day()) {
  const note = (id: string, member: string, message: string) => {
    if (!s.notifications.some((n) => n.id === id))
      s.notifications.push({ id, member, message, created: today })
  }
  for (const l of s.loans)
    if (!l.returned && late(l, today))
      note(
        'late-' + l.id,
        l.member,
        l.copy + ' is overdue. Due ' + l.due + '. Please return it at the desk.',
      )
  for (const h of s.reservations.filter(live)) {
    if (!s.members.find((m) => m.id === h.member)?.active) h.status = 'cancelled'
    else if (h.expires && h.expires <= today) {
      h.status = 'expired'
      note('expired-' + h.id, h.member, 'Pickup expired for ' + h.copy)
    }
  }
  for (const copy of new Set(s.reservations.filter(live).map((h) => h.copy))) {
    const first = queue(s, copy)[0]
    if (!open(s, copy) && first.status === 'waiting') {
      first.status = 'ready'
      first.expires = day(s.settings[0].pickup, Date.parse(today))
      note(
        'ready-' + first.id,
        first.member,
        copy + ' is ready. Collect before ' + first.expires + ' UTC.',
      )
    }
  }
}
// The caller owns the transaction. A failed command discards the entire draft.
export function apply(s: State, a: Actor, c: Command, today = day()) {
  const staff = a.role === 'librarian',
    cfg = s.settings[0]
  check(
    staff || ['read', 'reserve', 'cancel', 'profile'].includes(c.type),
    'Librarian access required',
    403,
  )
  maintain(s, today)
  let detail = ''
  const addCopy = (book: string, id: string, shelf: string) => {
    check(!s.copies.some((x) => x.id === id), 'Barcode already exists: ' + id)
    const b = s.books.find((b) => b.id === book)
    check(b, 'Unknown title')
    b.archived = false
    s.copies.push({ id, book, shelf, archived: false })
  }
  switch (c.type) {
    case 'read':
      return
    case 'add':
    case 'import': {
      const rows = c.type === 'add' ? [c] : c.rows
      for (const row of rows) {
        const { barcode, shelf, ...rest } = row
        const meta = {
          title: rest.title,
          author: rest.author,
          year: rest.year,
          publisher: rest.publisher,
          genre: rest.genre,
          category: rest.category,
          isbn: rest.isbn,
          cover: rest.cover,
        }
        let book = s.books.find((b) => b.isbn && b.isbn === meta.isbn)
        if (book)
          check(
            Object.entries(meta).every(([k, v]) => book?.[k as keyof typeof meta] === v),
            'ISBN metadata conflicts. Use Add copy.',
          )
        else {
          if (!s.categories.some((x) => x.id === meta.category)) s.categories.push({ id: meta.category })
          book = { ...meta, id: uid(), archived: false }
          s.books.push(book)
        }
        addCopy(book.id, barcode, shelf)
      }
      detail = c.type === 'add' ? c.barcode : rows.length + ' copies'
      break
    }
    case 'copy':
      addCopy(c.book, c.barcode, c.shelf)
      detail = c.barcode
      break
    case 'edit': {
      const { copy, shelf, type, ...meta } = c
      const item = s.copies.find((x) => x.id === copy)
      check(item, 'Unknown copy')
      check(
        !meta.isbn || !s.books.some((b) => b.id !== item.book && b.isbn === meta.isbn),
        'Duplicate ISBN',
      )
      if (!s.categories.some((x) => x.id === meta.category)) s.categories.push({ id: meta.category })
      Object.assign(
        s.books.find((b) => b.id === item.book)!,
        meta,
      )
      item.shelf = shelf
      detail = type + ' ' + copy
      break
    }
    case 'archive': {
      const item = s.copies.find((x) => x.id === c.copy && !x.archived)
      check(item, 'No active copy')
      check(
        !open(s, c.copy) && !queue(s, c.copy).length,
        'Return the copy and clear its queue before archiving',
      )
      item.archived = true
      if (!s.copies.some((x) => x.book === item.book && !x.archived))
        s.books.find((b) => b.id === item.book)!.archived = true
      detail = c.copy
      break
    }
    case 'member': {
      const m = s.members.find((x) => x.id === c.id)
      check(!!m === c.edit, c.edit ? 'Unknown member' : 'Membership ID already exists')
      check(!s.members.some((x) => x.email === c.email && x.id !== c.id), 'Email already in use')
      const record = { id: c.id, name: c.name, email: c.email, course: c.course, active: c.active }
      if (m) Object.assign(m, record)
      else s.members.push(record)
      detail = c.id
      break
    }
    case 'profile': {
      const m = s.members.find((m) => m.id === a.id)
      check(m, 'No member profile')
      m.name = c.name
      m.course = c.course
      detail = m.id
      break
    }
    case 'lend':
    case 'reserve': {
      check(staff || c.member === a.id, 'Cannot act for another member', 403)
      const item = s.copies.find((x) => x.id === c.copy && !x.archived)
      check(item, 'Copy unavailable')
      check(
        s.members.some((m) => m.id === c.member && m.active),
        'Select an active member',
      )
      const same = (x: { copy: string; member: string }) =>
        x.member === c.member && s.copies.some((k) => k.id === x.copy && k.book === item.book)
      check(!s.loans.some((l) => !l.returned && same(l)), 'Member already has this title')
      const first = queue(s, c.copy)[0]
      if (c.type === 'reserve') {
        check(open(s, c.copy) || first, 'Available now. Ask the librarian to issue this copy.')
        check(!s.reservations.some((h) => live(h) && same(h)), 'Already queued for this title')
        s.reservations.push({
          id: uid(),
          ticket: s.reservations.reduce((n, h) => Math.max(n, h.ticket), 0) + 1,
          member: c.member,
          copy: c.copy,
          status: 'waiting',
          expires: null,
        })
      } else {
        check(!open(s, c.copy), 'Copy already on loan')
        check(!first || first.member === c.member, 'Reserved for another reader')
        for (const h of s.reservations.filter((h) => live(h) && same(h)))
          h.status = h.copy === c.copy ? 'collected' : 'cancelled'
        s.loans.push({
          id: uid(),
          copy: c.copy,
          member: c.member,
          issued: today,
          due: day(cfg.days, Date.parse(today)),
          rate: cfg.rate,
          returned: null,
          renewals: 0,
        })
      }
      detail = c.copy + ' · ' + c.member
      break
    }
    case 'cancel': {
      const h = s.reservations.find((h) => h.id === c.id && live(h))
      check(h, 'Reservation closed')
      check(staff || h.member === a.id, 'Cannot cancel another reservation', 403)
      h.status = 'cancelled'
      detail = h.copy + ' · ' + h.member
      break
    }
    case 'renew':
    case 'return':
    case 'pay': {
      const l = s.loans.find((l) => l.id === c.id)
      check(l, 'Unknown loan')
      if (c.type === 'pay') {
        const f = s.fines.find((f) => f.loan === l.id)
        check(
          f && !s.payments.some((p) => p.fine === f.id),
          'Only unpaid, finalised fines can be settled',
        )
        s.payments.push({ id: uid(), fine: f.id, amount: f.amount, paid: today })
      } else {
        check(!l.returned, 'Already returned')
        if (c.type === 'renew') {
          check(
            !queue(s, l.copy).length &&
              !late(l, today) &&
              s.members.find((m) => m.id === l.member)?.active,
            'Renewal blocked by hold, overdue loan or inactive membership',
          )
          l.due = day(cfg.days, Date.parse(l.due))
          l.renewals++
        } else {
          l.returned = today
          const amount = late(l, today) * l.rate
          if (amount) s.fines.push({ id: l.id, loan: l.id, amount })
        }
      }
      detail = l.copy + ' · ' + l.member
      break
    }
    case 'settings':
      Object.assign(cfg, { days: c.days, pickup: c.pickup, rate: c.rate })
      detail = c.days + ' days · ₹' + c.rate + '/day'
      break
  }
  maintain(s, today)
  s.activity.push({ id: uid(), actor: a.id, action: c.type, detail, created: new Date().toISOString() })
}
export function visible(s: State, a: Actor): State {
  const reservations = s.reservations.map((h) => ({
    ...h,
    position: queue(s, h.copy).findIndex((x) => x.id === h.id) + 1,
  }))
  if (a.role === 'librarian') return { ...s, reservations }
  const mine = (x: { member: string }) => x.member === a.id
  const loans = s.loans.filter(mine),
    fines = s.fines.filter((f) => loans.some((l) => l.id === f.loan))
  // Keep occupied copy IDs for availability without exposing borrower history.
  return {
    ...s,
    loans: [
      ...loans,
      ...s.loans
        .filter((l) => !l.returned && !mine(l))
        .map((l) => ({
          id: 'busy-' + l.copy,
          copy: l.copy,
          member: '',
          issued: '',
          due: '9999-01-01',
          returned: null,
          rate: 0,
          renewals: 0,
        })),
    ],
    reservations: reservations
      .filter((h) => mine(h) || live(h))
      .map((h) => (mine(h) ? h : { ...h, member: '', id: 'held-' + h.ticket, expires: null })),
    fines,
    payments: s.payments.filter((p) => fines.some((f) => p.fine === f.id)),
    members: s.members.filter((m) => m.id === a.id),
    notifications: s.notifications.filter(mine),
    activity: [],
  }
}
