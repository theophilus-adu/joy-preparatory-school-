'use client'

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatGHS } from '@/lib/utils'

type Row = Record<string, string | number | null>

const BLUE = 'var(--chart-1)'
const CYAN = 'var(--chart-2)'
const PEACH = 'var(--chart-3)'
const GRID = 'var(--chart-grid)'
const AXIS = { fontSize: 11, fill: 'var(--chart-axis)', fontWeight: 500 }
const SERIES_COLOR: Record<string, string> = {
  Attendance: BLUE, Collected: BLUE, Outstanding: PEACH, Boys: BLUE, Girls: CYAN,
  Fees: BLUE, Expenses: PEACH, Average: CYAN,
}

function ChartTooltip({ active, payload, label, unit = '' }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-ink-200 bg-surface px-3 py-2 text-xs text-ink-950 shadow-card">
      <p className="mb-1 font-semibold text-ink-950">{label}</p>
      {payload.map((p) => {
        const swatch = SERIES_COLOR[p.name] ?? (p.color?.startsWith('url(') ? CYAN : p.color)
        return (
          <p key={p.name} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: swatch }} />
            <span className="text-ink-600">{p.name}:</span>
            <span className="font-semibold tabular-nums">
              {p.value}
              {unit}
            </span>
          </p>
        )
      })}
    </div>
  )
}

export function AttendanceTrendChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ left: 0, right: 16, top: 12 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={AXIS} dy={6} />
        <YAxis domain={[80, 100]} tickLine={false} axisLine={false} tick={AXIS} unit="%" width={46} />
        <Tooltip content={<ChartTooltip unit="%" />} cursor={{ stroke: 'var(--chart-cursor-line)', strokeDasharray: '3 3' }} />
        <Area type="monotone" dataKey="Attendance" stroke={BLUE} strokeWidth={2.5} fill={BLUE} fillOpacity={0.1} dot={{ r: 2.5, fill: 'var(--chart-dot)', stroke: BLUE, strokeWidth: 1.5 }} activeDot={{ r: 5, fill: BLUE, stroke: 'var(--chart-dot)', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function FeesChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: 0, right: 12, top: 12 }} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
        <YAxis tickLine={false} axisLine={false} tick={AXIS} width={52} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
        <Tooltip content={<ChartTooltip />} formatter={(v: number) => formatGHS(v)} cursor={{ fill: 'var(--chart-cursor)' }} />
        <Bar dataKey="Collected" fill={BLUE} radius={[6, 6, 0, 0]} />
        <Bar dataKey="Outstanding" fill={PEACH} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function EnrolmentChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: 0, right: 12, top: 12 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS} width={32} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--chart-cursor)' }} />
        <Bar dataKey="Boys" stackId="a" fill={BLUE} />
        <Bar dataKey="Girls" stackId="a" fill={CYAN} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function PerformanceChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ ...AXIS, fontSize: 10 }} interval={0} dy={6} />
        <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={AXIS} width={32} />
        <Tooltip content={<ChartTooltip unit="%" />} cursor={{ fill: 'var(--chart-cursor)' }} />
        <Bar dataKey="Average" fill={CYAN} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
