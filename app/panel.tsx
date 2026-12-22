import { useEffect, useRef, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useDesk, bookOf, Title, type Dialog } from './ui'
import { LoanTable } from './views'
import { status, queue } from '../lib/model'
export function Panel({ dialog }: { dialog: Dialog }) {
  const { type, copy, member } = dialog,
    { state: s, run, show, busy, error } = useDesk()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const book = copy ? bookOf(s, copy.id) : undefined
  const names: Record<string, string> = {
    member: member ? 'Edit member' : 'Add member',
    lend: 'Issue book',
    add: 'Add book',
    edit: 'Edit book',
    copy: 'Add copy',
    reserve: 'Reserve copy',
    history: 'Loan history',
    details: 'Book details',
  }
  const choices = s.copies.filter(
    (c) =>
      (['Issued', 'Overdue', 'Reserved'].includes(status(s, c)) && type === 'reserve') ||
      (['Available', 'Reserved'].includes(status(s, c)) && type === 'lend'),
  )
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    if (
      await run({
        ...fields,
        type,
        book: book?.id,
        active: fields.active === 'yes',
        edit: !!member,
        ...(type === 'edit' ? { copy: copy!.id } : {}),
      })
    )
      show(null)
  }
  const selected = copy?.id
  return (
    <dialog
      ref={ref}
      className={type === 'history' ? 'wide' : ''}
      onCancel={() => show(null)}
      aria-label={names[type]}
    >
      <div className="row mb-5">
        <h2>{names[type]}</h2>
        <button aria-label="Close" onClick={() => show(null)}>
          <X />
        </button>
      </div>
      {type === 'history' ? (
        <>
          <h3>{member!.name}</h3>
          <LoanTable
            loans={s.loans
              .filter((l) => l.member === member!.id)
              .sort((a, b) => b.issued.localeCompare(a.issued))}
          />
        </>
      ) : type === 'details' ? (
        <>
          <Title book={book!} />
          <dl>
            {Object.entries({
              ISBN: book!.isbn,
              Category: book!.category,
              Genre: book!.genre,
              Publisher: book!.publisher,
              Year: book!.year,
              Barcode: copy!.id,
              Shelf: copy!.shelf,
              Status: status(s, copy!),
              'Copies in collection': s.copies.filter((c) => c.book === book!.id && !c.archived).length,
            }).map(([k, v]) => (
              <div className="row my-4" key={k}>
                <dt>{k}</dt>
                <dd>{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          {type === 'member' ? (
            <>
              <label>
                Membership ID
                <input
                  name="id"
                  required
                  readOnly={!!member}
                  defaultValue={member?.id}
                  pattern="[a-zA-Z0-9_\-]+"
                  maxLength={45}
                />
              </label>
              <label>
                Student name
                <input name="name" required defaultValue={member?.name} />
              </label>
              <label>
                Email
                <input type="email" name="email" required defaultValue={member?.email} />
              </label>
              <label>
                Course or department
                <input name="course" required defaultValue={member?.course} />
              </label>
              <label>
                Membership
                <select name="active" defaultValue={member && !member.active ? 'no' : 'yes'}>
                  <option value="yes">Active</option>
                  <option value="no">Inactive</option>
                </select>
              </label>
            </>
          ) : ['lend', 'reserve'].includes(type) ? (
            <>
              <label>
                Book copy
                <select name="copy" required defaultValue={selected || ''}>
                  <option value="">Select barcode and title</option>
                  {choices.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.id} · {bookOf(s, c.id).title}
                      {queue(s, c.id).length ? ' · Next ' + queue(s, c.id)[0].member : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Member
                <select name="member" required defaultValue="">
                  <option value="">Choose an active member</option>
                  {s.members
                    .filter((m) => m.active)
                    .map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.id} · {m.name}
                      </option>
                    ))}
                </select>
              </label>
              <p>
                {type === 'lend'
                  ? s.settings[0].days + ' days · ₹' + s.settings[0].rate + ' per late day'
                  : 'Queue order follows reservation time. Ready copies are held for ' +
                    s.settings[0].pickup +
                    ' days.'}
              </p>
            </>
          ) : (
            <>
              {type === 'copy' ? (
                <Title book={book!} />
              ) : (
                <>
                  {type === 'edit' && (
                    <p>Title details apply to all copies. Shelf applies to {copy!.id} only.</p>
                  )}
                  <label>
                    Title
                    <input name="title" required defaultValue={book?.title} />
                  </label>
                  <label>
                    Author
                    <input name="author" required defaultValue={book?.author} />
                  </label>
                  <div className="pair">
                    <label>
                      ISBN (optional)
                      <input
                        name="isbn"
                        pattern="([0-9]{9}[0-9X]|[0-9]{13})"
                        title="10 or 13 characters without hyphens"
                        defaultValue={book?.isbn}
                      />
                    </label>
                    <label>
                      Publication year
                      <input
                        name="year"
                        type="number"
                        min="1000"
                        max={new Date().getFullYear() + 1}
                        required
                        defaultValue={book?.year}
                      />
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      Category
                      <input name="category" required list="categories" defaultValue={book?.category} />
                      <datalist id="categories">
                        {s.categories.map((x) => (
                          <option key={x.id}>{x.id}</option>
                        ))}
                      </datalist>
                    </label>
                    <label>
                      Genre (optional)
                      <input name="genre" defaultValue={book?.genre} />
                    </label>
                  </div>
                  <label>
                    Publisher (optional)
                    <input name="publisher" defaultValue={book?.publisher} />
                  </label>
                  <label>
                    Cover URL (optional)
                    <input
                      type="url"
                      name="cover"
                      placeholder="https://"
                      pattern="https://.*"
                      defaultValue={book?.cover}
                    />
                  </label>
                </>
              )}
              <div className="pair">
                {type !== 'edit' && (
                  <label>
                    Barcode
                    <input name="barcode" required maxLength={45} pattern="[a-zA-Z0-9_\-]+" />
                  </label>
                )}
                <label>
                  Shelf
                  <input name="shelf" required defaultValue={copy?.shelf} />
                </label>
              </div>
              {type === 'edit' && !copy!.archived && (
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    if (
                      confirm('Archive this copy and retain its history?') &&
                      (await run({ type: 'archive', copy: selected }))
                    )
                      show(null)
                  }}
                >
                  Archive copy
                </button>
              )}
            </>
          )}
          {error && (
            <p className="danger" role="alert">
              {error}
            </p>
          )}
          <div className="row">
            <button type="button" onClick={() => show(null)}>
              Cancel
            </button>
            <button disabled={busy} className="primary">
              {type === 'edit' || member ? 'Save changes' : names[type]}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
