import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CreatriceCell, LienProfil } from '../components/Creatrice'
import { EtapeControl, EtapeSelect } from '../components/EtapeControl'
import {
  Button,
  ETAPE_STYLE,
  EtatVide,
  IconPlus,
  IconRecherche,
  IconTelecharger,
  Kbd,
  PageHeader,
  useV2,
} from '../components/ui'
import { EVENEMENT_EXPORT, telechargerCsv } from '../lib/csv'
import { fmtAbonnes, fmtIlYa, fmtJourRelance, plural } from '../lib/format'
import { libelleMotif } from '../lib/reglages'
import { dayKey, ETAPE_LABEL, ETAPES, joursDeRetard, relanceStatut } from '../lib/rules'
import type { Creator, Etape, Plateforme } from '../lib/types'
import { useRegles, useStore } from '../store'

type Filtre = Etape | 'toutes' | 'a_relancer'

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function Pipeline() {
  const creators = useStore((s) => s.creators)
  const flash = useStore((s) => s.flash)
  const ouvrirAjout = useStore((s) => s.ouvrirAjout)
  const ouvrirFiche = useStore((s) => s.ouvrirFiche)
  const { plateformes, motifs } = useRegles()
  const v2 = useV2()

  const [q, setQ] = useState('')
  const [filtre, setFiltre] = useState<Filtre>('toutes')
  const [plateforme, setPlateforme] = useState<Plateforme | 'toutes'>('toutes')
  const recherche = useRef<HTMLInputElement>(null)
  const today = dayKey()

  // « / » pour aller dans la recherche.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      e.preventDefault()
      recherche.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const { liste, comptes, total } = useMemo(() => {
    const nq = normaliser(q.trim())
    const base = Object.values(creators).filter(
      (c) =>
        (plateforme === 'toutes' || c.plateforme === plateforme) &&
        (!nq || normaliser(`${c.nom} ${c.pseudo}`).includes(nq)),
    )
    const comptes: Record<Filtre, number> = {
      toutes: base.length,
      a_relancer: 0,
      contactee: 0,
      a_repondu: 0,
      appel_prevu: 0,
      signee: 0,
      refusee: 0,
    }
    for (const c of base) {
      comptes[c.etape]++
      const s = relanceStatut(c, today)
      if (s === 'retard' || s === 'aujourdhui') comptes.a_relancer++
    }
    const liste = base
      .filter((c) => {
        if (filtre === 'toutes') return true
        if (filtre === 'a_relancer') {
          const s = relanceStatut(c, today)
          return s === 'retard' || s === 'aujourdhui'
        }
        return c.etape === filtre
      })
      .sort((a, b) =>
        filtre === 'a_relancer'
          ? a.prochaine_relance!.localeCompare(b.prochaine_relance!)
          : b.derniere_action_at.localeCompare(a.derniere_action_at),
      )
    return { liste, comptes, total: Object.keys(creators).length }
  }, [creators, q, filtre, plateforme, today])

  const filtresActifs = q || filtre !== 'toutes' || plateforme !== 'toutes'

  // Filtre plateforme : la liste des Réglages + celles encore portées par des créatrices.
  const optionsPlateforme = useMemo(() => {
    const enBase = new Set(Object.values(creators).map((c) => c.plateforme))
    return [...plateformes, ...[...enBase].filter((p) => !plateformes.includes(p)).sort()]
  }, [creators, plateformes])

  const exporter = () => {
    if (!liste.length) {
      toast('Rien à exporter', { description: 'Aucune créatrice ne correspond aux filtres.' })
      return
    }
    const suffixe = [filtre !== 'toutes' ? filtre : '', plateforme !== 'toutes' ? plateforme.toLowerCase() : '', q ? 'recherche' : '']
      .filter(Boolean)
      .join('-')
    telechargerCsv(liste, motifs, suffixe)
    toast.success(plural(liste.length, 'créatrice exportée', 'créatrices exportées'), {
      description: filtresActifs ? 'Export de la vue filtrée (CSV pour Excel).' : 'Tout le pipeline (CSV pour Excel).',
    })
  }
  const exporterRef = useRef(exporter)
  exporterRef.current = exporter

  // La palette de commandes (⌘K) peut demander l'export de la vue affichée.
  useEffect(() => {
    const on = () => exporterRef.current()
    window.addEventListener(EVENEMENT_EXPORT, on)
    return () => window.removeEventListener(EVENEMENT_EXPORT, on)
  }, [])

  return (
    <>
      <PageHeader
        titre="Pipeline"
        sousTitre={`${plural(total, 'créatrice')} · cliquer sur une ligne pour ouvrir la fiche`}
        action={
          <Button variant="primary" size="lg" onClick={() => ouvrirAjout(true)}>
            <IconPlus />
            Ajouter une créatrice
            <Kbd>N</Kbd>
          </Button>
        }
      />

      {/* Barre de recherche + filtres */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <IconRecherche className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <input
            ref={recherche}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())}
            placeholder="Rechercher un nom ou un pseudo"
            aria-label="Rechercher"
            className="h-10 w-full rounded-xl border-0 bg-white pr-10 pl-9 text-base shadow-xs ring-1 ring-zinc-200 placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm"
          />
          <Kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 bg-zinc-100 text-zinc-500">/</Kbd>
        </label>
        <select
          value={plateforme}
          onChange={(e) => setPlateforme(e.target.value as Plateforme | 'toutes')}
          aria-label="Filtrer par plateforme"
          className="h-10 rounded-xl border-0 bg-white pr-9 pl-3 text-base shadow-xs ring-1 ring-zinc-200 sm:text-sm"
        >
          <option value="toutes">Toutes plateformes</option>
          {(v2 ? optionsPlateforme : plateformes).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {v2 && (
          <Button size="lg" onClick={exporter} title="Exporter les créatrices affichées (CSV pour Excel)" className="h-10">
            <IconTelecharger />
            <span className="hidden sm:inline">Exporter CSV</span>
            <span className="sm:hidden">CSV</span>
          </Button>
        )}
      </div>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrer par étape">
        <Chip actif={filtre === 'toutes'} onClick={() => setFiltre('toutes')} compte={comptes.toutes}>
          Toutes
        </Chip>
        {ETAPES.map((e) => (
          <Chip key={e} actif={filtre === e} onClick={() => setFiltre(e)} compte={comptes[e]} dot={ETAPE_STYLE[e].dot}>
            {ETAPE_LABEL[e]}
          </Chip>
        ))}
        <span className="mx-1 my-1.5 w-px shrink-0 bg-zinc-200" aria-hidden />
        <Chip actif={filtre === 'a_relancer'} onClick={() => setFiltre('a_relancer')} compte={comptes.a_relancer} dot="bg-red-500">
          À relancer
        </Chip>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-zinc-200/80">
        <div className="hidden grid-cols-[minmax(0,1fr)_72px_388px_150px_104px] items-center gap-4 border-b border-zinc-100 px-5 py-2.5 text-xs font-medium text-zinc-500 lg:grid">
          <span>Créatrice</span>
          <span className="text-right">Abonnés</span>
          <span>Étape</span>
          <span>Relance / motif</span>
          <span className="text-right">Dernière action</span>
        </div>

        {liste.length === 0 && v2 ? (
          <EtatVide
            className="py-14"
            icone={total === 0 ? <IconPlus /> : <IconRecherche />}
            titre={total === 0 ? 'Aucune créatrice pour l’instant' : 'Aucun résultat'}
            action={
              filtresActifs ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setQ('')
                    setFiltre('toutes')
                    setPlateforme('toutes')
                  }}
                >
                  Effacer les filtres
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={() => ouvrirAjout(true)}>
                  Ajouter la première
                </Button>
              )
            }
          >
            {total === 0
              ? 'Ajoute une créatrice dès que tu lui as envoyé un message : elle entre dans le pipeline.'
              : `Aucune créatrice ne correspond${q.trim() ? ` à « ${q.trim()} »` : ''} avec ces filtres.`}
          </EtatVide>
        ) : liste.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="text-sm text-zinc-500">
              {total === 0 ? 'Aucune créatrice pour l’instant.' : 'Aucune créatrice ne correspond à ces filtres.'}
            </p>
            {filtresActifs ? (
              <Button
                size="sm"
                className="mt-3"
                onClick={() => {
                  setQ('')
                  setFiltre('toutes')
                  setPlateforme('toutes')
                }}
              >
                Effacer les filtres
              </Button>
            ) : (
              <Button size="sm" variant="primary" className="mt-3" onClick={() => ouvrirAjout(true)}>
                Ajouter la première
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {liste.map((c) => (
              <li
                key={c.id}
                onClick={() => ouvrirFiche(c.id)}
                className={clsx(
                  'grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors duration-150 hover:bg-zinc-50/80',
                  'lg:grid-cols-[minmax(0,1fr)_72px_388px_150px_104px]',
                  flash[c.id] && 'animate-flash',
                )}
              >
                <div className="flex min-w-0 items-center gap-1">
                  <CreatriceCell c={c} className="min-w-0" />
                  <span className="hidden sm:block">
                    <LienProfil c={c} />
                  </span>
                </div>
                <span className="hidden text-right text-sm text-zinc-600 tabular-nums lg:block">{fmtAbonnes(c.abonnes)}</span>
                <div className="hidden lg:block">
                  <EtapeControl creator={c} />
                </div>
                <EtapeSelect creator={c} className="lg:hidden" />
                <div className="col-span-2 flex items-center justify-between gap-3 text-[13px] lg:contents">
                  <RelanceCell c={c} today={today} />
                  <span className="text-zinc-500 lg:text-right">{fmtIlYa(c.derniere_action_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {liste.length > 0 && filtresActifs && (
        <p className="mt-3 text-center text-[13px] text-zinc-500">
          {plural(liste.length, 'créatrice affichée', 'créatrices affichées')} sur {total}
        </p>
      )}
    </>
  )
}

function RelanceCell({ c, today }: { c: Creator; today: string }) {
  const { max_relances: MAX_RELANCES, motifs } = useRegles()
  const s = relanceStatut(c, today)
  if (c.etape === 'refusee') {
    return (
      <span className="truncate text-rose-700" title={c.motif_detail ?? undefined}>
        {libelleMotif(c.motif_arret, motifs)}
      </span>
    )
  }
  if (!s || !c.prochaine_relance) return <span className="text-zinc-300">—</span>
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      {s === 'retard' ? (
        <span className="font-medium text-red-700">En retard · {joursDeRetard(c, today)} j</span>
      ) : s === 'aujourdhui' ? (
        <span className="font-medium text-zinc-900">Aujourd’hui</span>
      ) : (
        <span className="text-zinc-600">{fmtJourRelance(c.prochaine_relance)}</span>
      )}
      <span className="text-zinc-400 tabular-nums">
        {c.nb_relances}/{MAX_RELANCES}
      </span>
    </span>
  )
}

function Chip({
  actif,
  onClick,
  compte,
  dot,
  children,
}: {
  actif: boolean
  onClick: () => void
  compte: number
  dot?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actif}
      className={clsx(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium',
        'transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97]',
        actif ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-600 shadow-xs ring-1 ring-zinc-200 hover:text-zinc-900',
      )}
    >
      {dot && <span className={clsx('size-1.5 rounded-full', dot)} />}
      {children}
      <span className={clsx('tabular-nums', actif ? 'text-white/60' : 'text-zinc-400')}>{compte}</span>
    </button>
  )
}
