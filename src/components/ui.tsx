import clsx from 'clsx'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ETAPE_LABEL } from '../lib/rules'
import type { Etape, Plateforme } from '../lib/types'

/* ----------------------------------------------------------------- Button */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive' | 'success'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-zinc-900 text-white shadow-sm hover:bg-zinc-800 disabled:bg-zinc-300',
  secondary:
    'bg-white text-zinc-800 shadow-xs ring-1 ring-zinc-200 hover:bg-zinc-50 hover:ring-zinc-300 disabled:text-zinc-400',
  ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:text-zinc-300',
  danger: 'bg-white text-rose-700 shadow-xs ring-1 ring-rose-200 hover:bg-rose-50 disabled:text-rose-300',
  destructive: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 disabled:bg-rose-300',
  success: 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 disabled:bg-emerald-300',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-[13px] gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
}

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...props }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap',
        'transition-[transform,background-color,box-shadow,color] duration-150 ease-out',
        'active:scale-[0.97] disabled:pointer-events-none',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  )
})

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={clsx(
        'hidden h-5 min-w-5 items-center justify-center rounded-md px-1 font-sans text-[11px] font-medium sm:inline-flex',
        className ?? 'bg-white/15 text-white/80',
      )}
    >
      {children}
    </kbd>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-2xl bg-white shadow-xs ring-1 ring-zinc-200/80', className)}>{children}</section>
  )
}

export function CardHeader({
  titre,
  sousTitre,
  action,
  compte,
}: {
  titre: ReactNode
  sousTitre?: ReactNode
  action?: ReactNode
  compte?: number
}) {
  return (
    <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
          {titre}
          {compte !== undefined && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 tabular-nums">
              {compte}
            </span>
          )}
        </h2>
        {sousTitre && <p className="mt-0.5 text-[13px] text-zinc-500">{sousTitre}</p>}
      </div>
      {action}
    </header>
  )
}

export function PageHeader({ titre, sousTitre, action }: { titre: string; sousTitre?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-[28px]">{titre}</h1>
        {sousTitre && <p className="mt-1 text-sm text-zinc-500 first-letter:uppercase">{sousTitre}</p>}
      </div>
      {action}
    </div>
  )
}

/* ------------------------------------------------------------------ Étapes */

export const ETAPE_STYLE: Record<Etape, { badge: string; dot: string; actif: string }> = {
  contactee: {
    badge: 'bg-zinc-100 text-zinc-700',
    dot: 'bg-zinc-400',
    actif: 'bg-white text-zinc-900 ring-1 ring-zinc-200',
  },
  a_repondu: {
    badge: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200/70',
    dot: 'bg-sky-500',
    actif: 'bg-sky-600 text-white',
  },
  appel_prevu: {
    badge: 'bg-violet-50 text-violet-800 ring-1 ring-violet-200/70',
    dot: 'bg-violet-500',
    actif: 'bg-violet-600 text-white',
  },
  signee: {
    badge: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/70',
    dot: 'bg-emerald-500',
    actif: 'bg-emerald-600 text-white',
  },
  refusee: {
    badge: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200/70',
    dot: 'bg-rose-400',
    actif: 'bg-rose-600 text-white',
  },
}

export function EtapeBadge({ etape, className }: { etape: Etape; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        ETAPE_STYLE[etape].badge,
        className,
      )}
    >
      <span className={clsx('size-1.5 rounded-full', ETAPE_STYLE[etape].dot)} />
      {ETAPE_LABEL[etape]}
    </span>
  )
}

/* -------------------------------------------------------------- Plateformes */

export function PlateformeIcon({ plateforme, className }: { plateforme: Plateforme; className?: string }) {
  const common = {
    className: clsx('size-4 shrink-0', className),
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (plateforme) {
    case 'Instagram':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="3.8" />
          <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'TikTok':
      return (
        <svg {...common}>
          <path d="M14 3.5v11.25a3.75 3.75 0 1 1-3.75-3.75" />
          <path d="M14 3.5c.4 2.6 2.2 4.4 4.75 4.75" />
        </svg>
      )
    case 'Twitter':
      return (
        <svg {...common}>
          <path d="M4.5 4.5 19.5 19.5M19.5 4.5l-15 15" strokeWidth={2} />
        </svg>
      )
    case 'Reddit':
      return (
        <svg {...common}>
          <ellipse cx="12" cy="14.5" rx="7.5" ry="5" />
          <path d="M12 9.5 13.2 4.5l3.8.9" />
          <circle cx="18" cy="5.6" r="1.1" />
          <circle cx="9.4" cy="14" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="14.6" cy="14" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      )
  }
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={clsx('size-5 animate-spin text-zinc-400', className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function IconExterne({ className }: { className?: string }) {
  return (
    <svg
      className={clsx('size-3.5', className)}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6.5 3.5h-3v9h9v-3M9.5 2.5h4v4M13.5 2.5 7.5 8.5" />
    </svg>
  )
}

export function IconPlus({ className }: { className?: string }) {
  return (
    <svg className={clsx('size-4', className)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M8 3v10M3 8h10" />
    </svg>
  )
}

export function IconClose({ className }: { className?: string }) {
  return (
    <svg className={clsx('size-4', className)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export function IconRecherche({ className }: { className?: string }) {
  return (
    <svg className={clsx('size-4', className)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </svg>
  )
}
