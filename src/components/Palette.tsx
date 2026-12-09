import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { EVENEMENT_EXPORT, telechargerCsv } from '../lib/csv'
import { fmtAbonnes, fmtIlYa } from '../lib/format'
import { estMac, themeSombre } from '../lib/preferences'
import { memoriserEspace } from '../router'
import { regles, useStore } from '../store'
import { Modal } from './Modal'
import {
  EtapeBadge,
  EtatVide,
  IconCadeau,
  IconClavier,
  IconFleche,
  IconLune,
  IconPlus,
  IconRecherche,
  IconReglages,
  IconSoleil,
  IconTelecharger,
  PlateformeIcon,
} from './ui'

interface Element {
  id: string
  groupe: string
  label: string
  sous?: ReactNode
  icone: ReactNode
  raccourci?: string
  mots?: string
  executer: () => void
}

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

export function Palette() {
  const ouverte = useStore((s) => s.paletteOuverte)
  const ouvrirPalette = useStore((s) => s.ouvrirPalette)
  return (
    <Modal open={ouverte} onClose={() => ouvrirPalette(false)} label="Palette de commandes" variant="palette">
      <Contenu fermer={() => ouvrirPalette(false)} />
    </Modal>
  )
}

const routeActuelle = () => window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0]

function Contenu({ fermer }: { fermer: () => void }) {
  const creators = useStore((s) => s.creators)
  const theme = useStore((s) => s.theme)
  const [q, setQ] = useState('')
  const [actif, setActif] = useState(0)
  const liste = useRef<HTMLDivElement>(null)

  const elements = useMemo(() => {
    const st = useStore.getState()
    const lancer = (fn: () => void) => () => {
      fermer()
      fn()
    }
    const aller = (route: string, espace?: 'prospection' | 'direction') =>
      lancer(() => {
        if (espace) memoriserEspace(espace)
        window.location.hash = `#/${route}`
      })
    const surPipeline = routeActuelle() === 'pipeline'
    const sombre = themeSombre(theme)

    const actions: Element[] = [
      { id: 'a-ajout', groupe: 'Actions', label: 'Ajouter une créatrice', icone: <IconPlus />, raccourci: 'N', mots: 'nouvelle creer', executer: lancer(() => st.ouvrirAjout(true)) },
      {
        id: 'a-csv',
        groupe: 'Actions',
        label: surPipeline ? 'Exporter la vue filtrée en CSV' : 'Exporter tout le pipeline en CSV',
        icone: <IconTelecharger />,
        mots: 'excel telecharger export csv',
        executer: lancer(() => {
          if (surPipeline) window.dispatchEvent(new Event(EVENEMENT_EXPORT))
          else
            telechargerCsv(
              Object.values(useStore.getState().creators).sort((a, b) => b.derniere_action_at.localeCompare(a.derniere_action_at)),
              regles(useStore.getState()).motifs,
            )
        }),
      },
      {
        id: 'a-theme',
        groupe: 'Actions',
        label: sombre ? 'Passer en mode clair' : 'Passer en mode sombre',
        icone: sombre ? <IconSoleil /> : <IconLune />,
        mots: 'theme sombre clair dark nuit',
        executer: lancer(() => st.choisirTheme(sombre ? 'clair' : 'sombre')),
      },
      ...(theme !== 'systeme'
        ? [
            {
              id: 'a-systeme',
              groupe: 'Actions',
              label: 'Thème : suivre le système',
              icone: <IconSoleil />,
              mots: 'theme automatique',
              executer: lancer(() => st.choisirTheme('systeme')),
            },
          ]
        : []),
      { id: 'a-aide', groupe: 'Actions', label: 'Raccourcis clavier', icone: <IconClavier />, raccourci: '?', mots: 'aide touches', executer: lancer(() => st.ouvrirAide(true)) },
      { id: 'a-nouv', groupe: 'Actions', label: 'Nouveautés de la v2', icone: <IconCadeau />, mots: 'version changelog', executer: lancer(() => st.ouvrirNouveautes(true)) },
      { id: 'a-v1', groupe: 'Actions', label: 'Revenir à la v1', icone: <IconFleche />, mots: 'version ancienne', executer: lancer(() => st.choisirVersion('1')) },
    ]
    const navigation: Element[] = [
      { id: 'n-auj', groupe: 'Aller à', label: 'Aujourd’hui', sous: 'Relances et compteur du jour', icone: <IconFleche className="rotate-180" />, executer: aller('aujourdhui', 'prospection') },
      { id: 'n-pip', groupe: 'Aller à', label: 'Pipeline', sous: 'Toutes les créatrices', icone: <IconFleche className="rotate-180" />, executer: aller('pipeline') },
      { id: 'n-dir', groupe: 'Aller à', label: 'Direction', sous: 'Récap, semaine, verdict', icone: <IconFleche className="rotate-180" />, executer: aller('direction', 'direction') },
      { id: 'n-reg', groupe: 'Aller à', label: 'Réglages', sous: 'Objectif, relances, motifs, prompt IA', icone: <IconReglages />, mots: 'parametres prompt ia', executer: aller('reglages', 'direction') },
      { id: 'n-acc', groupe: 'Aller à', label: 'Accueil', sous: 'Changer d’espace ou de version', icone: <IconFleche className="rotate-180" />, executer: aller('') },
    ]

    const toutes = Object.values(creators)
    const nq = normaliser(q)
    const fiche = (c: (typeof toutes)[number]): Element => ({
      id: `c-${c.id}`,
      groupe: nq ? 'Créatrices' : 'Récemment actives',
      label: c.nom || `@${c.pseudo}`,
      sous: (
        <>
          @{c.pseudo} · {c.plateforme} · {fmtAbonnes(c.abonnes)} · {fmtIlYa(c.derniere_action_at)}
        </>
      ),
      icone: <PlateformeIcon plateforme={c.plateforme} />,
      executer: lancer(() => st.ouvrirFiche(c.id)),
    })

    if (!nq) {
      const recentes = [...toutes].sort((a, b) => b.derniere_action_at.localeCompare(a.derniere_action_at)).slice(0, 4)
      return { liste: [...actions, ...navigation, ...recentes.map(fiche)], etapes: new Map(recentes.map((c) => [`c-${c.id}`, c.etape])) }
    }
    const trouvees = toutes
      .map((c) => {
        const nom = normaliser(c.nom)
        const pseudo = normaliser(c.pseudo)
        const score = pseudo.startsWith(nq) || nom.startsWith(nq) ? 2 : `${nom} ${pseudo} ${normaliser(c.plateforme)}`.includes(nq) ? 1 : 0
        return { c, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.c.derniere_action_at.localeCompare(a.c.derniere_action_at))
      .slice(0, 8)
      .map((x) => x.c)
    // Commandes : début du libellé > début d'un mot > mot-clé.
    const commandes = [...actions, ...navigation]
      .map((e) => {
        const label = normaliser(e.label)
        const score = label.startsWith(nq)
          ? 3
          : label.split(/[\s’']+/).some((m) => m.startsWith(nq))
            ? 2
            : normaliser(`${label} ${e.mots ?? ''}`).includes(nq)
              ? 1
              : 0
        return { e: { ...e, groupe: 'Commandes' }, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
    const meilleureCommande = commandes[0]?.score ?? 0
    const meilleureCreatrice = trouvees.length ? 2 : 0
    const listeCreatrices = trouvees.map(fiche)
    const listeCommandes = commandes.map((x) => x.e)
    return {
      liste:
        meilleureCommande > meilleureCreatrice
          ? [...listeCommandes, ...listeCreatrices]
          : [...listeCreatrices, ...listeCommandes],
      etapes: new Map(trouvees.map((c) => [`c-${c.id}`, c.etape])),
    }
  }, [creators, q, theme, fermer])

  const items = elements.liste
  const indexActif = Math.min(actif, Math.max(0, items.length - 1))

  useEffect(() => setActif(0), [q])
  useEffect(() => {
    liste.current?.querySelector(`[data-index="${indexActif}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [indexActif])

  let groupePrecedent = ''
  return (
    <div className="flex max-h-[min(560px,calc(100dvh-140px))] flex-col">
      <div className="flex items-center gap-3 border-b border-zinc-100 px-4">
        <IconRecherche className="text-zinc-400" />
        <input
          data-autofocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (!items.length) return
              const d = e.key === 'ArrowDown' ? 1 : -1
              setActif((indexActif + d + items.length) % items.length)
            } else if (e.key === 'Enter') {
              e.preventDefault()
              items[indexActif]?.executer()
            }
          }}
          placeholder="Créatrice, action…"
          role="combobox"
          aria-expanded
          aria-controls="palette-liste"
          aria-activedescendant={items[indexActif] ? `palette-${items[indexActif].id}` : undefined}
          aria-label="Rechercher une créatrice ou une action"
          autoComplete="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 border-0 bg-transparent text-base placeholder:text-zinc-400 focus:outline-none"
        />
        <kbd className="hidden rounded-md bg-zinc-100 px-1.5 py-0.5 font-sans text-[11px] text-zinc-500 sm:block">Échap</kbd>
      </div>

      <div ref={liste} id="palette-liste" role="listbox" aria-label="Résultats" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {items.length === 0 ? (
          <EtatVide icone={<IconRecherche />} titre="Aucun résultat" className="py-8">
            Aucune créatrice ni action pour « {q.trim()} ».
          </EtatVide>
        ) : (
          items.map((it, i) => {
            const titre = it.groupe !== groupePrecedent ? it.groupe : null
            groupePrecedent = it.groupe
            const etape = elements.etapes.get(it.id)
            return (
              <div key={it.id}>
                {titre && <p className="px-2.5 pt-2.5 pb-1 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{titre}</p>}
                <div
                  id={`palette-${it.id}`}
                  role="option"
                  aria-selected={i === indexActif}
                  data-index={i}
                  onMouseMove={() => i !== indexActif && setActif(i)}
                  onClick={it.executer}
                  className={clsx(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2',
                    i === indexActif ? 'bg-zinc-100' : 'bg-transparent',
                  )}
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-white text-zinc-500 ring-1 ring-zinc-200">
                    {it.icone}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-900">{it.label}</span>
                    {it.sous && <span className="block truncate text-xs text-zinc-500">{it.sous}</span>}
                  </span>
                  {etape && (
                    <span className="hidden sm:block">
                      <EtapeBadge etape={etape} />
                    </span>
                  )}
                  {it.raccourci && (
                    <kbd className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-sans text-[11px] text-zinc-500 ring-1 ring-zinc-200">{it.raccourci}</kbd>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="hidden items-center gap-4 border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-400 sm:flex">
        <span>
          <Touche>↑</Touche> <Touche>↓</Touche> naviguer
        </span>
        <span>
          <Touche>↵</Touche> ouvrir
        </span>
        <span className="ml-auto">
          <Touche>{estMac() ? '⌘' : 'Ctrl'}</Touche> <Touche>K</Touche> ouvrir / fermer
        </span>
      </div>
    </div>
  )
}

function Touche({ children }: { children: ReactNode }) {
  return <kbd className="rounded bg-zinc-100 px-1 py-px font-sans text-[11px] text-zinc-500">{children}</kbd>
}
