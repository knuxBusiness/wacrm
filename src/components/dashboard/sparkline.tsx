'use client'

import { useId } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'

const STROKE_COLORS = {
  violet: 'var(--primary)',
  emerald: '#10b981',
  amber: '#f59e0b',
} as const

export function Sparkline({
  values,
  color = 'violet',
}: {
  values: (number | null)[]
  color?: keyof typeof STROKE_COLORS
}) {
  const gradId = useId()
  const stroke = STROKE_COLORS[color]
  const data = values.map((v, i) => ({ i, v }))
  const hasData = values.some((v) => v != null && v > 0)
  return (
    <div className="h-9 w-full" aria-hidden>
      {hasData ? (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 3, right: 2, bottom: 0, left: 2 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity={0.22} />
                <stop offset="100%" stopColor={stroke} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <YAxis hide domain={['dataMin', 'dataMax']} />
            <Area
              type="monotone"
              dataKey="v"
              stroke={stroke}
              strokeWidth={2}
              fill={`url(#${gradId})`}
              connectNulls
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="mt-6 h-px w-full bg-border" />
      )}
    </div>
  )
}
