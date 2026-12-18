export interface ClassOut {
  id: number
  name: string
  level_group: string
  rank: number
  next_class_id: number | null
}

export interface SectionOut {
  id: number
  class_id: number
  name: string
  class_teacher_id: number | null
  capacity: number
  full_name: string
}

export interface TermOut {
  id: number
  academic_year_id: number
  number: number
  name: string
  start_date: string
  end_date: string
  next_term_begins: string | null
  is_current: boolean
}

export interface YearOut {
  id: number
  name: string
  start_date: string
  end_date: string
  is_current: boolean
}

export interface SubjectOut {
  id: number
  name: string
}

export interface HouseOut {
  id: number
  name: string
  color: string | null
}

export interface StaffOut {
  id: number
  user_id: number
  staff_number: string
  full_name: string
  role: string
}

export interface CurrentTerm {
  academic_year: YearOut | null
  term: TermOut | null
}

export interface Page<T> {
  items: T[]
  total: number
  limit: number
  offset: number
}
