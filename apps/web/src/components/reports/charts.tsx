'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const GRID = 'var(--chart-grid)'
const AXIS = { fontSize: 11, fill: 'var(--chart-axis)', fontWeight: 500 }
export const SERIES_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']

export interface Series {
  key: string
  label: string
}

type Row = Record<string, string | number | null>

export interface Reference {
  value: number
  label: string
}

function threshold(reference: Reference, horizontal?: boolean) {
  const common = {
    stroke: 'var(--chart-3)',
    strokeDasharray: '4 4',
    strokeWidth: 1.5,
  } as const
  return horizontal ? <ReferenceLine key="reference" x={reference.value} {...common} /> : <ReferenceLine key="reference" y={reference.value} {...common} />
}

function Tip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean
  payload?: { name: string; value: number; color: string }[]
  label?: string
  format?: (v: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-ink-200 bg-surface px-3 py-2 text-xs text-ink-950 shadow-card">
      <p className="mb-1 font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span className="text-ink-600">{p.name}:</span>
          <span className="font-semibold tabular-nums">{format ? format(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  )
}

export function BarsChart({
  data,
  xKey,
  series,
  stacked,
  height = 280,
  format,
  axisFormat,
  horizontal,
  label,
  reference,
}: {
  data: Row[]
  xKey: string
  series: Series[]
  stacked?: boolean
  height?: number
  format?: (v: number) => string
  axisFormat?: (v: number) => string
  horizontal?: boolean
  label: string
  reference?: Reference
}) {
  return (
    <div className="px-2 pb-4" style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ left: 0, right: 12, top: 8 }}
          barCategoryGap="22%"
        >
          <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke={GRID} />
          <XAxis
            type={horizontal ? 'number' : 'category'}
            dataKey={horizontal ? undefined : xKey}
            tickLine={false}
            axisLine={false}
            tick={horizontal ? AXIS : { ...AXIS, fontSize: 10 }}
            tickFormatter={horizontal ? axisFormat : undefined}
            interval={horizontal ? undefined : 0}
            dy={horizontal ? undefined : 6}
          />
          <YAxis
            type={horizontal ? 'category' : 'number'}
            dataKey={horizontal ? xKey : undefined}
            tickLine={false}
            axisLine={false}
            tick={AXIS}
            width={horizontal ? 128 : 48}
            interval={horizontal ? 0 : undefined}
            tickFormatter={horizontal ? undefined : axisFormat}
            allowDecimals={horizontal ? undefined : false}
          />
          <Tooltip content={<Tip format={format} />} cursor={{ fill: 'var(--chart-cursor)' }} />
          {reference && threshold(reference, horizontal)}
          {series.length > 1 && <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={SERIES_COLORS[i % SERIES_COLORS.length]}
              stackId={stacked ? 'a' : undefined}
              maxBarSize={horizontal ? 20 : 56}
              radius={stacked ? undefined : horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function TrendChart({
  data,
  xKey,
  series,
  height = 260,
  format,
  axisFormat,
  domain,
  label,
  reference,
}: {
  data: Row[]
  xKey: string
  series: Series[]
  height?: number
  format?: (v: number) => string
  axisFormat?: (v: number) => string
  domain?: [number, number]
  label: string
  reference?: Reference
}) {
  if (data.length <= 6) {
    return <BarsChart data={data} xKey={xKey} series={series} height={height} format={format} axisFormat={axisFormat} label={label} reference={reference} />
  }
  return (
    <div className="px-2 pb-4" style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} tick={AXIS} minTickGap={24} dy={6} />
          <YAxis tickLine={false} axisLine={false} tick={AXIS} width={48} domain={domain} tickFormatter={axisFormat} />
          <Tooltip content={<Tip format={format} />} cursor={{ stroke: 'var(--chart-cursor-line)', strokeDasharray: '3 3' }} />
          {reference && threshold(reference)}
          {series.length > 1 && <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
              strokeWidth={2.25}
              fill={SERIES_COLORS[i % SERIES_COLORS.length]}
              fillOpacity={0.08}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
