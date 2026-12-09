import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import { AideRaccourcis, BadgeNouveautes, FenetreNouveautes } from './components/Aides'
import { AjoutDialog } from './components/AjoutDialog'
import { FicheCreatrice } from './components/FicheCreatrice'
import { Palette } from './components/Palette'
import { RefusDialog } from './components/RefusDialog'
import { Card, IconLune, IconRecherche, IconSoleil, Spinner, Squelette, useV2 } from './components/ui'
import { estMac, surChangementSysteme, themeSombre } from './lib/preferences'
import { Accueil } from './pages/Accueil'
import { Aujourdhui } from './pages/Aujourdhui'
import { Direction } from './pages/Direction'
import { Pipeline } from './pages/Pipeline'
import { Reglages } from './pages/Reglages'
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
  const routeDemandee = useRoute()
  const status = useStore((s) => s.status)
  const v2 = useV2()
  const sombre = useThemeSombre()
  // Les Réglages n'existent qu'en v2 : en v1 l'adresse renvoie à l'accueil, comme au tag v1.
  const route: Route = routeDemandee === 'reglages' && !v2 ? 'accueil' : routeDemandee

  // v2 : ⌘K / Ctrl+K (partout, même dans un champ) et « ? » (hors champs et modales).
  useEffect(() => {
    if (!v2) return
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (st.status === 'ready') st.ouvrirPalette(!st.paletteOuverte)
        return
      }
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return
      e.preventDefault()
      st.ouvrirAide(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [v2])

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
            {status === 'loading' && (v2 ? <ChargementV2 route={route} /> : <Chargement />)}
            {status === 'error' && <ErreurConfig />}
            {status === 'ready' && (
              <>
                {route === 'aujourdhui' && <Aujourdhui />}
                {route === 'pipeline' && <Pipeline />}
                {route === 'direction' && <Direction />}
                {route === 'reglages' && <Reglages />}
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
          {v2 && <Palette />}
        </>
      )}
      {v2 && (
        <>
          <AideRaccourcis />
          <FenetreNouveautes />
        </>
      )}
      <Toaster
        position="bottom-right"
        closeButton
        theme={v2 && sombre ? 'dark' : 'light'}
        toastOptions={{ className: 'font-sans' }}
      />
    </>
  )
}

/** Thème sombre effectif (suit aussi un changement du réglage système). */
function useThemeSombre() {
  const theme = useStore((s) => s.theme)
  const [, rafraichir] = useState(0)
  useEffect(() => surChangementSysteme(() => rafraichir((n) => n + 1)), [])
  return themeSombre(theme)
}

function Entete({ route }: { route: Route }) {
  const espace = lireEspace(route)
  const live = useStore((s) => s.live)
  const status = useStore((s) => s.status)
  const v2 = useV2()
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
                route === o.route || (route === 'reglages' && o.route === 'direction')
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900',
              )}
            >
              {o.label}
            </a>
          ))}
        </nav>
        <div className={clsx('ml-auto flex items-center text-[13px]', v2 ? 'gap-1.5 sm:gap-3' : 'gap-3')}>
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
          {v2 && <OutilsV2 />}
          <a href="#/" className={clsx('text-zinc-500 hover:text-zinc-900', v2 && 'hidden sm:inline')}>
            <span className="hidden sm:inline">{espace === 'direction' ? 'Espace direction' : 'Espace prospection'} · </span>
            Changer
          </a>
        </div>
      </div>
    </header>
  )
}

/** En-tête v2 : recherche (⌘K), thème, nouveautés. */
function OutilsV2() {
  const ouvrirPalette = useStore((s) => s.ouvrirPalette)
  const status = useStore((s) => s.status)
  const choisirTheme = useStore((s) => s.choisirTheme)
  const sombre = useThemeSombre()
  const bouton =
    'inline-flex h-8 items-center justify-center gap-2 rounded-lg text-zinc-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-200/60 hover:text-zinc-900 active:scale-[0.96]'
  return (
    <>
      <span className="hidden lg:block">
        <BadgeNouveautes compact />
      </span>
      <button
        type="button"
        onClick={() => ouvrirPalette(true)}
        disabled={status !== 'ready'}
        aria-label="Rechercher une créatrice ou une action"
        title={`Rechercher (${estMac() ? '⌘' : 'Ctrl+'}K)`}
        className={clsx(bouton, 'w-8 sm:w-auto sm:bg-white sm:pr-1.5 sm:pl-2.5 sm:shadow-xs sm:ring-1 sm:ring-zinc-200 sm:hover:bg-white sm:hover:ring-zinc-300')}
      >
        <IconRecherche />
        <span className="hidden text-zinc-400 sm:inline">Rechercher</span>
        <kbd className="hidden rounded-md bg-zinc-100 px-1.5 py-px font-sans text-[11px] text-zinc-500 sm:inline">
          {estMac() ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      <button
        type="button"
        onClick={() => choisirTheme(sombre ? 'clair' : 'sombre')}
        aria-label={sombre ? 'Passer en mode clair' : 'Passer en mode sombre'}
        title={sombre ? 'Mode clair' : 'Mode sombre'}
        className={clsx(bouton, 'w-8')}
      >
        {sombre ? <IconSoleil /> : <IconLune />}
      </button>
    </>
  )
}

/** v2 : la page se dessine avant les données (pas d'écran vide ni de saut à l'arrivée). */
function ChargementV2({ route }: { route: Route }) {
  return (
    <div aria-busy="true" aria-label="Chargement des données">
      <div className="mb-6 space-y-2">
        <Squelette className="h-8 w-48" />
        <Squelette className="h-4 w-64" />
      </div>
      {route === 'direction' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Card key={i} className="space-y-2 px-4 py-3.5">
              <Squelette className="h-3 w-20" />
              <Squelette className="h-7 w-10" />
            </Card>
          ))}
        </div>
      ) : (
        <Card className="space-y-3 p-5">
          <Squelette className="h-3 w-40" />
          <Squelette className="h-10 w-24" />
          <Squelette className="h-2 w-full" />
        </Card>
      )}
      <Card className="mt-4 divide-y divide-zinc-100">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-5 py-3.5">
            <Squelette className="size-9 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Squelette className="h-3 w-40" />
              <Squelette className="h-3 w-24" />
            </div>
            <Squelette className="h-7 w-20" />
          </div>
        ))}
      </Card>
      <span className="sr-only">
        <Spinner /> Chargement des données…
      </span>
    </div>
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
