'use client'

import Link from 'next/link'
import { useState, type ComponentType, type ReactNode } from 'react'
import { AlertTriangle, ChevronRight, Clock, MessageSquare, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { DashboardOverview } from '@/lib/dashboard/overview'
import { minutesBetween } from '@/lib/dashboard/overview'
import { cn } from '@/lib/utils'
import { FailedMessagesDialog } from './failed-messages-dialog'
import { Skeleton } from './skeleton'
import { useFormatDuration } from './use-format-duration'

type Palette = 'violet' | 'amber' | 'emerald' | 'rose'

const CARD_TONE: Record<Palette, { card: string; icon: string }> = {
  violet: {
    card: 'border-violet-200/75 bg-violet-50/75 hover:bg-violet-50 dark:border-violet-800/40 dark:bg-violet-950/25 dark:hover:bg-violet-950/40',
    icon: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
  },
  amber: {
    card: 'border-amber-200/75 bg-amber-50/75 hover:bg-amber-50 dark:border-amber-800/40 dark:bg-amber-950/25 dark:hover:bg-amber-950/40',
    icon: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
  emerald: {
    card: 'border-emerald-200/75 bg-emerald-50/75 hover:bg-emerald-50 dark:border-emerald-800/40 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/40',
    icon: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  },
  rose: {
    card: 'border-rose-200/75 bg-rose-50/75 hover:bg-rose-50 dark:border-rose-800/40 dark:bg-rose-950/25 dark:hover:bg-rose-950/40',
    icon: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  },
}

const TILE_BASE =
  'group flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left shadow-[0_1px_2px_0_rgb(15_23_42/0.03)] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

function TileBody({
  icon: Icon,
  palette,
  value,
  label,
  meta,
}: {
  icon: ComponentType<{ className?: string }>
  palette: Palette
  value: number
  label: string
  meta: ReactNode
}) {
  return (
    <>
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', CARD_TONE[palette].icon)}>
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl leading-none font-bold text-foreground tabular-nums">{value}</span>
        <span className="mt-1 block truncate text-[13px] font-semibold text-foreground/90">{label}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{meta}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground/80 transition-transform group-hover:translate-x-0.5" />
    </>
  )
}

export function AttentionRow({
  data,
  now,
  onlineCount,
}: {
  data: DashboardOverview | null
  now: number
  onlineCount: number
}) {
  const t = useTranslations('Dashboard.overview.attention')
  const formatDuration = useFormatDuration()
  const [failedOpen, setFailedOpen] = useState(false)

  if (!data) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[82px] rounded-2xl" />
        ))}
      </div>
    )
  }

  const a = data.attention
  const oldest = a.oldestWaitingSince ? formatDuration(minutesBetween(a.oldestWaitingSince, now)) : null

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Link href="/inbox?filter=waiting" className={cn(TILE_BASE, CARD_TONE.violet.card)}>
        <TileBody
          icon={MessageSquare}
          palette="violet"
          value={a.waiting}
          label={t('waiting')}
          meta={
            oldest
              ? t('waitingMeta', { wait: oldest, count: a.waitingOverTarget })
              : t('waitingNone')
          }
        />
      </Link>
      <Link href="/inbox?filter=unassigned" className={cn(TILE_BASE, CARD_TONE.amber.card)}>
        <TileBody
          icon={UserPlus}
          palette="amber"
          value={a.unassigned}
          label={t('unassigned')}
          meta={t('onlineNow', { count: onlineCount })}
        />
      </Link>
      <Link href="/inbox?filter=expiring" className={cn(TILE_BASE, CARD_TONE.emerald.card)}>
        <TileBody
          icon={Clock}
          palette="emerald"
          value={a.windowsClosing}
          label={t('closing')}
          meta={t('closingMeta')}
        />
      </Link>
      <button type="button" className={cn(TILE_BASE, CARD_TONE.rose.card)} onClick={() => setFailedOpen(true)}>
        <TileBody
          icon={AlertTriangle}
          palette="rose"
          value={a.failed}
          label={t('failed')}
          meta={t('failedMeta')}
        />
      </button>
      <FailedMessagesDialog
        open={failedOpen}
        onOpenChange={setFailedOpen}
        messages={a.failedMessages}
        total={a.failed}
      />
    </div>
  )
}
