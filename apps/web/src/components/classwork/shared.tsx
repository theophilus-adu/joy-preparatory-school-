'use client'

import { Paperclip } from 'lucide-react'
import { useRef } from 'react'
import { cn } from '@/lib/utils'

export const DOCUMENT_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.png', '.jpg', '.jpeg']
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp']
export const MAX_UPLOAD_MB = 10

export function checkFile(file: File, allowed: string[] = DOCUMENT_EXTENSIONS): string | null {
  const dot = file.name.lastIndexOf('.')
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : ''
  if (!allowed.includes(ext)) return `Allowed files: ${allowed.join(' ')}`
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `File is larger than ${MAX_UPLOAD_MB} MB`
  if (file.size === 0) return 'The file is empty'
  return null
}

export function FilePicker({
  file,
  onChange,
  error,
  allowed = DOCUMENT_EXTENSIONS,
  label = 'Attachment',
  onError,
}: {
  file: File | null
  onChange: (file: File | null) => void
  error?: string
  allowed?: string[]
  label?: string
  onError: (message: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div>
      <span className="label">
        {label}
        <span className="ml-1 font-normal text-ink-400">(optional)</span>
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="inline-flex items-center gap-2 rounded-md border border-ink-300 bg-field px-3 py-2 text-sm text-ink-800 hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60"
        >
          <Paperclip className="h-4 w-4" /> {file ? 'Change file' : 'Choose file'}
        </button>
        <span className={cn('min-w-0 truncate text-sm', file ? 'text-ink-950' : 'text-ink-400')}>{file?.name ?? 'No file'}</span>
        {file && (
          <button type="button" className="text-sm font-semibold text-ink-500 hover:text-ink-950" onClick={() => { onChange(null); onError(''); if (ref.current) ref.current.value = '' }}>
            Remove
          </button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        accept={allowed.join(',')}
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null
          if (!picked) return
          const problem = checkFile(picked, allowed)
          if (problem) {
            onError(problem)
            onChange(null)
            e.target.value = ''
            return
          }
          onError('')
          onChange(picked)
        }}
      />
      {error && <p role="alert" className="mt-1.5 text-[13px] font-medium text-red-700">{error}</p>}
    </div>
  )
}

export interface Homework {
  id: number
  section_id: number
  subject_id: number
  term_id: number
  teacher_id: number
  title: string
  description: string | null
  due_date: string
  max_score: number
  original_filename: string | null
  has_file: boolean
  teacher_name: string
}

export interface Submission {
  student_id: number
  name: string
  submitted: boolean
  is_late: boolean | null
  submitted_at: string | null
  text: string | null
  has_file: boolean
  score: number | null
  feedback: string | null
}

export interface Note {
  id: number
  teacher_id: number
  term_id: number
  subject_id: number
  class_id: number
  week: number | null
  title: string
  content: string | null
  original_filename: string | null
  has_file: boolean
  reviewed: boolean
  teacher_name: string
}

export interface Exam {
  id: number
  name: string
  term_id: number
  kind: 'midterm' | 'end_term' | 'mock'
  class_id: number | null
  max_score: number
  start_date: string | null
  end_date: string | null
  status: 'draft' | 'open' | 'closed'
}

export interface ExamSlot {
  id: number
  exam_id: number
  class_id: number
  subject_id: number
  exam_date: string
  start_time: string
  end_time: string
  venue: string | null
}

export const KIND_LABEL = { midterm: 'Mid-term', end_term: 'End of term', mock: 'Mock' } as const
export const EXAM_STATUS_TONE = { draft: 'gray', open: 'green', closed: 'dark' } as const
