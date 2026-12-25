'use client'

import { useState, type ComponentType } from 'react'
import { Activity, BarChart3, Calendar, MessageSquare, Send } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { BarChart } from '@/components/tremor/bar-chart'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  bucketDate,
  busiestBucket,
  busiestHours,
  type DashboardOverview,
} from '@/lib/dashboard/overview'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'
import { Skeleton } from './skeleton'

type View = 'time' | 'hours'

export function MessageVolumeCard({ data }: { data: DashboardOverview | null }) {
  const t = useTranslations('Dashboard.overview.volume')
  const format = useFormatter()
  const [view, setView] = useState<View>('time')

  const hourLabel = (hour: number) =>
    format.dateTime(new Date(2000, 0, 1, hour), { hour: 'numeric' })

  const incomingLabel = t('incoming')
  const outgoingLabel = t('outgoing')
  const averageLabel = t('averageIncoming')

  const series = data?.volume.series ?? []
  const byHour = data?.unit === 'hour'
  const totalIn = series.reduce((sum, p) => sum + p.incoming, 0)
  const totalOut = series.reduce((sum, p) => sum + p.outgoing, 0)
  const busiest = busiestBucket(series)
  const peakHours = busiestHours(data?.volume.hourly ?? [])
  const days = data?.days ?? 1

  const timeData = series.map((p) => {
    const d = bucketDate(p.t)
    return {
      label: byHour
        ? hourLabel(d.getHours())
        : format.dateTime(d, days <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }),
      [incomingLabel]: p.incoming,
      [outgoingLabel]: p.outgoing,
    }
  })

  const hoursData = (data?.volume.hourly ?? []).map((count, hour) => ({
    label: hourLabel(hour),
    [averageLabel]: Math.round((count / days) * 10) / 10,
  }))

  const busiestLabel = busiest
    ? byHour
      ? hourLabel(bucketDate(busiest.t).getHours())
      : format.dateTime(bucketDate(busiest.t), { weekday: 'short', day: 'numeric', month: 'short' })
    : t('none')

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <BarChart3 className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{view === 'time' ? t('description') : t('hoursDescription')}</CardDescription>
          </div>
        </div>
        <CardAction>
          <Tabs value={view} onValueChange={(v) => setView(v as View)}>
            <TabsList>
              <TabsTrigger
                value="time"
                className="px-2.5 text-xs data-active:bg-primary data-active:text-primary-foreground dark:data-active:bg-primary dark:data-active:text-primary-foreground"
              >
                {byHour ? t('byHour') : t('byDay')}
              </TabsTrigger>
              <TabsTrigger
                value="hours"
                className="px-2.5 text-xs data-active:bg-primary data-active:text-primary-foreground dark:data-active:bg-primary dark:data-active:text-primary-foreground"
              >
                {t('busiestHours')}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {!data ? (
          <Skeleton className="h-[260px] w-full" />
        ) : totalIn + totalOut === 0 ? (
          <EmptyState icon={MessageSquare} title={t('empty')} hint={t('emptyHint')} className="flex-1" />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-5">
              {view === 'time' ? (
                <>
                  <Stat
                    icon={MessageSquare}
                    tone="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                    label={incomingLabel}
                    value={format.number(totalIn)}
                  />
                  <Stat
                    icon={Send}
                    tone="bg-primary-soft text-primary"
                    label={outgoingLabel}
                    value={format.number(totalOut)}
                  />
                  <Stat
                    icon={Activity}
                    tone="bg-cyan-500/12 text-cyan-600 dark:text-cyan-400"
                    label={byHour ? t('perHour') : t('perDay')}
                    value={format.number(totalIn / Math.max(1, series.length), { maximumFractionDigits: 0 })}
                  />
                  <Stat
                    icon={Calendar}
                    tone="bg-violet-500/12 text-violet-600 dark:text-violet-400"
                    label={byHour ? t('busiestHour') : t('busiestDay')}
                    value={busiestLabel}
                  />
                </>
              ) : (
                <>
                  <Stat
                    icon={Activity}
                    tone="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                    label={t('peakHour')}
                    value={peakHours[0] != null ? hourLabel(peakHours[0]) : t('none')}
                  />
                  <Stat
                    icon={ClockIconFallback}
                    tone="bg-primary-soft text-primary"
                    label={t('secondPeak')}
                    value={peakHours[1] != null ? hourLabel(peakHours[1]) : t('none')}
                  />
                </>
              )}
            </dl>
            {view === 'time' ? (
              <BarChart
                className="min-h-[240px] flex-1"
                data={timeData}
                index="label"
                categories={[incomingLabel, outgoingLabel]}
                colors={['emerald', 'violet']}
                type="stacked"
                yAxisWidth={36}
                legendPosition="right"
                valueFormatter={(v) => format.number(v)}
              />
            ) : (
              <BarChart
                className="min-h-[240px] flex-1"
                data={hoursData}
                index="label"
                categories={[averageLabel]}
                colors={['emerald']}
                yAxisWidth={36}
                showLegend={false}
                valueFormatter={(v) => format.number(v, { maximumFractionDigits: 1 })}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

const ClockIconFallback = Calendar

function Stat({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>
  tone: string
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-muted/45 px-3 py-2">
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tone)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div>
        <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
        <dd className="text-sm font-bold text-foreground tabular-nums">{value}</dd>
      </div>
    </div>
  )
}
