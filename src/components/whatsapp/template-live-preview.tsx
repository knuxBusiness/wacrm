'use client';

import { useState } from 'react';
import {
  CheckCheck,
  Copy,
  CornerUpLeft,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Moon,
  Phone,
  Smartphone,
  Sun,
} from 'lucide-react';
import {
  parseWhatsAppInlineFormatting,
  resolveMediaBasename,
  splitTemplatePreviewTokens,
  type FormattedSegment,
} from '@/lib/whatsapp/template-preview';
import { cn } from '@/lib/utils';
import type { TemplateButton } from '@/types';

export interface WhatsAppTemplateLivePreviewProps {
  name?: string;
  category?: string;
  language?: string;
  headerType?: 'none' | 'text' | 'image' | 'video' | 'document' | null;
  headerText?: string | null;
  headerMediaUrl?: string | null;
  headerSamples?: readonly string[];
  bodyText?: string | null;
  bodySamples?: readonly string[];
  footerText?: string | null;
  buttons?: readonly TemplateButton[] | null;
  emptyBodyHint?: string;
  className?: string;
}

function FormattedSpan({ segment }: { segment: FormattedSegment }) {
  switch (segment.style) {
    case 'bold':
      return <strong className="font-semibold">{segment.text}</strong>;
    case 'italic':
      return <em className="italic">{segment.text}</em>;
    case 'strike':
      return <del className="line-through opacity-80">{segment.text}</del>;
    case 'code':
      return (
        <code className="rounded bg-black/8 px-1 py-0.5 font-mono text-[11.5px] dark:bg-white/10">
          {segment.text}
        </code>
      );
    default:
      return <>{segment.text}</>;
  }
}

function PreviewRichText({
  text,
  samples,
  darkPhone,
  bold,
}: {
  text: string;
  samples: readonly string[];
  darkPhone: boolean;
  bold?: boolean;
}) {
  const tokens = splitTemplatePreviewTokens(text, samples);

  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.kind === 'variable') {
          if (tok.filled) {
            return (
              <span
                key={i}
                className={cn(
                  'rounded px-1 py-0.2 font-medium',
                  darkPhone
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-violet-500/12 text-violet-700',
                )}
              >
                {tok.resolved}
              </span>
            );
          }
          return (
            <span
              key={i}
              className={cn(
                'rounded border border-dashed px-1 py-0.2 font-mono text-[11.5px]',
                darkPhone
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-amber-500/50 bg-amber-50 text-amber-800',
              )}
            >
              {tok.raw}
            </span>
          );
        }

        const segments = parseWhatsAppInlineFormatting(tok.value);
        return (
          <span key={i} className={bold ? 'font-semibold' : undefined}>
            {segments.map((seg, j) => (
              <FormattedSpan key={j} segment={seg} />
            ))}
          </span>
        );
      })}
    </>
  );
}

function ButtonIcon({ type }: { type: TemplateButton['type'] }) {
  switch (type) {
    case 'QUICK_REPLY':
      return <CornerUpLeft className="size-3.5 shrink-0" aria-hidden />;
    case 'URL':
      return <ExternalLink className="size-3.5 shrink-0" aria-hidden />;
    case 'PHONE_NUMBER':
      return <Phone className="size-3.5 shrink-0" aria-hidden />;
    case 'COPY_CODE':
      return <Copy className="size-3.5 shrink-0" aria-hidden />;
  }
}

