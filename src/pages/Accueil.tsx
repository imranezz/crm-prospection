import clsx from 'clsx'
import { useMemo, type ReactNode } from 'react'
import { BadgeNouveautes } from '../components/Aides'
import { IconLune, IconSoleil, useV2 } from '../components/ui'
import { themeSombre, type Version } from '../lib/preferences'
import { dayKey } from '../lib/rules'
import { memoriserEspace, type Espace } from '../router'
import { useStore } from '../store'

const ESPACES: { espace: Espace; href: string; titre: string; role: string; texte: string; icone: ReactNode }[] = [
  {
    espace: 'prospection',
    href: '#/aujourdhui',
    titre: 'Prospection',
    role: 'Espace user',
    texte: 'Ajouter une créatrice, faire ses relances, suivre le pipeline.',
    icone: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 12.5 20 4l-4.5 16-3.5-6.5L4 12.5Z" />
        <path d="m12 13.5 3.5-3.5" />
      </svg>
    ),
  },
  {
    espace: 'direction',
    href: '#/direction',
    titre: 'Direction',
    role: 'Espace admin',
    texte: 'Récap du jour, semaine en cours vs précédente, taux et verdict.',
    icone: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
]

export function Accueil() {
  const status = useStore((s) => s.status)
  const creators = useStore((s) => s.creators)
  const events = useStore((s) => s.events)
  const resume = useMemo(() => {
    const today = dayKey()
    const total = Object.keys(creators).length
    const messages = Object.values(events).filter((e) => e.type === 'message_envoye' && dayKey(e.date) === today).length
    return { total, messages }
  }, [creators, events])

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <BoutonTheme />
      <div className="w-full max-w-xl">
        <div className="mb-10 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto mb-5 size-11" />
          <h1 className="text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">CRM Prospection</h1>
          <p className="mx-auto mt-3 max-w-[46ch] text-[15px] leading-relaxed text-zinc-500">
            Suivi des créatrices contactées : messages, relances, appels et signatures. Sans compte, partagé en temps réel.
          </p>
          <SelecteurVersion />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {ESPACES.map((e) => (
            <a
              key={e.espace}
              href={e.href}
              onClick={() => memoriserEspace(e.espace)}
              className="group flex flex-col rounded-2xl bg-white p-5 shadow-xs ring-1 ring-zinc-200 transition-[transform,box-shadow] duration-150 ease-out hover:shadow-md hover:ring-zinc-300 active:scale-[0.98]"
            >
              <span className="mb-6 flex size-10 items-center justify-center rounded-xl bg-zinc-900 text-white">{e.icone}</span>
              <span className="text-xs font-medium tracking-wide text-zinc-400 uppercase">{e.role}</span>
              <span className="mt-0.5 flex items-center justify-between text-lg font-semibold tracking-[-0.01em]">
                {e.titre}
                <span className="text-zinc-300 transition-[transform,color] duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-zinc-900" aria-hidden>
                  →
                </span>
              </span>
              <span className="mt-1 text-sm leading-relaxed text-zinc-500">{e.texte}</span>
            </a>
          ))}
        </div>

        <p className="mt-8 text-center text-[13px] text-zinc-400 tabular-nums" aria-live="polite">
          {status === 'ready'
            ? `${resume.total} créatrices suivies · ${resume.messages} message${resume.messages > 1 ? 's' : ''} envoyé${resume.messages > 1 ? 's' : ''} aujourd’hui`
            : status === 'loading'
              ? 'Connexion…'
              : 'Base non configurée'}
        </p>
      </div>
    </main>
  )
}

const VERSIONS: { v: Version; label: string; detail: string }[] = [
  { v: '1', label: 'v1', detail: 'L’app d’origine' },
  { v: '2', label: 'v2', detail: 'IA, réglages, ⌘K, mode sombre' },
]

/** v1 / v2 : mémorisé dans le navigateur et reflété dans l'URL (?v=1 / ?v=2) pour la partager. */
function SelecteurVersion() {
  const version = useStore((s) => s.version)
  const choisirVersion = useStore((s) => s.choisirVersion)
  return (
    <div className="mt-6 flex flex-col items-center gap-2.5">
      <fieldset className="inline-flex rounded-[10px] bg-zinc-200/60 p-0.5">
        <legend className="sr-only">Version de l’application</legend>
        {VERSIONS.map((o) => (
          <label
            key={o.v}
            title={o.detail}
            className={clsx(
              'flex h-8 min-w-16 items-center justify-center rounded-lg px-3.5 text-sm font-medium',
              'transition-[background-color,color,box-shadow] duration-150 ease-out has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900',
              version === o.v ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900',
            )}
          >
            <input
              type="radio"
              name="version"
              value={o.v}
              checked={version === o.v}
              onChange={() => choisirVersion(o.v)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </fieldset>
      <div className="flex h-7 items-center gap-2 text-[13px] text-zinc-500">
        {version === '2' ? (
          <BadgeNouveautes />
        ) : (
          <span>Version d’origine · la v2 ajoute l’IA, les réglages et plus</span>
        )}
      </div>
    </div>
  )
}

function BoutonTheme() {
  const v2 = useV2()
  const theme = useStore((s) => s.theme)
  const choisirTheme = useStore((s) => s.choisirTheme)
  if (!v2) return null
  const sombre = themeSombre(theme)
  return (
    <button
      type="button"
      onClick={() => choisirTheme(sombre ? 'clair' : 'sombre')}
      aria-label={sombre ? 'Passer en mode clair' : 'Passer en mode sombre'}
      title={sombre ? 'Mode clair' : 'Mode sombre'}
      className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-lg text-zinc-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-200/60 hover:text-zinc-900 active:scale-[0.96]"
    >
      {sombre ? <IconSoleil /> : <IconLune />}
    </button>
  )
}
