import clsx from 'clsx'
import type { ReactNode } from 'react'
import { fmtAbonnes } from '../lib/format'
import type { Creator } from '../lib/types'
import { useStore } from '../store'
import { IconExterne, PlateformeIcon } from './ui'

/** Nom + pseudo + plateforme ; clic = ouvrir la fiche. */
export function CreatriceCell({ c, meta, className }: { c: Creator; meta?: ReactNode; className?: string }) {
  const ouvrirFiche = useStore((s) => s.ouvrirFiche)
  return (
    <button
      type="button"
      onClick={() => ouvrirFiche(c.id)}
      className={clsx('group flex min-w-0 items-center gap-3 text-left', className)}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 transition-colors duration-150 group-hover:bg-zinc-200/70">
        <PlateformeIcon plateforme={c.plateforme} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-zinc-900 group-hover:underline group-hover:decoration-zinc-300 group-hover:underline-offset-2">
          {c.nom || `@${c.pseudo}`}
        </span>
        <span className="block truncate text-[13px] text-zinc-500">
          {meta ?? (
            <>
              @{c.pseudo} · <span className="tabular-nums">{fmtAbonnes(c.abonnes)}</span>
            </>
          )}
        </span>
      </span>
    </button>
  )
}

export function LienProfil({ c, className }: { c: Creator; className?: string }) {
  if (!c.lien) return null
  return (
    <a
      href={c.lien}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={`Ouvrir le profil ${c.plateforme}`}
      aria-label={`Ouvrir le profil de ${c.nom || c.pseudo} sur ${c.plateforme}`}
      className={clsx(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 active:scale-[0.95]',
        className,
      )}
    >
      <IconExterne />
    </a>
  )
}
