'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface ChartPoint {
  day: string
  [meal: string]: string | number
}

const COLOURS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']

export default function CanteenChart({ data, meals }: { data: ChartPoint[]; meals: string[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--chart-axis)', fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--chart-axis)', fontSize: 12 }} width={36} />
        <Tooltip cursor={{ fill: 'var(--chart-cursor)' }} />
        <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
        {meals.map((meal, i) => (
          <Bar key={meal} dataKey={meal} stackId="meals" fill={COLOURS[i % COLOURS.length]} radius={i === meals.length - 1 ? [2, 2, 0, 0] : 0} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
