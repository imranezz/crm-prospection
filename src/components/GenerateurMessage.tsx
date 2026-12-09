import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { copier, genererMessage, viderNotes } from '../lib/ia'
import { LIMITE_GENERATIONS_HEURE, TYPES_MESSAGE, type TypeMessage } from '../lib/partage'
import { relanceStatut } from '../lib/rules'
import type { Creator } from '../lib/types'
import { useStore } from '../store'
import { Button, IconCoche, IconCopier, IconEtincelle, IconRefaire, Segmente, Spinner, Squelette } from './ui'

/** Type proposé par défaut selon l'état de la fiche. */
function typeParDefaut(c: Creator): TypeMessage {
  if (c.nb_relances >= 1) return 'relance_2'
  const s = relanceStatut(c)
  return s === 'retard' || s === 'aujourdhui' ? 'relance_1' : 'premier_contact'
}

export function QuotaIA({ className }: { className?: string }) {
  const restant = useStore((s) => s.iaRestant)
  return (
    <span className={clsx('text-xs text-zinc-400 tabular-nums', restant === 0 && 'text-amber-700', className)}>
      {restant === null
        ? `${LIMITE_GENERATIONS_HEURE} générations / heure`
        : `${restant} génération${restant > 1 ? 's' : ''} restante${restant > 1 ? 's' : ''} cette heure`}
    </span>
  )
}

/** Fiche créatrice (v2) : rédiger un message avec l'IA, le retoucher, le copier. */
export function GenerateurMessage({ c }: { c: Creator }) {
  const setIaRestant = useStore((s) => s.setIaRestant)
  const [type, setType] = useState<TypeMessage>(() => typeParDefaut(c))
  const [texte, setTexte] = useState('')
  const [etat, setEtat] = useState<'vide' | 'chargement' | 'pret'>('vide')
  const [erreur, setErreur] = useState<{ texte: string; quota?: boolean } | null>(null)
  const [copie, setCopie] = useState(false)
  const requete = useRef<AbortController | null>(null)
  const zone = useRef<HTMLTextAreaElement>(null)

  // Fiche fermée pendant une génération : on abandonne la requête.
  useEffect(() => () => requete.current?.abort(), [])

  async function generer() {
    requete.current?.abort()
    const ctrl = new AbortController()
    requete.current = ctrl
    setErreur(null)
    setCopie(false)
    setEtat('chargement')
    try {
      await viderNotes(c.id)
      const res = await genererMessage({ type, creatorId: c.id }, ctrl.signal)
      if (ctrl.signal.aborted) return
      if (res.ok) {
        setTexte(res.message)
        setIaRestant(res.restant)
        setEtat('pret')
        requestAnimationFrame(() => zone.current?.focus({ preventScroll: true }))
      } else {
        if (res.restant !== undefined) setIaRestant(res.restant)
        setErreur({ texte: res.erreur, quota: res.quota })
        setEtat(texte ? 'pret' : 'vide')
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e
    }
  }

  async function copierTexte() {
    if (!texte.trim()) return
    if (await copier(texte)) {
      setCopie(true)
      toast.success('Message copié', { description: 'Colle-le dans la conversation.' })
      setTimeout(() => setCopie(false), 1600)
    } else toast.error('Copie impossible', { description: 'Sélectionne le texte et copie-le à la main.' })
  }

  const chargement = etat === 'chargement'

  return (
    <section aria-labelledby="titre-ia">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 id="titre-ia" className="flex items-center gap-1.5 text-[13px] font-medium text-zinc-500">
          <IconEtincelle className="size-3.5" />
          Message IA
        </h3>
        <QuotaIA />
      </div>

      <div className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200/80">
        <div className="flex flex-col gap-2">
          <Segmente
            nom={`type-message-${c.id}`}
            label="Type de message"
            options={TYPES_MESSAGE}
            valeur={type}
            onChange={setType}
            className="min-w-0"
          />
          <Button variant={etat === 'pret' ? 'secondary' : 'primary'} onClick={() => void generer()} disabled={chargement}>
            {chargement ? (
              <>
                <Spinner className="size-4 text-current" /> Rédaction…
              </>
            ) : etat === 'pret' ? (
              <>
                <IconRefaire /> Régénérer
              </>
            ) : (
              <>
                <IconEtincelle /> Générer un message
              </>
            )}
          </Button>
        </div>

        {chargement && !texte && (
          <div className="mt-3 space-y-2 rounded-lg bg-white p-3 ring-1 ring-zinc-200" aria-label="Rédaction en cours">
            <Squelette className="h-3 w-[92%]" />
            <Squelette className="h-3 w-[84%]" />
            <Squelette className="h-3 w-[60%]" />
          </div>
        )}

        {texte && (
          <div className={clsx('apparition mt-3', chargement && 'opacity-60 transition-opacity duration-150')}>
            <textarea
              ref={zone}
              value={texte}
              onChange={(e) => {
                setTexte(e.target.value)
                setCopie(false)
              }}
              rows={5}
              aria-label="Message généré (modifiable)"
              className="block w-full resize-y rounded-lg border-0 bg-white px-3 py-2.5 text-base leading-relaxed ring-1 ring-zinc-200 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-400 tabular-nums">Modifiable · {texte.length} caractères</span>
              <Button size="sm" variant={copie ? 'success' : 'primary'} onClick={() => void copierTexte()} disabled={chargement}>
                {copie ? <IconCoche className="size-3.5" /> : <IconCopier className="size-3.5" />}
                {copie ? 'Copié' : 'Copier'}
              </Button>
            </div>
          </div>
        )}

        {erreur && (
          <p
            role="alert"
            className={clsx(
              'apparition mt-3 rounded-lg px-3 py-2 text-[13px] ring-1',
              erreur.quota ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-rose-50 text-rose-800 ring-rose-200',
            )}
          >
            {erreur.texte}
          </p>
        )}

        {etat === 'vide' && !erreur && (
          <p className="mt-2.5 text-xs leading-relaxed text-zinc-500">
            Rédigé à partir de la fiche (pseudo, plateforme, abonnés, étape, notes, relances) et du prompt des Réglages.
          </p>
        )}
      </div>
    </section>
  )
}
