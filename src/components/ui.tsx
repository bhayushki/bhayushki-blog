import { ChevronDown, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { motion } from 'motion/react'
import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { Link } from 'react-router'

import { authorById, PHOTOS } from '../data'
import { cx } from '../lib/cx'
import { initials } from '../lib/format'

// ---------------------------------------------------------------------------
// Container: the page gutter. 36px on desktop matches the reference header.
// ---------------------------------------------------------------------------
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-9', className)}>{children}</div>
}

// ---------------------------------------------------------------------------
// Button. Variants: primary (brand blue), secondary (outlined), ghost,
// inverse (white on the brand band), danger. Sizes sm 36 / md 41 / lg 48.
// `loading` shows a spinner and disables it. buttonClass() styles links.
// ---------------------------------------------------------------------------
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variants: Record<ButtonVariant, string> = {
  primary: 'btn-primary text-on-brand',
  secondary: 'bg-elevated text-ink ring-1 ring-inset ring-line-strong hover:bg-surface hover:ring-ink/25',
  ghost: 'text-ink hover:bg-surface-2',
  inverse: 'bg-white text-[#0a1f56] hover:bg-white/90',
  danger: 'bg-danger-soft text-danger ring-1 ring-inset ring-danger/25 hover:ring-danger/50',
}
const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[14px] max-sm:h-10',
  md: 'h-[41px] px-[18px] text-[15.5px]',
  lg: 'h-12 px-6 text-[16px]',
}

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cx(
    'inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap',
    'transition-[background-color,box-shadow,transform,color] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55',
    variants[variant],
    sizes[size],
    className,
  )
}

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }
>(function Button({ variant, size, className, type = 'button', loading, disabled, children, ...rest }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, size, className)} {...rest}>
      {loading && <Spinner className="size-4.5" />}
      {children}
    </button>
  )
})

