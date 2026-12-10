import { AlertTriangle, Check, Copy, Download, Info, Lightbulb, Play } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'

import { slugify, type Block } from '../data'
import { cx } from '../lib/cx'
import { Cover } from './Cover'

/** **bold**, *italic*, `code` and [text](href) inside block text. */
export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = []
  const re = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\[(.+?)\]\((.+?)\)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    if (m[1]) parts.push(
      <strong key={m.index}>
        <em>{m[1]}</em>
      </strong>,
    )
    else if (m[2]) parts.push(<strong key={m.index}>{m[2]}</strong>)
    else if (m[3]) parts.push(<em key={m.index}>{m[3]}</em>)
    else if (m[4]) parts.push(<code key={m.index}>{m[4]}</code>)
    else parts.push(
      <a key={m.index} href={m[6]} target="_blank" rel="noreferrer">
        {m[5]}
      </a>,
    )
    last = re.lastIndex
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts.map((p, i) => (typeof p === 'string' ? <Fragment key={`t${i}`}>{p}</Fragment> : p))}</>
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-body space-y-6">
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  )
}

function BlockView({ block: b }: { block: Block }) {
  switch (b.type) {
    case 'p':
      return (
        <p>
          <Inline text={b.text} />
        </p>
      )
    case 'h2':
      return (
        <h2 id={slugify(b.text)} className="!mt-12 scroll-mt-28 text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-ink sm:text-[30px]">
          {b.text}
        </h2>
      )
    case 'h3':
      return (
        <h3 id={slugify(b.text)} className="!mt-9 scroll-mt-28 text-[21px] leading-[1.3] font-bold tracking-[-0.01em] text-ink">
          {b.text}
        </h3>
      )
    case 'quote':
      return (
        <figure className="!my-10 border-l-[3px] border-accent pl-6 sm:pl-8">
          <blockquote className="text-[23px] leading-[1.42] font-semibold tracking-[-0.015em] text-ink sm:text-[26px]">“{b.text}”</blockquote>
          {b.cite && <figcaption className="mt-3 text-[14.5px] text-muted">— {b.cite}</figcaption>}
        </figure>
      )
    case 'image':
      return (
        <figure className="group !my-10">
          {'src' in b.cover ? (
            <img src={b.cover.src} alt={b.cover.alt} loading="lazy" decoding="async" className="block h-auto w-full rounded-media" />
          ) : (
            <Cover cover={b.cover} rounded="rounded-media" className="aspect-[16/9]" />
          )}
          {b.caption && <figcaption className="mt-3 text-[14px] leading-relaxed text-muted">{b.caption}</figcaption>}
        </figure>
      )
    case 'audio':
      return (
        <figure className="!my-10">
          {/\.(mp3|m4a|ogg|wav|aac)(\?|$)/i.test(b.src) ? <audio controls preload="metadata" src={b.src} className="w-full" /> : (
            <a href={b.src} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2.5 rounded-control bg-accent-soft px-4 text-[15px] font-semibold text-accent transition-colors hover:bg-accent hover:text-on-brand">
              <Play className="size-4" /> Listen
            </a>
          )}
          {b.caption && <figcaption className="mt-3 text-[14px] leading-relaxed text-muted">{b.caption}</figcaption>}
        </figure>
      )
    case 'file':
      return (
        <p className="!my-6">
          <a href={b.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2.5 rounded-control bg-surface px-4 text-[15px] font-semibold text-ink ring-1 ring-line ring-inset transition-colors hover:bg-accent-soft hover:text-accent">
            <Download className="size-4 shrink-0" /> {b.name || 'Download PDF'}
          </a>
        </p>
      )
    case 'code':
      return <CodeBlock lang={b.lang} filename={b.filename} code={b.code} />
    case 'callout':
      return <Callout tone={b.tone} title={b.title} text={b.text} />
    case 'list': {
      const Tag = b.ordered ? 'ol' : 'ul'
      return (
        <Tag className="space-y-3">
          {b.items.map((item, i) => (
            <li key={i} className="flex gap-3.5 text-[18px] leading-[1.65] text-prose">
              {b.ordered ? (
                <span className="mt-[3px] grid size-[26px] shrink-0 place-items-center rounded-full bg-accent-soft text-[13.5px] font-bold text-accent">{i + 1}</span>
              ) : (
                <span className="mt-[12px] size-[7px] shrink-0 rounded-full bg-accent" />
              )}
              <span>
                <Inline text={item} />
              </span>
            </li>
          ))}
        </Tag>
      )
    }
    case 'stat':
      return (
        <div className="!my-9 grid grid-cols-1 overflow-hidden rounded-card ring-1 ring-line sm:grid-cols-3">
          {b.items.map((s, i) => (
            <div key={i} className={cx('px-6 py-5', i > 0 && 'border-line max-sm:border-t sm:border-l')}>
              <div className="text-[34px] leading-none font-extrabold tracking-[-0.03em] text-accent">{s.value}</div>
              <div className="mt-2 text-[14px] leading-snug text-muted">{s.label}</div>
            </div>
          ))}
        </div>
      )
  }
}

const tones = {
  info: { icon: Info, wrap: 'bg-accent-soft ring-accent/15', icon_: 'text-accent' },
  tip: { icon: Lightbulb, wrap: 'bg-tip-soft ring-tip/15', icon_: 'text-tip' },
  warning: { icon: AlertTriangle, wrap: 'bg-warn-soft ring-warn/15', icon_: 'text-warn' },
}

export function Callout({ tone, title, text }: { tone: keyof typeof tones; title: string; text: string }) {
  const t = tones[tone]
  const Icon = t.icon
  return (
    <aside className={cx('!my-9 flex gap-4 rounded-card px-5 py-4.5 ring-1 ring-inset sm:px-6', t.wrap)}>
      <Icon className={cx('mt-0.5 size-5 shrink-0', t.icon_)} />
      <div>
        <p className="!text-[16px] !leading-snug font-bold !text-ink">{title}</p>
        <p className="mt-1 !text-[16px] !leading-[1.6]">
          <Inline text={text} />
        </p>
      </div>
    </aside>
  )
}

export function CodeBlock({ lang, filename, code }: { lang: string; filename?: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <div className="!my-9 overflow-hidden rounded-card bg-code text-[#e6e8ee] shadow-card">
      <div className="flex h-12 items-center justify-between border-b border-white/8 px-4">
        <div className="flex items-center gap-3 text-[13px]">
          <span className="flex gap-1.5">
            <i className="size-2.5 rounded-full bg-white/15" />
            <i className="size-2.5 rounded-full bg-white/15" />
            <i className="size-2.5 rounded-full bg-white/15" />
          </span>
          <span className="font-mono text-white/60">{filename ?? lang}</span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="-mr-2 inline-flex h-10 items-center gap-1.5 rounded-[6px] px-3 text-[12.5px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white active:scale-95"
        >
          {copied ? <Check className="size-3.5 text-[#7ee2b8]" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre tabIndex={0} aria-label={`${filename ?? lang} code`} className="overflow-x-auto p-5 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset font-mono text-[13.5px] leading-[1.7]">
        <code>{highlight(code)}</code>
      </pre>
    </div>
  )
}

// A tiny highlighter: strings, comments, keywords and numbers. Enough for
// short snippets without shipping a syntax-highlighting library.
const KEYWORDS = /^(const|let|var|function|return|type|export|import|from|if|else|for|new|async|await|interface)$/
function highlight(src: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\/\*[\s\S]*?\*\/|\/\/.*)|(`(?:[^`\\]|\\.)*`|'[^']*'|"[^"]*")|(\b\d+(?:\.\d+)?(?:px|%|x|M)?\b|#[0-9a-fA-F]{3,8}\b)|(\b[A-Za-z_]+\b)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index))
    const [tok] = m
    const k = m.index
    if (m[1]) out.push(<span key={k} className="text-[#8e96aa] italic">{tok}</span>)
    else if (m[2]) out.push(<span key={k} className="text-[#9be3a8]">{tok}</span>)
    else if (m[3]) out.push(<span key={k} className="text-[#f7b267]">{tok}</span>)
    else if (KEYWORDS.test(tok)) out.push(<span key={k} className="text-[#7cb6ff]">{tok}</span>)
    else out.push(tok)
    last = re.lastIndex
  }
  if (last < src.length) out.push(src.slice(last))
  return out
}
