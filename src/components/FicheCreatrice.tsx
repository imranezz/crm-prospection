import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { fmtAbonnes, fmtDateHeure, fmtEntier, fmtJourRelance, plural } from '../lib/format'
import { enregistrerNotesEnAttente } from '../lib/ia'
import { avecValeur, libelleMotif } from '../lib/reglages'
import { dayKey, EVENT_LABEL, joursDeRetard, nettoyerPseudo, parseAbonnes, relanceStatut } from '../lib/rules'
import type { Creator, CrmEvent, EventType, Motif, Plateforme } from '../lib/types'
import { eventsDe, useRegles, useStore } from '../store'
import { EtapeControl } from './EtapeControl'
import { GenerateurMessage } from './GenerateurMessage'
import { Modal } from './Modal'
import { Button, EtapeBadge, IconClose, IconExterne, PlateformeIcon, useV2 } from './ui'

export function FicheCreatrice() {
  const id = useStore((s) => s.ficheId)
  const creator = useStore((s) => (s.ficheId ? s.creators[s.ficheId] : undefined))
  const ouvrirFiche = useStore((s) => s.ouvrirFiche)
  return (
    <Modal open={Boolean(id && creator)} onClose={() => ouvrirFiche(null)} label="Fiche créatrice" variant="sheet">
      {creator && <Fiche key={creator.id} creator={creator} onClose={() => ouvrirFiche(null)} />}
    </Modal>
  )
}

const EVENT_DOT: Record<EventType, string> = {
  message_envoye: 'bg-zinc-400',
  relance: 'bg-amber-400',
  reponse: 'bg-sky-500',
  appel_prevu: 'bg-violet-500',
  signee: 'bg-emerald-500',
  refusee: 'bg-rose-400',
}

function Fiche({ creator: c, onClose }: { creator: Creator; onClose: () => void }) {
  const events = useStore((s) => s.events)
  const relancer = useStore((s) => s.relancer)
  const demanderRefus = useStore((s) => s.demanderRefus)
  const supprimer = useStore((s) => s.supprimer)
  const { max_relances: maxRelances } = useRegles()
  const v2 = useV2()
  const historique = useMemo(() => eventsDe(events, c.id), [events, c.id])
  const statut = relanceStatut(c)
  const today = dayKey()

  return (
    <div className="flex h-full flex-col">
      {/* En-tête */}
      <header className="flex items-start gap-3 border-b border-zinc-100 px-5 pt-5 pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
          <PlateformeIcon plateforme={c.plateforme} className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold tracking-[-0.01em]">{c.nom || `@${c.pseudo}`}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-zinc-500">
            {c.lien ? (
              <a
                href={c.lien}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-zinc-900 hover:underline"
              >
                @{c.pseudo} <IconExterne />
              </a>
            ) : (
              <span>@{c.pseudo}</span>
            )}
            <span aria-hidden>·</span>
            <span>{c.plateforme}</span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{fmtAbonnes(c.abonnes)} abonnés</span>
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fermer la fiche" className="-mr-2">
          <IconClose />
        </Button>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        {/* Étape */}
        <section>
          <h3 className="mb-2 text-[13px] font-medium text-zinc-500">Étape</h3>
          <div className="overflow-x-auto no-scrollbar">
            <EtapeControl creator={c} pleineLargeur />
          </div>
        </section>

        {/* Relance */}
        {c.etape === 'contactee' && (
          <section
            className={clsx(
              'flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ring-1',
              statut === 'retard' ? 'bg-red-50 ring-red-200' : 'bg-zinc-50 ring-zinc-200/80',
            )}
          >
            <div className="text-sm">
              <p className={clsx('font-medium', statut === 'retard' ? 'text-red-700' : 'text-zinc-900')}>
                {c.prochaine_relance
                  ? statut === 'retard'
                    ? `Relance en retard de ${plural(joursDeRetard(c, today), 'jour')}`
                    : `Prochaine relance ${fmtJourRelance(c.prochaine_relance)}`
                  : 'Pas de relance programmée'}
              </p>
              <p className="mt-0.5 text-zinc-500">
                {plural(c.nb_relances, 'relance')} sur {maxRelances} · sans réponse
              </p>
            </div>
            <div className="flex gap-2">
              {c.nb_relances >= maxRelances && (
                <Button size="sm" variant="danger" onClick={() => demanderRefus(c.id)}>
                  Passer en refusée
                </Button>
              )}
              <Button size="sm" variant="primary" onClick={() => void relancer(c.id)}>
                Relancé
              </Button>
            </div>
          </section>
        )}

        {/* Motif d'arrêt */}
        {c.etape === 'refusee' && <MotifSection c={c} />}

        {/* Message IA (v2) */}
        {v2 && <GenerateurMessage c={c} />}

        {/* Notes */}
        <NotesSection c={c} />

        {/* Historique */}
        <section>
          <h3 className="mb-3 text-[13px] font-medium text-zinc-500">Historique</h3>
          <Historique events={historique} />
        </section>

        {/* Infos */}
        <InfosSection c={c} />
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-[13px] text-zinc-500">
        <span>
          1er contact {fmtDateHeure(c.premier_contact_at)} · <EtapeBadge etape={c.etape} className="align-middle" />
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          onClick={() => {
            if (confirm(`Supprimer ${c.nom || '@' + c.pseudo} et tout son historique ?`)) void supprimer(c.id)
          }}
        >
          Supprimer
        </Button>
      </footer>
    </div>
  )
}

