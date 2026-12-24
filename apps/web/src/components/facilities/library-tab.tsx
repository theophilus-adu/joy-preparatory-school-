'use client'

import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, ErrorNote, Field, Modal, Segmented } from '@/components/ui'
import { useStore } from '@/lib/store'
import { call, useApi } from '@/lib/use-api'
import { formatDate, formatGHS } from '@/lib/utils'
import { blankToNull, DataBlock, Row, SearchBox, useAction, useDebounced, pupilName, PupilPicker, type Pupil, type TabProps } from './shared'

interface Book {
  id: number
  title: string
  author: string | null
  isbn: string | null
  category: string | null
  shelf: string | null
  copies_total: number
  copies_available: number
}

interface Loan {
  id: number
  book: string
  book_id: number
  borrower_type: 'student' | 'staff'
  student_id: number | null
  staff_id: number | null
  borrowed_on: string
  due_on: string
  returned_on: string | null
  fine: number
  is_overdue: boolean
}

interface StaffRow {
  id: number
  full_name: string
}

function BookDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [isbn, setIsbn] = useState('')
  const [category, setCategory] = useState('')
  const [shelf, setShelf] = useState('')
  const [copies, setCopies] = useState('1')

  const save = async () => {
    const count = Number(copies)
    if (!title.trim()) return setError('Enter the book title.')
    if (!Number.isInteger(count) || count < 1 || count > 1000) return setError('Copies must be between 1 and 1000.')
    const result = await run(
      () => call('post', '/library/books', { title: title.trim(), author: blankToNull(author), isbn: blankToNull(isbn), category: blankToNull(category), shelf: blankToNull(shelf), copies: count }),
      'Book added',
    )
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="New book"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save book'}</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Title"><input className="input" value={title} maxLength={255} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Row>
          <Field label="Author" optional><input className="input" value={author} maxLength={160} onChange={(e) => setAuthor(e.target.value)} /></Field>
          <Field label="ISBN" optional><input className="input" value={isbn} maxLength={20} onChange={(e) => setIsbn(e.target.value)} /></Field>
          <Field label="Category" optional><input className="input" value={category} maxLength={80} onChange={(e) => setCategory(e.target.value)} /></Field>
          <Field label="Shelf" optional><input className="input" value={shelf} maxLength={40} onChange={(e) => setShelf(e.target.value)} /></Field>
          <Field label="Copies"><input className="input tabular-nums" inputMode="numeric" value={copies} onChange={(e) => setCopies(e.target.value)} /></Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function CopiesDialog({ book, onClose, onSaved }: { book: Book; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [total, setTotal] = useState(String(book.copies_total))
  const onLoan = book.copies_total - book.copies_available

  const save = async () => {
    const count = Number(total)
    if (!Number.isInteger(count) || count < 0 || count > 1000) return setError('Enter a whole number from 0 to 1000.')
    if (count < onLoan) return setError(`${onLoan} copies are on loan, so the total cannot go below that.`)
    const result = await run(() => call('put', `/library/books/${book.id}/copies`, { copies_total: count }), 'Copies updated')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={book.title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Total copies" hint={`${onLoan} on loan`}>
          <input className="input tabular-nums" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} />
        </Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function IssueDialog({ book, directory, staff, onClose, onSaved }: { book: Book | null; directory: Pupil[]; staff: StaffRow[]; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const available = useApi<Book[]>('/library/books', { available_only: true })
  const [bookId, setBookId] = useState(book ? String(book.id) : '')
  const [kind, setKind] = useState<'student' | 'staff'>('student')
  const [pupil, setPupil] = useState<Pupil | null>(null)
  const [staffId, setStaffId] = useState('')
  const [days, setDays] = useState('')

  const save = async () => {
    if (!bookId) return setError('Choose a book.')
    if (kind === 'student' && !pupil) return setError('Choose the pupil.')
    if (kind === 'staff' && !staffId) return setError('Choose the staff member.')
    const length = days.trim() === '' ? null : Number(days)
    if (length !== null && (!Number.isInteger(length) || length < 1 || length > 120)) return setError('Loan days must be between 1 and 120.')
    const result = await run(
      () =>
        call('post', '/library/loans', {
          book_id: Number(bookId),
          student_id: kind === 'student' ? pupil!.id : null,
          staff_id: kind === 'staff' ? Number(staffId) : null,
          days: length,
        }),
      'Book issued',
    )
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  const options = book ? [book] : (available.data ?? [])

  return (
    <Modal
      open
      onClose={onClose}
      title="Issue a book"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Issue book'}</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Book">
          <select className="input" value={bookId} disabled={book !== null} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Choose a book…</option>
            {options.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.copies_available} left)</option>)}
          </select>
        </Field>
        {staff.length > 0 && (
          <Field label="Borrower">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'student' | 'staff')}>
              <option value="student">Pupil</option>
              <option value="staff">Staff member</option>
            </select>
          </Field>
        )}
        {kind === 'student' ? (
          <PupilPicker label="Pupil" pupils={directory} value={pupil} onChange={setPupil} />
        ) : (
          <Field label="Staff member">
            <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">Choose…</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Loan days" optional><input className="input tabular-nums" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

export function LibraryTab({ directory, onChanged }: TabProps) {
  const [view, setView] = useState<'books' | 'loans'>('books')
  const [q, setQ] = useState('')
  const debounced = useDebounced(q)
  const books = useApi<Book[]>('/library/books', { q: debounced })
  const [loanFilter, setLoanFilter] = useState<'open' | 'overdue' | 'all'>('open')
  const loans = useApi<Loan[]>('/library/loans', {
    open_only: loanFilter === 'open',
    overdue_only: loanFilter === 'overdue' || undefined,
  })
  const { user } = useStore()
  const staffList = useApi<StaffRow[]>(user?.role === 'teacher' ? null : '/hr/staff')
  const staff = useMemo(() => (staffList.error ? [] : (staffList.data ?? [])), [staffList.error, staffList.data])
  const staffById = useMemo(() => new Map(staff.map((s) => [s.id, s.full_name])), [staff])
  const [adding, setAdding] = useState(false)
  const [issuing, setIssuing] = useState<Book | 'any' | null>(null)
  const [copies, setCopies] = useState<Book | null>(null)
  const [returnError, setReturnError] = useState('')
  const { notify } = useStore()
  const { run } = useAction()

  const refresh = () => {
    void books.reload()
    void loans.reload()
    onChanged()
  }

  const giveBack = async (loan: Loan) => {
    setReturnError('')
    const result = await run<Loan>(() => call<Loan>('post', `/library/loans/${loan.id}/return`))
    if (!result.ok) return setReturnError(result.message)
    notify(result.data.fine > 0 ? `Returned. Late fine ${formatGHS(result.data.fine)}` : 'Book returned', 'info')
    refresh()
  }

  const borrower = (loan: Loan) => {
    if (loan.student_id) {
      const p = directory.byId.get(loan.student_id)
      return p ? pupilName(p) : `Pupil ${loan.student_id}`
    }
    return (loan.staff_id && staffById.get(loan.staff_id)) || 'Staff member'
  }

  return (
    <Card>
      <CardHeader
        title="Library"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented value={view} onChange={setView} options={[['books', 'Books'], ['loans', 'Loans']]} />
            {view === 'books' && <SearchBox value={q} onChange={setQ} label="Search books" />}
            {view === 'loans' && (
              <select className="input w-auto" aria-label="Loan filter" value={loanFilter} onChange={(e) => setLoanFilter(e.target.value as typeof loanFilter)}>
                <option value="open">Out now</option>
                <option value="overdue">Overdue</option>
                <option value="all">All loans</option>
              </select>
            )}
            <Button variant="secondary" onClick={() => setIssuing('any')}>Issue book</Button>
            <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> New book</Button>
          </div>
        }
      />
      {returnError && <div className="px-5 pb-3"><ErrorNote message={returnError} /></div>}
      {view === 'books' ? (
        <DataBlock
          loading={books.loading && !books.data}
          error={books.error}
          onRetry={books.reload}
          empty={(books.data ?? []).length === 0 ? { title: 'No books found', action: <Button onClick={() => setAdding(true)}>New book</Button> } : null}
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-y border-ink-200 bg-ink-50"><th className="th">Title</th><th className="th">Author</th><th className="th">Shelf</th><th className="th text-right">Available</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(books.data ?? []).map((b) => (
                  <tr key={b.id}>
                    <td className="td font-medium text-ink-950">{b.title}{b.category && <span className="ml-2 text-xs font-normal text-ink-500">{b.category}</span>}</td>
                    <td className="td">{b.author ?? '—'}</td>
                    <td className="td">{b.shelf ?? '—'}</td>
                    <td className="td text-right tabular-nums">
                      {b.copies_available} / {b.copies_total} {b.copies_available === 0 && <Badge tone="amber" className="ml-2">Out</Badge>}
                    </td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" disabled={b.copies_available < 1} onClick={() => setIssuing(b)}>Issue</Button>
                        <Button variant="ghost" size="sm" onClick={() => setCopies(b)}>Copies</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataBlock>
      ) : (
        <DataBlock
          loading={loans.loading && !loans.data}
          error={loans.error}
          onRetry={loans.reload}
          empty={(loans.data ?? []).length === 0 ? { title: 'No loans to show' } : null}
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-y border-ink-200 bg-ink-50"><th className="th">Book</th><th className="th">Borrower</th><th className="th">Due</th><th className="th">Status</th><th className="th text-right">Fine</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(loans.data ?? []).map((l) => (
                  <tr key={l.id}>
                    <td className="td font-medium text-ink-950">{l.book}</td>
                    <td className="td">{borrower(l)}</td>
                    <td className="td">{formatDate(l.due_on)}</td>
                    <td className="td">
                      {l.returned_on ? <Badge tone="green">Returned {formatDate(l.returned_on)}</Badge> : l.is_overdue ? <Badge tone="red">Overdue</Badge> : <Badge tone="blue">Out</Badge>}
                    </td>
                    <td className="td text-right tabular-nums">{l.fine > 0 ? formatGHS(l.fine) : '—'}</td>
                    <td className="td text-right">{!l.returned_on && <Button write variant="secondary" size="sm" onClick={() => giveBack(l)}>Return</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataBlock>
      )}
      {adding && <BookDialog onClose={() => setAdding(false)} onSaved={refresh} />}
      {copies && <CopiesDialog book={copies} onClose={() => setCopies(null)} onSaved={refresh} />}
      {issuing && (
        <IssueDialog book={issuing === 'any' ? null : issuing} directory={directory.pupils} staff={staff} onClose={() => setIssuing(null)} onSaved={refresh} />
      )}
    </Card>
  )
}
