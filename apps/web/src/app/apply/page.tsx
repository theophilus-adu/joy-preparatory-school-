'use client'

import axios from 'axios'
import { ArrowLeft, CheckCircle2, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Wordmark } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge, Button, ErrorNote, Field, Spinner, Tabs } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { isGhanaPhone, STATUS_LABEL, STATUS_TONE, type ApplicationStatus } from '@/components/admissions/shared'

interface PublicClass {
  id: number
  name: string
}

interface Tracking {
  tracking_number: string
  applicant: string
  class_applied: string
  status: ApplicationStatus
}

interface PublicSchool {
  name: string
  phone: string | null
  email: string | null
}

const EMPTY = {
  first_name: '',
  other_names: '',
  last_name: '',
  gender: '',
  date_of_birth: '',
  class_applied_id: '',
  guardian_name: '',
  guardian_phone: '',
  guardian_email: '',
  address: '',
  previous_school: '',
  medical_notes: '',
}

type Form = typeof EMPTY
type Errors = Partial<Record<keyof Form, string>>

function today() {
  return new Date().toISOString().slice(0, 10)
}

function yearsAgo(years: number) {
  const d = new Date()
  d.setFullYear(d.getFullYear() - years)
  return d.toISOString().slice(0, 10)
}

function validate(form: Form): Errors {
  const errors: Errors = {}
  if (!form.first_name.trim()) errors.first_name = 'Required'
  if (!form.last_name.trim()) errors.last_name = 'Required'
  if (!form.gender) errors.gender = 'Choose one'
  if (!form.date_of_birth) errors.date_of_birth = 'Required'
  else if (form.date_of_birth >= today()) errors.date_of_birth = 'Must be in the past'
  else if (form.date_of_birth < yearsAgo(25)) errors.date_of_birth = 'Check the date'
  if (!form.class_applied_id) errors.class_applied_id = 'Choose a class'
  if (form.guardian_name.trim().length < 2) errors.guardian_name = 'Required'
  if (!isGhanaPhone(form.guardian_phone)) errors.guardian_phone = 'Enter a 10-digit phone number'
  if (form.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardian_email.trim())) errors.guardian_email = 'Not a valid email'
  return errors
}

