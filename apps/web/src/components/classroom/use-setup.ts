'use client'

import { useMemo } from 'react'
import { useApi } from '@/lib/use-api'
import type { ClassOut, CurrentTerm, HouseOut, SectionOut, SubjectOut, TermOut } from './types'

export function useSetup() {
  const classes = useApi<ClassOut[]>('/setup/classes')
  const sections = useApi<SectionOut[]>('/setup/sections')
  const terms = useApi<TermOut[]>('/setup/terms')
  const subjects = useApi<SubjectOut[]>('/setup/subjects')
  const current = useApi<CurrentTerm>('/setup/current')
  const houses = useApi<HouseOut[]>('/setup/houses')

  const classMap = useMemo(() => new Map((classes.data ?? []).map((c) => [c.id, c])), [classes.data])
  const sectionMap = useMemo(() => new Map((sections.data ?? []).map((s) => [s.id, s])), [sections.data])
  const termMap = useMemo(() => new Map((terms.data ?? []).map((t) => [t.id, t])), [terms.data])
  const subjectMap = useMemo(() => new Map((subjects.data ?? []).map((s) => [s.id, s])), [subjects.data])

  return {
    classes: classes.data ?? [],
    sections: sections.data ?? [],
    terms: terms.data ?? [],
    subjects: subjects.data ?? [],
    houses: houses.data ?? [],
    current: current.data,
    classMap,
    sectionMap,
    termMap,
    subjectMap,
    loading: classes.loading || sections.loading || terms.loading || subjects.loading || current.loading,
    error: classes.error || sections.error || terms.error || subjects.error || current.error,
    reload: () => {
      void classes.reload()
      void sections.reload()
      void terms.reload()
      void subjects.reload()
      void current.reload()
      void houses.reload()
    },
  }
}

export function useStaffList(enabled: boolean) {
  return useApi<import('./types').StaffOut[]>(enabled ? '/hr/staff' : null)
}
