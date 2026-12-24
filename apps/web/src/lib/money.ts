import type { AppData, Invoice } from './types'
import { invoiceBalance, invoicePaid, isThisYear, round2 } from './utils'

const sum = (values: number[]) => round2(values.reduce((total, value) => total + value, 0))

const pupilsIn = (invoices: Invoice[]) => new Set(invoices.map((i) => i.studentId)).size

export function yearMoney(data: AppData) {
  const current = data.invoices.filter((i) => isThisYear(i, data.school))
  const earlier = data.invoices.filter((i) => !isThisYear(i, data.school) && invoiceBalance(i, data.payments) > 0)
  const owing = current.filter((i) => invoiceBalance(i, data.payments) > 0)
  const currentIds = new Set(current.map((i) => i.id))
  const receipts = data.payments.filter((p) => !p.voided && currentIds.has(p.invoiceId))
  const from = data.school.moneyFrom
  const expenses = data.expenses.filter((e) => !from || e.date >= from)
  const methods: Record<string, { total: number; count: number }> = {}
  for (const p of receipts) {
    const row = methods[p.method] ?? { total: 0, count: 0 }
    methods[p.method] = { total: round2(row.total + p.amount), count: row.count + 1 }
  }
  return {
    current,
    billed: sum(current.map((i) => i.amount)),
    collected: sum(current.map((i) => invoicePaid(i, data.payments))),
    outstanding: sum(owing.map((i) => invoiceBalance(i, data.payments))),
    owingPupils: pupilsIn(owing),
    earlierOwed: sum(earlier.map((i) => invoiceBalance(i, data.payments))),
    earlierPupils: pupilsIn(earlier),
    expenses: sum(expenses.map((e) => e.amount)),
    expenseCount: expenses.length,
    methods,
  }
}

export function pupilCount(n: number) {
  return `${n} pupil${n === 1 ? '' : 's'}`
}