function failureMessage(error: unknown) {
  if (axios.isAxiosError(error) && error.response?.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  return errorMessage(error)
}

function Apply({ classes, onDone }: { classes: PublicClass[]; onDone: (t: Tracking) => void }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState('')

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFailure('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return
    setSubmitting(true)
    try {
      const response = await apiClient.post<Tracking>('/public/admissions', {
        first_name: form.first_name.trim(),
        other_names: form.other_names.trim() || null,
        last_name: form.last_name.trim(),
        gender: form.gender,
        date_of_birth: form.date_of_birth,
        class_applied_id: Number(form.class_applied_id),
        guardian_name: form.guardian_name.trim(),
        guardian_phone: form.guardian_phone.replace(/[\s-]/g, ''),
        guardian_email: form.guardian_email.trim() || null,
        address: form.address.trim() || null,
        previous_school: form.previous_school.trim() || null,
        medical_notes: form.medical_notes.trim() || null,
      })
      onDone(response.data)
    } catch (error) {
      setFailure(failureMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {failure && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {failure}
        </div>
      )}
      <fieldset className="space-y-4">
        <legend className="mb-1 text-[15px] font-semibold text-ink-950">Child</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" error={errors.first_name}>
            <input className="input" maxLength={100} autoComplete="off" value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="Last name" error={errors.last_name}>
            <input className="input" maxLength={100} autoComplete="off" value={form.last_name} onChange={set('last_name')} />
          </Field>
        </div>
        <Field label="Other names" optional>
          <input className="input" maxLength={100} autoComplete="off" value={form.other_names} onChange={set('other_names')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Gender" error={errors.gender}>
            <select className="input" value={form.gender} onChange={set('gender')}>
              <option value="">Choose…</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
          <Field label="Date of birth" error={errors.date_of_birth}>
            <input type="date" className="input" min={yearsAgo(25)} max={today()} value={form.date_of_birth} onChange={set('date_of_birth')} />
          </Field>
          <Field label="Class applying for" error={errors.class_applied_id}>
            <select className="input" value={form.class_applied_id} onChange={set('class_applied_id')}>
              <option value="">Choose…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Previous school" optional>
          <input className="input" maxLength={200} value={form.previous_school} onChange={set('previous_school')} />
        </Field>
        <Field label="Medical notes" optional>
          <textarea className="input min-h-20" maxLength={2000} value={form.medical_notes} onChange={set('medical_notes')} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4 border-t border-ink-200 pt-6">
        <legend className="mb-1 text-[15px] font-semibold text-ink-950">Parent or guardian</legend>
        <Field label="Full name" error={errors.guardian_name}>
          <input className="input" maxLength={200} autoComplete="name" value={form.guardian_name} onChange={set('guardian_name')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone number" error={errors.guardian_phone}>
            <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="0244 000 000" value={form.guardian_phone} onChange={set('guardian_phone')} />
          </Field>
          <Field label="Email" optional error={errors.guardian_email}>
            <input className="input" type="email" maxLength={255} autoComplete="email" value={form.guardian_email} onChange={set('guardian_email')} />
          </Field>
        </div>
        <Field label="Home address" optional>
          <textarea className="input min-h-20" maxLength={1000} autoComplete="street-address" value={form.address} onChange={set('address')} />
        </Field>
      </fieldset>

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting}>
        {submitting ? (
          <>
            <Spinner className="h-4 w-4" /> Sending…
          </>
        ) : (
          'Submit application'
        )}
      </Button>
    </form>
  )
}

function Track({ initial }: { initial?: string }) {
  const [number, setNumber] = useState(initial ?? '')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Tracking | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setResult(null)
    if (!number.trim()) return setError('Enter the tracking number.')
    if (!isGhanaPhone(phone)) return setError('Enter the 10-digit phone number used on the application.')
    setBusy(true)
    try {
      const response = await apiClient.get<Tracking>('/public/admissions/track', {
        params: { tracking_number: number.trim(), phone: phone.replace(/[\s-]/g, '') },
      })
      setResult(response.data)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) setError('No application matches those details.')
      else setError(failureMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Tracking number">
          <input className="input font-mono uppercase" placeholder="APP-2026-00001" autoCapitalize="characters" value={number} onChange={(e) => setNumber(e.target.value)} />
        </Field>
        <Field label="Phone number">
          <input className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" />} Check
        </Button>
      </form>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      {result && (
        <div className="rounded-lg border border-ink-200 bg-ink-50 px-4 py-4" role="status">
          <p className="font-semibold text-ink-950">{result.applicant}</p>
          <p className="mt-0.5 text-sm text-ink-500">{result.class_applied} · <span className="font-mono">{result.tracking_number}</span></p>
          <div className="mt-3">
            <Badge tone={STATUS_TONE[result.status]}>{STATUS_LABEL[result.status]}</Badge>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ApplyPage() {
  const [tab, setTab] = useState<'apply' | 'track'>('apply')
  const [classes, setClasses] = useState<PublicClass[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [school, setSchool] = useState<PublicSchool | null>(null)
  const [loadError, setLoadError] = useState('')
  const [done, setDone] = useState<Tracking | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoadError('')
    Promise.all([apiClient.get<PublicClass[]>('/public/classes'), apiClient.get<PublicSchool>('/public/school')])
      .then(([c, s]) => {
        if (cancelled) return
        setClasses(c.data)
        setSchool(s.data)
      })
      .catch((e) => !cancelled && setLoadError(errorMessage(e)))
    return () => {
      cancelled = true
    }
  }, [attempt])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('track')) setTab('track')
  }, [])

  const tabs = useMemo(
    () => [
      { key: 'apply' as const, label: 'Apply' },
      { key: 'track' as const, label: 'Track an application' },
    ],
    [],
  )

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-5">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[13px] font-medium text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 pb-16">
        <h1 className="text-3xl font-semibold text-ink-950">Admission</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-600">
          Fill in the form and the school office will phone you on the number you give. It takes about three minutes.
        </p>

        <div className="mt-6 rounded-2xl border border-ink-200 bg-surface shadow-card">
          {done ? (
            <div className="space-y-5 p-6 sm:p-8" role="status">
              <CheckCircle2 className="h-9 w-9 text-emerald-600" />
              <div>
                <h2 className="text-xl font-semibold text-ink-950">Application received</h2>
                <p className="mt-1 text-sm text-ink-500">{done.applicant} · {done.class_applied}</p>
              </div>
              <div className="rounded-lg border border-ink-200 bg-ink-50 px-4 py-3">
                <p className="text-sm text-ink-500">Tracking number</p>
                <p className="font-mono text-xl font-semibold text-ink-950" data-testid="tracking-number">{done.tracking_number}</p>
              </div>
              <p className="text-sm leading-relaxed text-ink-600">
                Keep this number. With the phone number you gave, it lets you check the progress of the application at any time. The school office will contact you about the next step.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => { setDone(null); setTab('track') }}>Track this application</Button>
                <Button variant="ghost" onClick={() => setDone(null)}>Apply for another child</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="px-5 pt-2 sm:px-8">
                <Tabs value={tab} onChange={setTab} tabs={tabs} label="Admission" />
              </div>
              <div className="p-5 sm:p-8">
                {loadError ? (
                  <ErrorNote message={loadError} onRetry={() => setAttempt((n) => n + 1)} />
                ) : tab === 'apply' ? (
                  classes === null ? (
                    <div className="flex justify-center py-10"><Spinner /></div>
                  ) : classes.length === 0 ? (
                    <p className="py-8 text-center text-sm text-ink-600">
                      Online admission is not open yet. Please {school?.phone ? `phone the school on ${school.phone}` : 'visit the school office'}.
                    </p>
                  ) : (
                    <Apply classes={classes} onDone={setDone} />
                  )
                ) : (
                  <Track />
                )}
              </div>
            </>
          )}
        </div>

        {school && (school.phone || school.email) && (
          <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-500">
            <span>Questions? Contact the school office.</span>
            {school.phone && <a className="link whitespace-nowrap" href={`tel:${school.phone.replace(/\s/g, '')}`}>{school.phone}</a>}
            {school.email && <a className="link" href={`mailto:${school.email}`}>{school.email}</a>}
          </p>
        )}
      </main>
    </div>
  )
}
