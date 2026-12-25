import { describe, expect, it } from 'vitest';
import {
  parseWhatsAppInlineFormatting,
  resolveMediaBasename,
  splitTemplatePreviewTokens,
} from './template-preview';

describe('splitTemplatePreviewTokens', () => {
  it('substitutes positional variables in index order', () => {
    const tokens = splitTemplatePreviewTokens('Hi {{1}}, order {{2}} is ready.', [
      'Bapun',
      '#1042',
    ]);
    expect(tokens).toEqual([
      { kind: 'text', value: 'Hi ' },
      { kind: 'variable', raw: '{{1}}', resolved: 'Bapun', filled: true },
      { kind: 'text', value: ', order ' },
      { kind: 'variable', raw: '{{2}}', resolved: '#1042', filled: true },
      { kind: 'text', value: ' is ready.' },
    ]);
  });

  it('marks missing samples as unfilled while keeping raw placeholder', () => {
    const tokens = splitTemplatePreviewTokens('Hi {{1}}, code {{2}}', ['Bapun']);
    expect(tokens).toEqual([
      { kind: 'text', value: 'Hi ' },
      { kind: 'variable', raw: '{{1}}', resolved: 'Bapun', filled: true },
      { kind: 'text', value: ', code ' },
      { kind: 'variable', raw: '{{2}}', resolved: '{{2}}', filled: false },
    ]);
  });

  it('handles named variables in sorted key order', () => {
    const tokens = splitTemplatePreviewTokens('Hi {{name}}, amount {{amount}}', [
      '$49',
      'Ada',
    ]);
    expect(tokens).toEqual([
      { kind: 'text', value: 'Hi ' },
      { kind: 'variable', raw: '{{name}}', resolved: 'Ada', filled: true },
      { kind: 'text', value: ', amount ' },
      { kind: 'variable', raw: '{{amount}}', resolved: '$49', filled: true },
    ]);
  });
});

describe('parseWhatsAppInlineFormatting', () => {
  it('parses bold, italic, strike, and monospace spans', () => {
    expect(
      parseWhatsAppInlineFormatting('Hello *world*, _nice_ ~old~ `code`!'),
    ).toEqual([
      { style: 'plain', text: 'Hello ' },
      { style: 'bold', text: 'world' },
      { style: 'plain', text: ', ' },
      { style: 'italic', text: 'nice' },
      { style: 'plain', text: ' ' },
      { style: 'strike', text: 'old' },
      { style: 'plain', text: ' ' },
      { style: 'code', text: 'code' },
      { style: 'plain', text: '!' },
    ]);
  });

  it('does not treat snake_case underscores as italics', () => {
    expect(parseWhatsAppInlineFormatting('order_confirmation_v1')).toEqual([
      { style: 'plain', text: 'order_confirmation_v1' },
    ]);
  });
});

describe('resolveMediaBasename', () => {
  it('extracts filename from URL ignoring query strings', () => {
    expect(
      resolveMediaBasename('https://cdn.example.com/files/receipt%2001.pdf?token=abc'),
    ).toBe('receipt 01.pdf');
  });

  it('falls back when URL is empty', () => {
    expect(resolveMediaBasename('')).toBe('Document.pdf');
  });
});
