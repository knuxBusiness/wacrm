'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check, Gauge, MessageSquare } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import type { PhoneHealth } from '@/lib/whatsapp/phone-health'
import { cn } from '@/lib/utils'

const DOT_CLASS = {
  GREEN: 'bg-status-good',
  YELLOW: 'bg-status-warning',
  RED: 'bg-status-critical',
  UNKNOWN: 'bg-muted-foreground/60',
} as const

export function WhatsAppHealthChip() {
  const t = useTranslations('Dashboard.overview.health')
  const tOverview = useTranslations('Settings.overview')
  const format = useFormatter()
  const [health, setHealth] = useState<PhoneHealth | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/whatsapp/health')
      .then((res) => (res.ok ? (res.json() as Promise<PhoneHealth>) : null))
      .then((body) => {
        if (!cancelled && body) setHealth(body)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (!health) return null

  const limit =
    health.limit?.kind === 'unlimited'
      ? t('unlimited')
      : health.limit
        ? t('perDay', { count: format.number(health.limit.perDay, { notation: 'compact' }) })
        : null

  const dot =
    health.state === 'connected'
      ? DOT_CLASS[health.quality]
      : health.state === 'disconnected'
        ? DOT_CLASS.RED
        : DOT_CLASS.UNKNOWN

  if (health.state !== 'connected') {
    const label = health.state === 'disconnected' ? t('disconnected') : t('unavailable')
    return (
      <Link
        href="/settings?tab=whatsapp"
        title={t('title')}
        className="inline-flex h-8 max-w-full items-center gap-2 rounded-full border border-border/80 bg-card px-3 text-xs text-muted-foreground shadow-2xs transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className={cn('size-2 shrink-0 rounded-full', dot)} aria-hidden />
        <span className="truncate font-medium">{label}</span>
      </Link>
    )
  }

  return (
    <Link
      href="/settings?tab=whatsapp"
      title={t('title')}
      className="inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl border border-border/80 bg-card px-3 py-1.5 text-xs text-foreground shadow-2xs transition-colors hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:rounded-full"
    >
      <span className="inline-flex items-center gap-2 font-medium tabular-nums">
        <span className={cn('size-2 shrink-0 rounded-full', dot)} aria-hidden />
        <span className="truncate">{health.displayPhoneNumber}</span>
      </span>

      <span className="h-3.5 w-px bg-border" aria-hidden />

      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Gauge className="size-3.5 text-muted-foreground/80" aria-hidden />
        <span>{t(`quality.${health.quality}`)}</span>
      </span>

      {limit && (
        <>
          <span className="h-3.5 w-px bg-border" aria-hidden />
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <MessageSquare className="size-3.5 text-muted-foreground/80" aria-hidden />
            <span>{limit}</span>
          </span>
        </>
      )}

      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
        <Check className="size-3" aria-hidden />
        {tOverview('connected')}
      </span>
    </Link>
  )
}
