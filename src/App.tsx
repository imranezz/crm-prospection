import clsx from 'clsx'
import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { AjoutDialog } from './components/AjoutDialog'
import { FicheCreatrice } from './components/FicheCreatrice'
import { RefusDialog } from './components/RefusDialog'
import { Spinner } from './components/ui'
import { Accueil } from './pages/Accueil'
import { Aujourdhui } from './pages/Aujourdhui'
import { Direction } from './pages/Direction'
import { Pipeline } from './pages/Pipeline'
import { lireEspace, useRoute, type Espace, type Route } from './router'
import { useStore } from './store'

const ONGLETS: Record<Espace, { route: Route; label: string }[]> = {
  prospection: [
    { route: 'aujourdhui', label: 'Aujourd’hui' },
    { route: 'pipeline', label: 'Pipeline' },
  ],
  direction: [
    { route: 'direction', label: 'Direction' },
    { route: 'pipeline', label: 'Pipeline' },
  ],
}

export default function App() {
  const route = useRoute()
  const status = useStore((s) => s.status)

  // Raccourci « N » : nouvelle créatrice (hors champs de saisie et modales).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return
      if (document.querySelector('dialog[open]')) return
      if ((e.key === 'n' || e.key === 'N') && route !== 'accueil' && useStore.getState().status === 'ready') {
        e.preventDefault()
        useStore.getState().ouvrirAjout(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [route])

  return (
    <>
      {route === 'accueil' ? (
        <Accueil />
      ) : (
        <div className="min-h-dvh">
          <Entete route={route} />
          <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
            {status === 'loading' && <Chargement />}
            {status === 'error' && <ErreurConfig />}
            {status === 'ready' && (
              <>
                {route === 'aujourdhui' && <Aujourdhui />}
                {route === 'pipeline' && <Pipeline />}
                {route === 'direction' && <Direction />}
              </>
            )}
          </main>
        </div>
      )}
      {status === 'ready' && (
        <>
          <AjoutDialog />
          <FicheCreatrice />
          <RefusDialog />
        </>
      )}
      <Toaster position="bottom-right" closeButton toastOptions={{ className: 'font-sans' }} />
    </>
  )
}

function Entete({ route }: { route: Route }) {
  const espace = lireEspace(route)
  const live = useStore((s) => s.live)
  const status = useStore((s) => s.status)
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-zinc-50/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <a href="#/" className="flex shrink-0 items-center gap-2" title="Changer d’espace">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="hidden text-[15px] font-semibold tracking-[-0.01em] md:inline">Prospection</span>
        </a>
        <nav className="flex gap-1 rounded-[10px] bg-zinc-200/60 p-0.5" aria-label="Navigation">
          {ONGLETS[espace].map((o) => (
            <a
              key={o.route}
              href={`#/${o.route}`}
              aria-current={route === o.route ? 'page' : undefined}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                route === o.route ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900',
              )}
            >
              {o.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-[13px]">
          {status === 'ready' && (
            <span
              className={clsx('inline-flex items-center gap-1.5', live ? 'text-emerald-700' : 'text-zinc-400')}
              title={live ? 'Synchronisé en temps réel avec les autres postes' : 'Reconnexion au temps réel…'}
            >
              <span className="relative flex size-2">
                <span className={clsx('relative size-2 rounded-full', live ? 'bg-emerald-500' : 'bg-zinc-300')} />
              </span>
              <span className="hidden sm:inline">{live ? 'En direct' : 'Hors ligne'}</span>
            </span>
          )}
          <a href="#/" className="text-zinc-500 hover:text-zinc-900">
            <span className="hidden sm:inline">{espace === 'direction' ? 'Espace direction' : 'Espace prospection'} · </span>
            Changer
          </a>
        </div>
      </div>
    </header>
  )
}

function Chargement() {
  return (
    <div className="flex h-[50vh] items-center justify-center gap-3 text-sm text-zinc-500">
      <Spinner /> Chargement des données…
    </div>
  )
}

function ErreurConfig() {
  const erreur = useStore((s) => s.erreur)
  const refresh = useStore((s) => s.refresh)
  const config = erreur === 'config'
  return (
    <div className="mx-auto mt-12 max-w-lg rounded-2xl bg-white p-6 shadow-xs ring-1 ring-zinc-200">
      <h1 className="text-lg font-semibold">{config ? 'Configuration Supabase manquante' : 'Impossible de charger les données'}</h1>
      {config ? (
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          Ajoute <code className="rounded bg-zinc-100 px-1">VITE_SUPABASE_URL</code> et{' '}
          <code className="rounded bg-zinc-100 px-1">VITE_SUPABASE_ANON_KEY</code> dans <code>.env.local</code> (en local) ou dans
          les variables d’environnement Vercel, puis redéploie.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-zinc-600">{erreur}</p>
          <button
            onClick={() => void refresh()}
            className="mt-4 h-9 rounded-lg bg-zinc-900 px-3.5 text-sm font-medium text-white active:scale-[0.97]"
          >
            Réessayer
          </button>
        </>
      )}
    </div>
  )
}