export function WhatsAppTemplateLivePreview({
  name,
  category,
  language,
  headerType = 'none',
  headerText,
  headerMediaUrl,
  headerSamples = [],
  bodyText,
  bodySamples = [],
  footerText,
  buttons,
  emptyBodyHint = 'Your message body will appear here as you type…',
  className,
}: WhatsAppTemplateLivePreviewProps) {
  const [darkPhone, setDarkPhone] = useState(false);
  const [brokenImageUrl, setBrokenImageUrl] = useState<string | null>(null);

  const normalizedHeaderType = headerType ?? 'none';
  const trimmedMediaUrl = headerMediaUrl?.trim() || '';
  const imageBroken = Boolean(trimmedMediaUrl && brokenImageUrl === trimmedMediaUrl);
  const activeButtons = (buttons ?? []).filter(
    (b) => b.text.trim().length > 0 || b.type === 'COPY_CODE',
  );

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm',
        className,
      )}
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/40 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Smartphone className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="truncate text-xs font-semibold text-foreground">
            Live Preview
          </span>
          {category && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-medium text-primary">
              {category}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDarkPhone((d) => !d)}
          title={darkPhone ? 'Switch preview to light' : 'Switch preview to dark'}
          aria-label={darkPhone ? 'Switch preview to light' : 'Switch preview to dark'}
          className="inline-flex size-7 items-center justify-center rounded-lg border border-border/70 bg-card text-muted-foreground transition-colors hover:text-foreground"
        >
          {darkPhone ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
        </button>
      </div>

      {/* WhatsApp phone screen */}
      <div
        className={cn(
          'flex flex-col',
          darkPhone ? 'bg-[#0b141a]' : 'bg-[#efeae2]',
        )}
      >
        {/* WhatsApp chat top bar */}
        <div
          className={cn(
            'flex items-center gap-2.5 px-3 py-2.5 text-white',
            darkPhone ? 'bg-[#202c33]' : 'bg-[#075e54]',
          )}
        >
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-white">
            WA
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold leading-tight">
              {name?.trim() || 'whatsapp_template'}
            </p>
            <p className="truncate text-[10px] text-white/75">
              Business Account{language ? ` · ${language}` : ''}
            </p>
          </div>
        </div>

        {/* Chat wallpaper + bubble */}
        <div className="relative flex min-h-[260px] flex-col justify-between bg-[url('/inbox-doodle.svg')] bg-repeat p-3.5">
          <div className="mb-3 self-center">
            <span
              className={cn(
                'rounded-lg px-2.5 py-0.5 text-[10px] font-medium shadow-2xs',
                darkPhone
                  ? 'bg-[#182229]/90 text-slate-300'
                  : 'bg-white/90 text-slate-600',
              )}
            >
              Today
            </span>
          </div>

          {/* Template message card */}
          <div
            className={cn(
              'w-full max-w-[92%] overflow-hidden rounded-xl rounded-tl-xs shadow-sm',
              darkPhone
                ? 'bg-[#202c33] text-slate-100'
                : 'bg-white text-slate-900',
            )}
          >
            {/* Header */}
            {normalizedHeaderType === 'image' && (
              <div
                className={cn(
                  'relative flex h-36 w-full items-center justify-center overflow-hidden',
                  darkPhone ? 'bg-[#182229]' : 'bg-slate-100',
                )}
              >
                {trimmedMediaUrl && !imageBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trimmedMediaUrl}
                    alt="Template header"
                    onError={() => setBrokenImageUrl(trimmedMediaUrl)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-muted-foreground">
                    <ImageIcon className="size-7 opacity-60" />
                    <span className="text-[11px]">Image header</span>
                  </div>
                )}
              </div>
            )}

            {normalizedHeaderType === 'video' && (
              <div
                className={cn(
                  'relative flex h-36 w-full items-center justify-center overflow-hidden',
                  darkPhone ? 'bg-[#182229]' : 'bg-slate-900/90',
                )}
              >
                {trimmedMediaUrl ? (
                  <video
                    src={trimmedMediaUrl}
                    controls
                    muted
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-300">
                    <Film className="size-7 opacity-75" />
                    <span className="text-[11px]">Video header</span>
                  </div>
                )}
              </div>
            )}

            {normalizedHeaderType === 'document' && (
              <div
                className={cn(
                  'm-2 mb-0 flex items-center gap-2.5 rounded-lg p-2.5',
                  darkPhone ? 'bg-[#182229]' : 'bg-slate-100',
                )}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-rose-500/15 text-rose-500">
                  <FileText className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">
                  {resolveMediaBasename(trimmedMediaUrl)}
                </span>
              </div>
            )}

            <div className="space-y-1.5 px-3 py-2.5">
              {normalizedHeaderType === 'text' && headerText?.trim() && (
                <p className="text-[13.5px] leading-snug font-semibold break-words">
                  <PreviewRichText
                    text={headerText}
                    samples={headerSamples}
                    darkPhone={darkPhone}
                    bold
                  />
                </p>
              )}

              {/* Body */}
              {bodyText?.trim() ? (
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                  <PreviewRichText
                    text={bodyText}
                    samples={bodySamples}
                    darkPhone={darkPhone}
                  />
                </p>
              ) : (
                <p
                  className={cn(
                    'text-xs italic',
                    darkPhone ? 'text-slate-400' : 'text-slate-400',
                  )}
                >
                  {emptyBodyHint}
                </p>
              )}

              {/* Footer + timestamp */}
              <div className="flex items-end justify-between gap-2 pt-0.5">
                {footerText?.trim() ? (
                  <p
                    className={cn(
                      'text-[11px] leading-snug break-words',
                      darkPhone ? 'text-slate-400' : 'text-slate-500',
                    )}
                  >
                    {footerText}
                  </p>
                ) : (
                  <span />
                )}
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 text-[10px] tabular-nums',
                    darkPhone ? 'text-slate-400' : 'text-slate-400',
                  )}
                >
                  12:34
                  <CheckCheck className="size-3 text-sky-500" aria-hidden />
                </span>
              </div>
            </div>

            {/* Interactive Buttons */}
            {activeButtons.length > 0 && (
              <div
                className={cn(
                  'divide-y border-t',
                  darkPhone
                    ? 'divide-white/10 border-white/10'
                    : 'divide-slate-100 border-slate-100',
                )}
              >
                {activeButtons.map((btn, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'flex items-center justify-center gap-1.5 px-3 py-2 text-center text-xs font-medium',
                      darkPhone ? 'text-[#53bdeb]' : 'text-[#027eb5]',
                    )}
                  >
                    <ButtonIcon type={btn.type} />
                    <span className="truncate">
                      {btn.text.trim() ||
                        (btn.type === 'COPY_CODE' ? 'Copy offer code' : 'Button')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-2" />
        </div>
      </div>
    </div>
  );
}
