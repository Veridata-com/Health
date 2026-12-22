import { useEffect, useMemo, useRef, useState } from 'react';
import { fileUrl } from './api';
import type { Message } from './api';
import { Icon } from './icons';

const REMOTE = /(<img[^>]+src\s*=\s*["']?\s*https?:|url\(\s*["']?\s*https?:|background\s*=\s*["']?https?:)/i;

/**
 * An email's HTML in a sandboxed frame: no scripts, no forms, links open in a
 * new tab, and pictures from the web stay hidden (they can track opens) until
 * you ask for them. Pictures sent inside the email show at once.
 */
export function MailBody({ message }: { message: Message }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [showRemote, setShowRemote] = useState(false);
  const [height, setHeight] = useState(120);
  const html = message.html_body;
  const hasRemote = Boolean(html && REMOTE.test(html));

  const doc = useMemo(() => {
    if (!html) return '';
    const withCid = html.replace(/(["'(])cid:([^"')\s]+)/gi, (_m, q: string, cid: string) => `${q}${fileUrl(message.id, decodeURIComponent(cid), true)}`);
    const img = showRemote ? "'self' data: https:" : "'self' data:";
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${img}; style-src 'unsafe-inline'; font-src data:"><base target="_blank"><style>
      html,body{margin:0;padding:0;background:#fff;color:#2b3038;font:15px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;overflow-wrap:anywhere}
      body{padding:2px}img{max-width:100%;height:auto}table{max-width:100%}blockquote{margin:0 0 0 6px;padding-left:12px;border-left:3px solid #e3e6ea;color:#4f5560}
      a{color:#6113cb}pre{white-space:pre-wrap}
    </style></head><body>${withCid}</body></html>`;
  }, [html, showRemote, message.id]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let observer: ResizeObserver | null = null;
    const fit = () => {
      const d = el.contentDocument;
      if (!d?.documentElement) return;
      setHeight(Math.min(20000, d.documentElement.scrollHeight + 4));
      observer?.disconnect();
      observer = new ResizeObserver(() => setHeight(Math.min(20000, d.documentElement.scrollHeight + 4)));
      observer.observe(d.body);
    };
    el.addEventListener('load', fit);
    return () => {
      el.removeEventListener('load', fit);
      observer?.disconnect();
    };
  }, [doc]);

  if (!html) return <pre className="mail-text">{message.text_body || '(This email has no text.)'}</pre>;
  return (
    <div className="mail-html">
      {hasRemote && !showRemote && (
        <button className="remote-banner" onClick={() => setShowRemote(true)}>
          <Icon name="image" size={16} /> Pictures from the web are hidden so senders can't see when you open this. <u>Show pictures</u>
        </button>
      )}
      <iframe
        ref={frame}
        title={`Email: ${message.subject}`}
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        srcDoc={doc}
        style={{ height }}
      />
    </div>
  );
}
