import { extractTemplateVariables } from './template-validators';

export type PreviewToken =
  | { kind: 'text'; value: string }
  | { kind: 'variable'; raw: string; resolved: string; filled: boolean };

export type WhatsAppFormatStyle = 'plain' | 'bold' | 'italic' | 'strike' | 'code';

export interface FormattedSegment {
  style: WhatsAppFormatStyle;
  text: string;
}

/**
 * Split template text into literal text chunks and variable tokens.
 * Filled variables carry their substituted sample value; unfilled ones
 * preserve the raw `{{1}}` / `{{name}}` token so the preview can highlight
 * what still needs a value.
 */
export function splitTemplatePreviewTokens(
  text: string,
  samples: readonly string[] = [],
): PreviewToken[] {
  if (!text) return [];
  const keys = extractTemplateVariables(text);
  const out: PreviewToken[] = [];
  const re = /\{\{([A-Za-z0-9_]+)\}\}/g;
  let lastIndex = 0;

  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      out.push({ kind: 'text', value: text.slice(lastIndex, start) });
    }
    const raw = match[0];
    const key = match[1];
    const idx = keys.indexOf(key);
    const sample = idx >= 0 ? samples[idx]?.trim() : undefined;
    if (sample) {
      out.push({ kind: 'variable', raw, resolved: sample, filled: true });
    } else {
      out.push({ kind: 'variable', raw, resolved: raw, filled: false });
    }
    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    out.push({ kind: 'text', value: text.slice(lastIndex) });
  }
  return out;
}

const FORMAT_MARKERS: Record<string, WhatsAppFormatStyle> = {
  '*': 'bold',
  _: 'italic',
  '~': 'strike',
  '`': 'code',
};

/**
 * Lightweight parser for WhatsApp inline text styles (`*bold*`, `_italic_`,
 * `~strikethrough~`, `` `monospace` ``). Leaves unmatched markers literal so
 * partial typing during live editing never eats characters.
 */
export function parseWhatsAppInlineFormatting(text: string): FormattedSegment[] {
  if (!text) return [];
  const out: FormattedSegment[] = [];
  const pattern = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    const token = match[0];
    const marker = token[0];
    const style = FORMAT_MARKERS[marker];

    // Match WhatsApp boundary rules loosely: avoid styling mid-word underscores
    // like `order_confirmation` when preceded by an alphanumeric char.
    const prevChar = start > 0 ? text[start - 1] : '';
    const nextChar = text[start + token.length] ?? '';
    if (
      marker === '_' &&
      (/[A-Za-z0-9]/.test(prevChar) || /[A-Za-z0-9]/.test(nextChar))
    ) {
      continue;
    }

    if (start > lastIndex) {
      out.push({ style: 'plain', text: text.slice(lastIndex, start) });
    }
    out.push({ style, text: token.slice(1, -1) });
    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    out.push({ style: 'plain', text: text.slice(lastIndex) });
  }
  return out;
}

/**
 * Derive a readable filename from a header media URL for document previews.
 */
export function resolveMediaBasename(url: string | null | undefined): string {
  if (!url?.trim()) return 'Document.pdf';
  try {
    const parsed = new URL(url.trim(), 'https://placeholder.local');
    const last = parsed.pathname.split('/').filter(Boolean).pop();
    if (last) return decodeURIComponent(last);
  } catch {
    // Fall through to plain path split.
  }
  const clean = url.trim().split('?')[0].split('#')[0];
  return clean.split('/').filter(Boolean).pop() || 'Document.pdf';
}
