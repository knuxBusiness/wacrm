'use client'

import { useRouter } from 'next/navigation'
import { Briefcase, Calendar, ChevronDown, Plus, Radio, UserPlus, Zap } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  OVERVIEW_RANGES,
  minutesBetween,
  needsSetup,
  type DashboardOverview,
  type OverviewRange,
} from '@/lib/dashboard/overview'
import { cn } from '@/lib/utils'
import { Skeleton } from './skeleton'
import { useFormatDuration } from './use-format-duration'
import { WhatsAppHealthChip } from './whatsapp-health-chip'

const NEW_ITEMS = [
  { key: 'newContact', href: '/contacts', icon: UserPlus },
  { key: 'newDeal', href: '/pipelines', icon: Briefcase },
  { key: 'newBroadcast', href: '/broadcasts/new', icon: Radio },
  { key: 'newAutomation', href: '/automations/new', icon: Zap },
] as const

function partOfDay(date: Date): 'morning' | 'afternoon' | 'evening' {
  const h = date.getHours()
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}

function GreetingHeading({
  greeting,
  firstName,
}: {
  greeting: string
  firstName: string | null
}) {
  if (!firstName) {
    return (
      <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
        {greeting} <span aria-hidden>👋</span>
      </h2>
    )
  }
  const idx = greeting.indexOf(firstName)
  if (idx === -1) {
    return (
      <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
        {greeting} <span aria-hidden>👋</span>
      </h2>
    )
  }
  const before = greeting.slice(0, idx)
  const after = greeting.slice(idx + firstName.length)
  return (
    <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
      {before}
      <span className="text-primary">{firstName}</span>
      {after} <span aria-hidden>👋</span>
    </h2>
  )
}

function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 240 128"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none hidden h-28 w-auto shrink-0 select-none lg:block"
    >
      <ellipse cx="145" cy="78" rx="88" ry="44" className="fill-primary/10" />
      <path d="M56 108c-14-8-22-22-20-35 9 4 19 14 23 28" fill="#10b981" fillOpacity="0.8" />
      <path d="M62 110c-4-16-2-32 7-42 6 10 7 25 1 39" fill="#059669" fillOpacity="0.7" />
      <path d="M196 112c10-10 15-24 12-36-9 5-16 15-18 29" fill="#10b981" fillOpacity="0.75" />
      <rect x="86" y="34" width="44" height="24" rx="10" className="fill-primary/20 stroke-primary/35" strokeWidth="1.2" />
      <rect x="94" y="42" width="24" height="3.5" rx="1.75" className="fill-primary/70" />
      <rect x="94" y="48.5" width="16" height="3.5" rx="1.75" className="fill-primary/45" />
      <rect x="74" y="66" width="48" height="26" rx="11" className="fill-primary stroke-primary" />
      <rect x="83" y="75" width="28" height="3.5" rx="1.75" fill="#ffffff" fillOpacity="0.9" />
      <rect x="83" y="81.5" width="18" height="3.5" rx="1.75" fill="#ffffff" fillOpacity="0.65" />
      <g transform="rotate(11 162 66)">
        <rect x="132" y="10" width="60" height="106" rx="13" fill="#1e1b4b" />
        <rect x="136" y="14" width="52" height="98" rx="10" className="fill-card" />
        <rect x="152" y="17" width="20" height="3.5" rx="1.75" fill="#cbd5e1" />
        <circle cx="162" cy="62" r="18" fill="#22c55e" />
        <path
          d="M162 50c-6.6 0-12 5.2-12 11.7 0 2.2.6 4.3 1.7 6.1L150 74l6.4-1.6c1.7.9 3.6 1.4 5.6 1.4 6.6 0 12-5.2 12-11.7S168.6 50 162 50Z"
          fill="#ffffff"
        />
      </g>
      <path d="M210 30l6-6M214 40l8-2M202 22l2-7" className="stroke-primary/55" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function OverviewHeader({
  data,
  now,
  name,
  range,
  onRangeChange,
}: {
  data: DashboardOverview | null
  now: number
  name: string | null
  range: OverviewRange
  onRangeChange: (range: OverviewRange) => void
}) {
  const t = useTranslations('Dashboard.overview.header')
  const router = useRouter()
  const formatDuration = useFormatDuration()
  const firstName = name?.trim().split(/\s+/)[0] || null

  let context: string | null = null
  if (data) {
    const a = data.attention
    if (needsSetup(data.setup)) context = t('contextSetup')
    else if (a.waiting > 0 && a.oldestWaitingSince)
      context = t('contextWaiting', {
        count: a.waiting,
        wait: formatDuration(minutesBetween(a.oldestWaitingSince, now)),
      })
    else context = t('contextClear')
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2.5">
          {data ? (
            <>
              <div>
                <GreetingHeading
                  greeting={
                    firstName
                      ? t(`greeting.${partOfDay(new Date(now))}`, { name: firstName })
                      : t(`greetingNoName.${partOfDay(new Date(now))}`)
                  }
                  firstName={firstName}
                />
                <p className="mt-1 text-sm text-muted-foreground">{context}</p>
              </div>
              <WhatsAppHealthChip />
            </>
          ) : (
            <div className="space-y-2">
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-4 w-80" />
              <Skeleton className="h-8 w-72 rounded-full" />
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t('rangeLabel')}
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'h-9 rounded-xl border-border/80 bg-card px-3 text-xs font-medium shadow-2xs',
                )}
              >
                <Calendar className="size-3.5 text-muted-foreground" aria-hidden />
                {t(`range.${range}`)}
                <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-36">
                {OVERVIEW_RANGES.map((r) => (
                  <DropdownMenuItem
                    key={r}
                    onClick={() => onRangeChange(r)}
                    className={cn(r === range && 'font-semibold text-primary')}
                  >
                    {t(`range.${r}`)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger className={cn(buttonVariants({ size: 'sm' }), 'h-9 rounded-xl px-3')}>
                <Plus aria-hidden />
                {t('new')}
                <ChevronDown className="opacity-75" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {NEW_ITEMS.map(({ key, href, icon: Icon }) => (
                  <DropdownMenuItem key={key} onClick={() => router.push(href)}>
                    <Icon aria-hidden />
                    {t(key)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <HeroIllustration />
        </div>
      </div>
    </div>
  )
}
