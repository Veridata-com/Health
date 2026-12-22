/** Small text helpers for mail bodies. */

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Rough plain text from HTML, for snippets, search and quoting. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
}

export function snippetOf(text: string): string {
  return text
    .split('\n')
    .filter((l) => !l.startsWith('>'))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

/** "Re: Fwd: Hello" -> "hello", so replies find their thread. */
export function subjectKey(subject: string): string {
  return subject
    .replace(/^\s*((re|fwd?|aw|wg|sv|vs|rv|res|tr)\s*(\[\d+\])?\s*:\s*)+/i, '')
    .trim()
    .toLowerCase()
    .slice(0, 200);
}

export const isReplySubject = (subject: string) => /^\s*(re|fwd?|aw|sv|rv|res)\s*:/i.test(subject);

/** Plain text written in the inbox, as simple HTML. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export const cap = (s: string | null | undefined, max: number) => (s && s.length > max ? s.slice(0, max) : s ?? null);

export const quoteText = (text: string) =>
  text
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');