// ---------------------------------------------------------------------------
// IconButton: round, 40px (the mobile tap-target minimum). Always labelled.
// `outline` adds a hairline ring (share rail); `pressed` for toggles.
// ---------------------------------------------------------------------------
export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; outline?: boolean; pressed?: boolean }
>(function IconButton({ label, className, children, outline, pressed, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        'grid size-10 shrink-0 place-items-center rounded-full text-ink transition-[background-color,color,transform] duration-200 active:scale-90 disabled:pointer-events-none disabled:opacity-45',
        outline ? 'text-ink-2 ring-1 ring-line ring-inset hover:bg-ink hover:text-bg' : 'hover:bg-surface-2',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden className={cx('size-4 animate-spin', className)} />
}

// ---------------------------------------------------------------------------
// Inputs. Input is the bare control; Field adds label, hint and error and
// wires aria-describedby / aria-invalid. Select and Checkbox share the look.
// ---------------------------------------------------------------------------
const controlBase =
  'h-12 w-full rounded-control border bg-elevated px-4 text-[15.5px] text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-200 outline-none focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_18%,transparent)] disabled:opacity-55'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input(
  { className, invalid, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(controlBase, invalid ? 'border-danger' : 'border-line-strong', className)}
      {...rest}
    />
  )
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { compact?: boolean }>(function Select(
  { className, compact, children, ...rest },
  ref,
) {
  return (
    <span className={cx('relative inline-flex', !compact && 'w-full', className)}>
      <select
        ref={ref}
        className={cx(
          'w-full cursor-pointer appearance-none rounded-control bg-elevated text-ink outline-none',
          compact
            ? 'h-10 pr-8 pl-3 text-[14px] font-semibold ring-1 ring-line ring-inset focus-visible:ring-accent'
            : cx(controlBase, 'border-line-strong pr-10'),
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className={cx('pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted', compact ? 'right-2.5' : 'right-4')} />
    </span>
  )
})

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string
  optional?: boolean
  /** Receives the ids to put on the control. */
  children: (ids: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
  className?: string
}) {
  const id = useId()
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-[14px] font-semibold text-ink">
        {label}
        {optional && <span className="text-[12.5px] font-medium text-faint">Optional</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-[13.5px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[13.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** A visual checkbox around a real (visually hidden) input. */
export function Check({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'grid size-5 shrink-0 place-items-center rounded-[6px] transition-colors duration-200',
        checked ? 'bg-brand text-on-brand' : 'ring-1 ring-line-strong ring-inset',
        className,
      )}
    >
      <svg viewBox="0 0 16 16" className={cx('size-3.5 transition-transform duration-200', checked ? 'scale-100' : 'scale-0')} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 8.5l3 3 6-7" />
      </svg>
    </span>
  )
}

export function Checkbox({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={cx('group flex cursor-pointer items-start gap-3 text-[14.5px] leading-snug text-ink-2', className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <Check checked={checked} className="mt-px peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
      <span>{children}</span>
    </label>
  )
}

// ---------------------------------------------------------------------------
// Chip: a tag or filter pill. Pass `active` for the selected state.
// ChipLink is the same pill as a link (article tags, topic lists).
// ---------------------------------------------------------------------------
const chipBase =
  'inline-flex h-9 max-sm:h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50'
const chipIdle = 'bg-elevated text-ink-2 ring-1 ring-inset ring-line hover:text-ink hover:ring-accent/60 hover:bg-surface-2'
const chipOn = 'chip-active'

export function Chip({ active, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" aria-pressed={active} className={cx(chipBase, active ? chipOn : chipIdle, className)} {...rest}>
      {children}
    </button>
  )
}

export function ChipLink({ to, children, className, tone = 'outline' }: { to: string; children: ReactNode; className?: string; tone?: 'outline' | 'soft' }) {
  return (
    <Link
      to={to}
      className={cx(
        chipBase,
        tone === 'soft' ? 'h-8 bg-surface px-3.5 text-[13.5px] text-ink-2 hover:bg-accent-soft hover:text-accent' : chipIdle,
        className,
      )}
    >
      {children}
    </Link>
  )
}

// ---------------------------------------------------------------------------
// Tabs: the underlined category tabs. The indicator slides between tabs.
// ---------------------------------------------------------------------------
export function Tabs<T extends string | null>({
  items,
  value,
  onChange,
  label,
  id,
}: {
  items: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
  label: string
  /** Unique per page, so two tab bars don't share an indicator. */
  id: string
}) {
  return (
    <div className="relative border-b border-line">
      <div role="tablist" aria-label={label} className="no-scrollbar -mx-4 flex gap-7 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {items.map((t) => {
          const on = value === t.id
          return (
            <button
              key={t.label}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => onChange(t.id)}
              className={cx(
                'relative flex min-h-11 shrink-0 items-center gap-1.5 pb-1 text-[15.5px] font-semibold whitespace-nowrap transition-colors',
                on ? 'text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {t.label}
              {t.count != null && <span className="text-[12.5px] font-medium text-faint tabular-nums">{t.count}</span>}
              {on && <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 -bottom-px h-[2px] bg-[image:var(--grad-brand)] shadow-[0_0_14px_var(--brand)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Small uppercase category label, links to the topic page. */
export function Eyebrow({ to, children, className }: { to?: string; children: ReactNode; className?: string }) {
  const cls = cx('text-[12px] font-bold tracking-[0.08em] text-accent uppercase', className)
  return to ? (
    <Link to={to} className={cx(cls, 'hit-y hover:text-accent-hover')}>
      {children}
    </Link>
  ) : (
    <span className={cls}>{children}</span>
  )
}

// ---------------------------------------------------------------------------
// Badge: small status pill. Tones: neutral, accent, tip (green), warn, solid
// (on top of imagery).
// ---------------------------------------------------------------------------
const badgeTones = {
  neutral: 'bg-surface-2 text-ink-2',
  accent: 'bg-accent-soft text-accent',
  tip: 'bg-tip-soft text-tip',
  warn: 'bg-warn-soft text-warn',
  solid: 'bg-white/95 text-[#111] shadow-card',
  brand: 'bg-[image:var(--grad-brand)] text-white',
}
export function Badge({ tone = 'neutral', children, className }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold whitespace-nowrap', badgeTones[tone], className)}>
      {children}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Avatar: photo when the author has one, otherwise tinted initials.
// ---------------------------------------------------------------------------
export function Avatar({ authorId, size = 40, className }: { authorId: string; size?: number; className?: string }) {
  const a = authorById(authorId)
  if (!a) return null
  return (
    <span
      className={cx('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-[#111]/75', className)}
      style={{ width: size, height: size, background: a.tone, fontSize: Math.round(size * 0.36) }}
      aria-hidden
    >
      {a.photo ? <img src={PHOTOS[a.photo]} alt="" className="absolute inset-0 size-full object-cover" /> : initials(a.name)}
    </span>
  )
}

export function SectionHeading({ title, action, className, as: Tag = 'h2' }: { title: string; action?: ReactNode; className?: string; as?: 'h2' | 'h3' }) {
  return (
    <div className={cx('rule-gradient flex items-end justify-between gap-4 border-b border-line pb-4', className)}>
      <Tag className="text-[24px] leading-tight font-semibold tracking-[-0.01em]">{title}</Tag>
      {action}
    </div>
  )
}

/** "View all ->" style link used beside section headings. */
export function ArrowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="group inline-flex min-h-10 items-center gap-1.5 text-[15px] font-semibold text-accent">
      {children}
      <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  )
}

// ---------------------------------------------------------------------------
// PageHeader: the title block at the top of index pages.
// ---------------------------------------------------------------------------
export function PageHeader({ eyebrow, title, intro, children, className }: { eyebrow?: ReactNode; title: ReactNode; intro?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cx('max-w-[760px]', className)}>
      {eyebrow && <div className="mb-3">{eyebrow}</div>}
      <motion.h1
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="text-lift text-[34px] leading-[1.08] font-bold tracking-[-0.025em] text-balance sm:text-[46px]"
      >
        {title}
      </motion.h1>
      {intro && <p className="mt-3 text-[17px] leading-relaxed text-muted sm:text-[18.5px]">{intro}</p>}
      {children}
    </header>
  )
}

// ---------------------------------------------------------------------------
// EmptyState: nothing to show, plus the way out.
// ---------------------------------------------------------------------------
export function EmptyState({ icon, title, children, action, className }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-card bg-surface px-6 py-14 text-center', className)}>
      {icon && <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-elevated text-muted shadow-card">{icon}</div>}
      <p className="text-[18px] font-semibold text-ink">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-[420px] text-[15px] leading-relaxed text-muted">{children}</div>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

/** Thin progress bar (reading progress, episode position). value 0..1 */
export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cx('h-1 overflow-hidden rounded-full bg-surface-2', className)}
    >
      <div className="h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out-soft" style={{ transform: `scaleX(${value})` }} />
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-[5px] bg-elevated px-1 font-sans text-[11px] font-semibold text-ink-2 ring-1 ring-line-strong">{children}</kbd>
}

// ---------------------------------------------------------------------------
// Pagination: real links (crawlable, middle-clickable) to ?page=N.
// ---------------------------------------------------------------------------
export function pageRange(page: number, count: number): (number | '…')[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1)
  const out: (number | '…')[] = [1]
  const lo = Math.max(2, page - 1)
  const hi = Math.min(count - 1, page + 1)
  if (lo > 2) out.push('…')
  for (let i = lo; i <= hi; i++) out.push(i)
  if (hi < count - 1) out.push('…')
  out.push(count)
  return out
}

export function Pagination({ page, pageCount, hrefFor, className }: { page: number; pageCount: number; hrefFor: (page: number) => string; className?: string }) {
  if (pageCount <= 1) return null
  const cell = 'inline-flex h-10 min-w-10 items-center justify-center rounded-control px-3 text-[14.5px] font-semibold tabular-nums transition-[background-color,color,transform] duration-200 active:scale-95'
  const edge = (to: number, label: string, icon: ReactNode, disabled: boolean) =>
    disabled ? (
      <span className={cx(cell, 'gap-1 text-muted opacity-60')} aria-disabled="true">
        {icon}
        <span className="max-sm:sr-only">{label}</span>
      </span>
    ) : (
      <Link to={hrefFor(to)} preventScrollReset className={cx(cell, 'gap-1 text-ink hover:bg-surface-2')} rel={label === 'Next' ? 'next' : 'prev'}>
        {icon}
        <span className="max-sm:sr-only">{label}</span>
      </Link>
    )
  return (
    <nav aria-label="Pagination" className={cx('flex items-center justify-center gap-1 border-t border-line pt-6', className)}>
      {edge(page - 1, 'Previous', <ChevronLeft className="size-4" />, page <= 1)}
      <ul className="flex items-center gap-1">
        {pageRange(page, pageCount).map((n, i) =>
          n === '…' ? (
            <li key={`gap${i}`} className="px-1 text-faint" aria-hidden>
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                to={hrefFor(n)}
                preventScrollReset
                aria-current={n === page ? 'page' : undefined}
                aria-label={`Page ${n}`}
                className={cx(cell, n === page ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-surface-2')}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ul>
      {edge(page + 1, 'Next', <ChevronRight className="size-4" />, page >= pageCount)}
    </nav>
  )
}
