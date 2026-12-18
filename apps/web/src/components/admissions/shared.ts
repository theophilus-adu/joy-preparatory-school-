export type ApplicationStatus = 'submitted' | 'under_review' | 'interview' | 'accepted' | 'rejected' | 'enrolled'

export interface Application {
  id: number
  tracking_number: string
  first_name: string
  last_name: string
  other_names: string | null
  gender: 'male' | 'female'
  date_of_birth: string
  class_applied_id: number
  guardian_name: string
  guardian_phone: string
  guardian_email: string | null
  address: string | null
  previous_school: string | null
  medical_notes: string | null
  status: ApplicationStatus
  notes: string | null
  student_id: number | null
}

export interface EnrollResult {
  student_id: number
  index_number: string
  new_parent_logins: { phone: string; temporary_password: string }[]
}

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Not successful',
  enrolled: 'Enrolled',
}

export const STATUS_TONE: Record<ApplicationStatus, 'gray' | 'amber' | 'blue' | 'green' | 'red' | 'dark'> = {
  submitted: 'gray',
  under_review: 'amber',
  interview: 'blue',
  accepted: 'green',
  rejected: 'red',
  enrolled: 'dark',
}

export const NEXT_STATUS: Record<ApplicationStatus, ApplicationStatus[]> = {
  submitted: ['under_review', 'rejected'],
  under_review: ['interview', 'accepted', 'rejected'],
  interview: ['accepted', 'rejected'],
  accepted: ['rejected'],
  rejected: ['under_review'],
  enrolled: [],
}

export const NEXT_LABEL: Record<ApplicationStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Start review',
  interview: 'Invite to interview',
  accepted: 'Accept',
  rejected: 'Decline',
  enrolled: 'Enrolled',
}

export function localPhone(value: string) {
  return value.startsWith('+233') ? `0${value.slice(4)}` : value
}

export function isGhanaPhone(value: string) {
  const digits = value.replace(/[\s-]/g, '')
  return /^0\d{9}$/.test(digits) || /^\+233\d{9}$/.test(digits) || /^233\d{9}$/.test(digits)
}

export function fullName(a: Pick<Application, 'first_name' | 'other_names' | 'last_name'>) {
  return [a.first_name, a.other_names, a.last_name].filter(Boolean).join(' ')
}
