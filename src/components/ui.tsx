import clsx from 'clsx'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ETAPE_LABEL } from '../lib/rules'
import type { Etape, Plateforme } from '../lib/types'
import { useStore } from '../store'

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
    default:
      // Plateforme ajoutée dans les Réglages : globe générique.
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5s1.1-6.1 3.5-8.5Z" />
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

/* --------------------------------------------------------------------- v2 */

export const useV2 = () => useStore((s) => s.version === '2')

const icone = (className: string | undefined, taille = 'size-4') => ({
  className: clsx(taille, 'shrink-0', className),
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
})

export function IconEtincelle({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M8 1.75 9.4 6.6l4.85 1.4L9.4 9.4 8 14.25 6.6 9.4 1.75 8 6.6 6.6 8 1.75Z" />
    </svg>
  )
}

export function IconCopier({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
      <path d="M10.5 3.5v-.25A1.75 1.75 0 0 0 8.75 1.5h-5.5A1.75 1.75 0 0 0 1.5 3.25v5.5c0 .97.78 1.75 1.75 1.75h.25" />
    </svg>
  )
}

export function IconCoche({ className }: { className?: string }) {
  return (
    <svg {...icone(className)} strokeWidth={2}>
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  )
}

export function IconRefaire({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" />
    </svg>
  )
}

export function IconSoleil({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.5v1.25M8 13.25v1.25M14.5 8h-1.25M2.75 8H1.5M12.6 3.4l-.9.9M4.3 11.7l-.9.9M12.6 12.6l-.9-.9M4.3 4.3l-.9-.9" />
    </svg>
  )
}

export function IconLune({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" />
    </svg>
  )
}

export function IconReglages({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6" />
      <circle cx="10" cy="4.5" r="1.5" />
      <circle cx="6" cy="11.5" r="1.5" />
    </svg>
  )
}

export function IconTelecharger({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M8 2v8M4.75 6.75 8 10l3.25-3.25M2.5 12.5v1h11v-1" />
    </svg>
  )
}

export function IconCadenas({ className }: { className?: string }) {
  return (
    <svg {...icone(className, 'size-3.5')}>
      <rect x="3" y="7" width="10" height="7" rx="2" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  )
}

export function IconFleche({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <path d="M13 8H3M7 4 3 8l4 4" />
    </svg>
  )
}

export function IconClavier({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <rect x="1.5" y="4" width="13" height="8.5" rx="2" />
      <path d="M4.5 7h.01M7 7h.01M9.5 7h.01M12 7h.01M5 9.75h6" />
    </svg>
  )
}

export function IconCadeau({ className }: { className?: string }) {
  return (
    <svg {...icone(className)}>
      <rect x="2" y="6" width="12" height="3" rx="1" />
      <path d="M3 9v4.5h10V9M8 6v7.5M8 6c-1.5 0-3.5-.5-3.5-2s2.5-1.5 3.5 2Zm0 0c1.5 0 3.5-.5 3.5-2S9 2.5 8 6Z" />
    </svg>
  )
}

/** État vide v2 : pictogramme discret, phrase claire, action éventuelle. */
export function EtatVide({
  icone: ic,
  titre,
  children,
  action,
  className,
}: {
  icone?: ReactNode
  titre: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col items-center px-6 py-10 text-center', className)}>
      {ic && (
        <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 ring-4 ring-zinc-50">
          {ic}
        </span>
      )}
      <p className="text-sm font-medium text-zinc-900">{titre}</p>
      {children && <p className="mt-1 max-w-[42ch] text-[13px] leading-relaxed text-zinc-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Bloc de chargement (dimensions fixes : la page ne saute pas à l'arrivée des données). */
export function Squelette({ className }: { className?: string }) {
  return <span aria-hidden className={clsx('squelette block', className)} />
}

/** Choix exclusif compact (radios natives : flèches au clavier, lecteur d'écran). */
export function Segmente<T extends string>({
  nom,
  options,
  valeur,
  onChange,
  label,
  className,
}: {
  nom: string
  options: { cle: T; label: string }[]
  valeur: T
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  return (
    <fieldset className={clsx('flex rounded-[10px] bg-zinc-100 p-0.5', className)}>
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.cle}
          className={clsx(
            'flex h-8 flex-1 items-center justify-center rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap',
            'transition-[background-color,color,box-shadow] duration-150 ease-out has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900',
            valeur === o.cle ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900',
          )}
        >
          <input
            type="radio"
            name={nom}
            value={o.cle}
            checked={valeur === o.cle}
            onChange={() => onChange(o.cle)}
            className="sr-only"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}
