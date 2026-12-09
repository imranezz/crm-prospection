import clsx from 'clsx'
import { ETAPE_LABEL, ETAPES } from '../lib/rules'
import type { Creator, Etape } from '../lib/types'
import { useStore } from '../store'
import { ETAPE_STYLE } from './ui'

function useChoisirEtape(c: Creator) {
  const changerEtape = useStore((s) => s.changerEtape)
  const demanderRefus = useStore((s) => s.demanderRefus)
  return (e: Etape) => {
    if (e === 'refusee') demanderRefus(c.id)
    else if (e !== c.etape) void changerEtape(c.id, e)
  }
}

/** Les 5 étapes côte à côte : changement en 1 clic. « Refusée » ouvre le choix du motif. */
export function EtapeControl({ creator, pleineLargeur }: { creator: Creator; pleineLargeur?: boolean }) {
  const choisir = useChoisirEtape(creator)
  return (
    <div
      role="group"
      aria-label="Changer l’étape"
      className={clsx('flex rounded-[10px] bg-zinc-100 p-0.5', pleineLargeur ? 'w-full' : 'inline-flex')}
    >
      {ETAPES.map((e) => {
        const actif = e === creator.etape
        return (
          <button
            key={e}
            type="button"
            aria-pressed={actif}
            title={actif && e !== 'refusee' ? 'Étape actuelle' : e === 'refusee' ? 'Passer en refusée (choisir le motif)' : `Passer en « ${ETAPE_LABEL[e]} »`}
            onClick={(ev) => {
              ev.stopPropagation()
              choisir(e)
            }}
            className={clsx(
              'h-7 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap',
              'transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96]',
              pleineLargeur && 'flex-1',
              actif ? clsx(ETAPE_STYLE[e].actif, 'shadow-xs') : 'text-zinc-500 hover:bg-white hover:text-zinc-900',
            )}
          >
            {ETAPE_LABEL[e]}
          </button>
        )
      })}
    </div>
  )
}

/** Version compacte (mobile) : un select natif. */
export function EtapeSelect({ creator, className }: { creator: Creator; className?: string }) {
  const choisir = useChoisirEtape(creator)
  return (
    <select
      aria-label="Changer l’étape"
      value={creator.etape}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => choisir(e.target.value as Etape)}
      className={clsx(
        'h-9 rounded-lg border-0 py-0 pr-7 pl-2.5 text-base font-medium ring-1 ring-zinc-200 sm:text-sm',
        ETAPE_STYLE[creator.etape].badge,
        className,
      )}
    >
      {ETAPES.map((e) => (
        <option key={e} value={e}>
          {ETAPE_LABEL[e]}
        </option>
      ))}
    </select>
  )
}
