export type Decision = 'promote' | 'repeat'

export interface Flag {
  kind: string
  detail: string
}

export interface Pupil {
  studentId: string
  name: string
  indexNumber: string
  average: number | null
  position: number | null
  classSize: number | null
  flags: Flag[]
  decision: Decision | null
  note: string | null
  decidedBy: string | null
}

export interface SectionRow {
  sectionId: string
  name: string
  className: string
  nextClass: string | null
  isFinal: boolean
  formTeacher: string | null
  formTeacherId: string | null
  pupils: Pupil[]
  total: number
  answered: number
  repeat: number
}

export interface Overview {
  year: { id: string; name: string }
  term: string | null
  role: string
  canRecommend: boolean
  canRun: boolean
  hasHeadteacher: boolean
  completed: { promoted: number; repeated: number; graduated: number }
  sections: SectionRow[]
}

export function suggestsRepeat(pupil: Pupil) {
  return pupil.flags.find((f) => f.kind === 'repeat_risk')
}
