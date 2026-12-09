import { useMemo, type ReactNode } from 'react'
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
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-10 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto mb-5 size-11" />
          <h1 className="text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">CRM Prospection</h1>
          <p className="mx-auto mt-3 max-w-[46ch] text-[15px] leading-relaxed text-zinc-500">
            Suivi des créatrices contactées : messages, relances, appels et signatures. Sans compte, partagé en temps réel.
          </p>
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
