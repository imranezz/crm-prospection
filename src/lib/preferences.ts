/**
 * Préférences du navigateur : version de l'app (v1 / v2) et thème.
 * Le même code est dupliqué en ligne dans index.html pour poser le thème avant le premier affichage.
 */

export type Version = '1' | '2'
export type Theme = 'systeme' | 'clair' | 'sombre'

const CLE_VERSION = 'crm-version'
const CLE_THEME = 'crm-theme'
const CLE_NOUVEAUTES = 'crm-nouveautes-vues'

const lireLocal = (cle: string) => {
  try {
    return localStorage.getItem(cle)
  } catch {
    return null
  }
}
const ecrireLocal = (cle: string, v: string) => {
  try {
    localStorage.setItem(cle, v)
  } catch {
    /* navigation privée : on garde l'état en mémoire */
  }
}

/** ?v=1 / ?v=2 dans l'URL l'emporte (lien partagé), sinon le dernier choix, sinon v1. */
export function lireVersionInitiale(): Version {
  const p = new URLSearchParams(window.location.search).get('v')
  if (p === '1' || p === '2') {
    ecrireLocal(CLE_VERSION, p)
    return p
  }
  return lireLocal(CLE_VERSION) === '2' ? '2' : '1'
}

export function memoriserVersion(v: Version) {
  ecrireLocal(CLE_VERSION, v)
  refleterVersionDansUrl(v)
}

/** Garde ?v= à jour dans la barre d'adresse : l'URL copiée ouvre la même version. */
export function refleterVersionDansUrl(v: Version) {
  const url = new URL(window.location.href)
  if (url.searchParams.get('v') === v) return
  url.searchParams.set('v', v)
  window.history.replaceState(window.history.state, '', url)
}

export function lireTheme(): Theme {
  const t = lireLocal(CLE_THEME)
  return t === 'clair' || t === 'sombre' ? t : 'systeme'
}

export function memoriserTheme(t: Theme) {
  ecrireLocal(CLE_THEME, t)
}

const requeteSombre = () => window.matchMedia('(prefers-color-scheme: dark)')

export function themeSombre(t: Theme): boolean {
  return t === 'sombre' || (t === 'systeme' && requeteSombre().matches)
}

/** Pose (ou retire) la classe .dark sans animer toutes les couleurs pendant la bascule. */
export function appliquerTheme(version: Version, theme: Theme) {
  const sombre = version === '2' && themeSombre(theme)
  const html = document.documentElement
  if (html.classList.contains('dark') === sombre) return
  html.classList.add('sans-transition')
  html.classList.toggle('dark', sombre)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sombre ? '#0c0c0e' : '#fafafa')
  void html.offsetHeight
  requestAnimationFrame(() => html.classList.remove('sans-transition'))
}

/** Abonnement au thème du système ; renvoie la fonction de désabonnement. */
export function surChangementSysteme(cb: () => void): () => void {
  const q = requeteSombre()
  q.addEventListener('change', cb)
  return () => q.removeEventListener('change', cb)
}

export function nouveautesVues(): boolean {
  return lireLocal(CLE_NOUVEAUTES) === '2'
}

export function marquerNouveautesVues() {
  ecrireLocal(CLE_NOUVEAUTES, '2')
}

export const estMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
