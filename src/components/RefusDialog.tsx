import clsx from 'clsx'
import { useState, type FormEvent } from 'react'
import { libelleMotif } from '../lib/reglages'
import type { Creator, Motif } from '../lib/types'
import { useRegles, useStore } from '../store'
import { Modal } from './Modal'
import { Button, IconClose, useV2 } from './ui'

export function RefusDialog() {
  const id = useStore((s) => s.refusPour)
  const creator = useStore((s) => (s.refusPour ? s.creators[s.refusPour] : undefined))
  const demanderRefus = useStore((s) => s.demanderRefus)
  const fermer = () => demanderRefus(null)
  return (
    <Modal open={Boolean(id && creator)} onClose={fermer} label="Motif d’arrêt">
      {creator && <RefusForm creator={creator} onDone={fermer} />}
    </Modal>
  )
}

function RefusForm({ creator, onDone }: { creator: Creator; onDone: () => void }) {
  const changerEtape = useStore((s) => s.changerEtape)
  const modifier = useStore((s) => s.modifier)
  const { motifs: listeMotifs, max_relances: maxRelances } = useRegles()
  const v2 = useV2()
  const dejaRefusee = creator.etape === 'refusee'
  // Motif actuel retiré des Réglages entre-temps : on le garde proposé.
  const motifs =
    dejaRefusee && creator.motif_arret && !listeMotifs.some((m) => m.cle === creator.motif_arret)
      ? [...listeMotifs, { cle: creator.motif_arret, label: libelleMotif(creator.motif_arret, listeMotifs) }]
      : listeMotifs

  const parDefaut: Motif | null = dejaRefusee
    ? creator.motif_arret
    : creator.etape === 'contactee'
      ? 'pas_de_reponse'
      : null
  const [motif, setMotif] = useState<Motif | null>(parDefaut)
  const [detail, setDetail] = useState(creator.motif_detail ?? '')
  const [erreur, setErreur] = useState<string | null>(null)

  function valider(e?: FormEvent) {
    e?.preventDefault()
    if (!motif) return setErreur('Choisis un motif.')
    if (motif === 'autre' && !detail.trim()) return setErreur('Précise le motif « Autre ».')
    if (dejaRefusee) void modifier(creator.id, { motif_arret: motif, motif_detail: detail.trim() || null })
    else void changerEtape(creator.id, 'refusee', motif, detail)
    onDone()
  }

  return (
    <form
      onSubmit={valider}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement
        if (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'text') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(9, motifs.length)) {
          e.preventDefault()
          setMotif(motifs[n - 1].cle)
          setErreur(null)
        }
      }}
      className="p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">
            {dejaRefusee ? 'Modifier le motif d’arrêt' : 'Passer en refusée'}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            {creator.nom || `@${creator.pseudo}`}
            {creator.etape === 'contactee' && creator.nb_relances >= maxRelances && ` · ${v2 ? creator.nb_relances : maxRelances} relances sans réponse`}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDone} aria-label="Fermer" className="-mt-1 -mr-2">
          <IconClose />
        </Button>
      </div>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-zinc-700">Motif d’arrêt</legend>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {motifs.map(({ cle: m, label }, i) => (
            <label
              key={m}
              className={clsx(
                'flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm ring-1 transition-[background-color,box-shadow] duration-150 ease-out',
                motif === m ? 'bg-zinc-900 text-white ring-zinc-900' : 'bg-white ring-zinc-200 hover:bg-zinc-50',
              )}
            >
              <input
                type="radio"
                name="motif"
                value={m}
                checked={motif === m}
                onChange={() => {
                  setMotif(m)
                  setErreur(null)
                }}
                data-autofocus={(motif ? motif === m : i === 0) || undefined}
                className="sr-only"
              />
              <span
                className={clsx(
                  'flex size-5 items-center justify-center rounded text-[11px] font-medium tabular-nums',
                  motif === m ? 'bg-white/20' : 'bg-zinc-100 text-zinc-500',
                )}
              >
                {i < 9 ? i + 1 : ''}
              </span>
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="mb-1.5 block text-[13px] font-medium text-zinc-700">
          Précision {motif === 'autre' ? '' : <span className="font-normal text-zinc-400">(facultatif)</span>}
        </span>
        <input
          type="text"
          value={detail}
          onChange={(e) => {
            setDetail(e.target.value)
            setErreur(null)
          }}
          placeholder={motif === 'autre' ? 'Quel motif ?' : 'Ex. « recontacter en juin »'}
          className="h-10 w-full rounded-lg border-0 bg-white px-3 text-base ring-1 ring-zinc-200 placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm"
        />
      </label>

      {erreur && <p className="mt-3 text-sm text-rose-700">{erreur}</p>}

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" variant="destructive">
          {dejaRefusee ? 'Enregistrer' : 'Passer en refusée'}
        </Button>
      </div>
    </form>
  )
}
