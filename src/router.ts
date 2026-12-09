import { useEffect, useState } from 'react'

export type Route = 'accueil' | 'aujourdhui' | 'pipeline' | 'direction' | 'reglages'
export type Espace = 'prospection' | 'direction'

const ROUTES: Route[] = ['aujourdhui', 'pipeline', 'direction', 'reglages']
const CLE_ESPACE = 'crm-espace'

function lire(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0]
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'accueil'
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(lire)
  useEffect(() => {
    const on = () => {
      setRoute(lire())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function lireEspace(route: Route): Espace {
  if (route === 'aujourdhui') return 'prospection'
  if (route === 'direction' || route === 'reglages') return 'direction'
  return (localStorage.getItem(CLE_ESPACE) as Espace | null) ?? 'prospection'
}

export function memoriserEspace(e: Espace) {
  localStorage.setItem(CLE_ESPACE, e)
}
