import clsx from 'clsx'
import { useState, type ReactNode } from 'react'
import { estMac, marquerNouveautesVues, nouveautesVues } from '../lib/preferences'
import { LIMITE_GENERATIONS_HEURE } from '../lib/partage'
import { useStore } from '../store'
import { Modal } from './Modal'
import {
  Button,
  IconCadeau,
  IconClavier,
  IconClose,
  IconEtincelle,
  IconLune,
  IconRecherche,
  IconReglages,
  IconTelecharger,
} from './ui'

function Touche({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-zinc-100 px-1.5 font-sans text-xs font-medium text-zinc-700 ring-1 ring-zinc-200">
      {children}
    </kbd>
  )
}

function EnteteModale({ titre, sousTitre, onClose }: { titre: string; sousTitre?: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5">
      <div>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{titre}</h2>
        {sousTitre && <p className="mt-0.5 text-[13px] text-zinc-500">{sousTitre}</p>}
      </div>
      <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fermer" className="-mt-1 -mr-2">
        <IconClose />
      </Button>
    </div>
  )
}

/* -------------------------------------------------------------- raccourcis */

export function AideRaccourcis() {
  const ouverte = useStore((s) => s.aideOuverte)
  const ouvrirAide = useStore((s) => s.ouvrirAide)
  const cmd = estMac() ? '⌘' : 'Ctrl'
  const groupes: { titre: string; lignes: [ReactNode, string][] }[] = [
    {
      titre: 'Partout',
      lignes: [
        [
          <>
            <Touche>{cmd}</Touche> <Touche>K</Touche>
          </>,
          'Chercher une créatrice ou lancer une action',
        ],
        [<Touche>N</Touche>, 'Ajouter une créatrice'],
        [<Touche>?</Touche>, 'Afficher cette aide'],
        [<Touche>Échap</Touche>, 'Fermer la fenêtre ou la fiche'],
      ],
    },
    {
      titre: 'Pipeline',
      lignes: [[<Touche>/</Touche>, 'Aller dans la recherche']],
    },
    {
      titre: 'Fenêtres',
      lignes: [
        [<Touche>↵</Touche>, 'Ajouter la créatrice et enchaîner la suivante'],
        [
          <>
            <Touche>1</Touche> … <Touche>9</Touche>
          </>,
          'Choisir le motif d’arrêt',
        ],
        [
          <>
            <Touche>↑</Touche> <Touche>↓</Touche>
          </>,
          'Naviguer dans la palette',
        ],
      ],
    },
  ]
  return (
    <Modal open={ouverte} onClose={() => ouvrirAide(false)} label="Raccourcis clavier">
      <EnteteModale titre="Raccourcis clavier" sousTitre="Hors des champs de saisie." onClose={() => ouvrirAide(false)} />
      <div className="space-y-4 px-5 pt-4 pb-5">
        {groupes.map((g) => (
          <section key={g.titre}>
            <h3 className="mb-1.5 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{g.titre}</h3>
            <dl className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-200/80">
              {g.lignes.map(([touches, texte]) => (
                <div key={texte} className="flex items-center justify-between gap-4 px-3 py-2">
                  <dt className="text-sm text-zinc-700">{texte}</dt>
                  <dd className="flex shrink-0 items-center gap-1 text-zinc-400">{touches}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className="text-[13px] text-zinc-500">
          Astuce : dans la fenêtre d’ajout, coller le lien d’un profil remplit le pseudo et la plateforme.
        </p>
      </div>
    </Modal>
  )
}

/* -------------------------------------------------------------- nouveautés */

export const NOUVEAUTES: { icone: ReactNode; titre: string; texte: string }[] = [
  {
    icone: <IconEtincelle />,
    titre: 'Messages rédigés par l’IA',
    texte: `Dans chaque fiche : premier contact, relance 1 ou relance 2, à retoucher puis copier. ${LIMITE_GENERATIONS_HEURE} générations par heure.`,
  },
  {
    icone: <IconReglages />,
    titre: 'Réglages partagés',
    texte: 'Objectif du jour, délai de relance, relances avant abandon, motifs, plateformes et prompt IA. Depuis la vue Direction.',
  },
  {
    icone: <IconRecherche />,
    titre: 'Palette de commandes',
    texte: '⌘K ou Ctrl+K pour retrouver une créatrice ou lancer une action sans la souris.',
  },
  {
    icone: <IconLune />,
    titre: 'Mode sombre',
    texte: 'Suit le réglage du système, ou le bouton de l’en-tête. Le choix est mémorisé.',
  },
  {
    icone: <IconTelecharger />,
    titre: 'Export CSV',
    texte: 'Le pipeline tel qu’il est filtré, prêt à ouvrir dans Excel.',
  },
  {
    icone: <IconClavier />,
    titre: 'Raccourcis et finitions',
    texte: '« ? » liste les raccourcis. États vides et chargements plus clairs.',
  },
]

export function FenetreNouveautes() {
  const ouverte = useStore((s) => s.nouveautesOuvertes)
  const ouvrir = useStore((s) => s.ouvrirNouveautes)
  return (
    <Modal open={ouverte} onClose={() => ouvrir(false)} label="Nouveautés de la v2" className="sm:w-[520px]">
      <EnteteModale titre="Nouveautés de la v2" sousTitre="Tout est actif dans cette version." onClose={() => ouvrir(false)} />
      <ul className="space-y-3 px-5 pt-4 pb-5">
        {NOUVEAUTES.map((n) => (
          <li key={n.titre} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">{n.icone}</span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{n.titre}</span>
              <span className="block text-[13px] leading-relaxed text-zinc-500">{n.texte}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-end border-t border-zinc-100 px-5 py-3">
        <Button variant="primary" onClick={() => ouvrir(false)}>
          C’est noté
        </Button>
      </div>
    </Modal>
  )
}

/** Badge « Nouveautés » : un point tant que la liste n'a pas été ouverte. */
export function BadgeNouveautes({ className, compact }: { className?: string; compact?: boolean }) {
  const ouvrir = useStore((s) => s.ouvrirNouveautes)
  const [vues, setVues] = useState(nouveautesVues)
  return (
    <button
      type="button"
      onClick={() => {
        marquerNouveautesVues()
        setVues(true)
        ouvrir(true)
      }}
      className={clsx(
        'inline-flex h-7 items-center gap-1.5 rounded-full bg-violet-50 px-2.5 text-xs font-medium text-violet-800 ring-1 ring-violet-200/70',
        'transition-[background-color,transform] duration-150 ease-out hover:bg-violet-100 active:scale-[0.97]',
        className,
      )}
    >
      {!vues && <span className="size-1.5 rounded-full bg-violet-500" aria-label="non lues" />}
      <IconCadeau className="size-3.5" />
      {compact ? 'Nouveautés' : `Nouveautés · ${NOUVEAUTES.length}`}
    </button>
  )
}