function Historique({ events }: { events: CrmEvent[] }) {
  if (!events.length) return <p className="text-sm text-zinc-500">Aucun événement.</p>
  return (
    <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-zinc-200">
      {events.map((e) => (
        <li key={e.id} className="relative flex items-baseline gap-3 pl-0">
          <span className={clsx('relative z-10 mt-1 size-[11px] shrink-0 rounded-full ring-2 ring-white', EVENT_DOT[e.type])} />
          <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="font-medium text-zinc-800">{EVENT_LABEL[e.type]}</span>
            <span className="text-zinc-500 tabular-nums">{fmtDateHeure(e.date)}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

function MotifSection({ c }: { c: Creator }) {
  const modifier = useStore((s) => s.modifier)
  const { motifs } = useRegles()
  const v2 = useV2()
  const options = avecValeur(
    motifs.map((m) => m.cle),
    c.motif_arret ?? 'autre',
  )
  const [detail, setDetail] = useState(c.motif_detail ?? '')
  useEffect(() => setDetail(c.motif_detail ?? ''), [c.motif_detail])
  return (
    <section className="rounded-xl bg-rose-50/60 px-4 py-3 ring-1 ring-rose-200/70">
      <h3 className="mb-2 text-[13px] font-medium text-rose-900">Motif d’arrêt</h3>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={c.motif_arret ?? 'autre'}
          onChange={(e) => void modifier(c.id, { motif_arret: e.target.value as Motif })}
          className="h-9 rounded-lg border-0 bg-white px-3 text-base ring-1 ring-rose-200 sm:w-56 sm:text-sm"
          aria-label="Motif d’arrêt"
        >
          {options.map((m) => (
            <option key={m} value={m}>
              {libelleMotif(m, motifs)}
            </option>
          ))}
        </select>
        <input
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          onBlur={() => {
            if ((c.motif_detail ?? '') !== detail.trim()) void modifier(c.id, { motif_detail: detail.trim() || null })
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          placeholder="Précision (facultatif)"
          // v2 : sur mobile (colonne), flex-1 écrasait la hauteur du champ ; v1 inchangée.
          className={clsx(
            'h-9 rounded-lg border-0 bg-white px-3 text-base ring-1 ring-rose-200 placeholder:text-zinc-400 sm:text-sm',
            v2 ? 'sm:flex-1' : 'flex-1',
          )}
          aria-label="Précision du motif"
        />
      </div>
    </section>
  )
}

function NotesSection({ c }: { c: Creator }) {
  const modifier = useStore((s) => s.modifier)
  const [texte, setTexte] = useState(c.notes)
  const [etat, setEtat] = useState<'idle' | 'saisie' | 'ok'>('idle')
  const focus = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dernier = useRef(c.notes)

  // Notes modifiées depuis un autre poste : on les affiche si on n'est pas en train d'écrire.
  useEffect(() => {
    if (!focus.current) {
      setTexte(c.notes)
      dernier.current = c.notes
    }
  }, [c.notes])

  const enregistrer = async (valeur: string) => {
    if (timer.current) clearTimeout(timer.current)
    if (valeur === dernier.current) return
    dernier.current = valeur
    const ok = await modifier(c.id, { notes: valeur })
    if (ok) setEtat('ok')
  }

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  // Le générateur IA vide la sauvegarde en attente avant de lire la fiche côté serveur.
  const texteRef = useRef(texte)
  texteRef.current = texte
  useEffect(() => {
    enregistrerNotesEnAttente(c.id, () => enregistrer(texteRef.current))
    return () => enregistrerNotesEnAttente(c.id, null)
  })

  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-[13px] font-medium text-zinc-500">Notes</h3>
        <span className="text-xs text-zinc-400" aria-live="polite">
          {etat === 'saisie' ? 'Enregistrement…' : etat === 'ok' ? 'Enregistré' : ''}
        </span>
      </div>
      <textarea
        value={texte}
        onFocus={() => (focus.current = true)}
        onChange={(e) => {
          const v = e.target.value
          setTexte(v)
          setEtat('saisie')
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => void enregistrer(v), 700)
        }}
        onBlur={() => {
          focus.current = false
          void enregistrer(texte)
        }}
        rows={4}
        placeholder="Contexte, objections, disponibilités…"
        className="block w-full resize-y rounded-xl border-0 bg-white px-3 py-2.5 text-base leading-relaxed ring-1 ring-zinc-200 placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm"
      />
    </section>
  )
}

function InfosSection({ c }: { c: Creator }) {
  const modifier = useStore((s) => s.modifier)
  const { plateformes } = useRegles()
  const [nom, setNom] = useState(c.nom)
  const [pseudo, setPseudo] = useState(c.pseudo)
  const [lien, setLien] = useState(c.lien ?? '')
  const [abonnes, setAbonnes] = useState(c.abonnes == null ? '' : String(c.abonnes))

  useEffect(() => {
    setNom(c.nom)
    setPseudo(c.pseudo)
    setLien(c.lien ?? '')
    setAbonnes(c.abonnes == null ? '' : String(c.abonnes))
  }, [c.nom, c.pseudo, c.lien, c.abonnes])

  const input =
    'h-9 w-full rounded-lg border-0 bg-white px-3 text-base ring-1 ring-zinc-200 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm'
  const onEnter = (e: KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && e.currentTarget.blur()

  return (
    <section>
      <h3 className="mb-2 text-[13px] font-medium text-zinc-500">Informations</h3>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-500">Nom</span>
          <input
            className={input}
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            onKeyDown={onEnter}
            onBlur={() => nom.trim() !== c.nom && void modifier(c.id, { nom: nom.trim() })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-500">Pseudo</span>
          <input
            className={input}
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            onKeyDown={onEnter}
            onBlur={async () => {
              const p = nettoyerPseudo(pseudo)
              if (!p) return setPseudo(c.pseudo)
              if (p !== c.pseudo && !(await modifier(c.id, { pseudo: p }))) setPseudo(c.pseudo)
            }}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-500">Plateforme</span>
          <select
            className={input}
            value={c.plateforme}
            onChange={(e) => void modifier(c.id, { plateforme: e.target.value as Plateforme })}
          >
            {avecValeur(plateformes, c.plateforme).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-500">Abonnés</span>
          <input
            className={clsx(input, 'tabular-nums')}
            value={abonnes}
            inputMode="decimal"
            onChange={(e) => setAbonnes(e.target.value)}
            onKeyDown={onEnter}
            onBlur={() => {
              const n = parseAbonnes(abonnes)
              if (abonnes.trim() && n === null) return setAbonnes(c.abonnes == null ? '' : String(c.abonnes))
              if (n !== c.abonnes) void modifier(c.id, { abonnes: n })
              setAbonnes(n == null ? '' : String(n))
            }}
          />
          {c.abonnes != null && <span className="mt-1 block text-xs text-zinc-400 tabular-nums">{fmtEntier(c.abonnes)}</span>}
        </label>
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs text-zinc-500">Lien du profil</span>
          <input
            className={input}
            value={lien}
            inputMode="url"
            onChange={(e) => setLien(e.target.value)}
            onKeyDown={onEnter}
            onBlur={() => lien.trim() !== (c.lien ?? '') && void modifier(c.id, { lien: lien.trim() || null })}
          />
        </label>
      </div>
    </section>
  )
}
