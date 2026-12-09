import { dayKey, diffDays } from './rules'

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
const entier = new Intl.NumberFormat('fr-FR')
const pourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 })
const pluralRules = new Intl.PluralRules('fr-FR')

export const fmtAbonnes = (n: number | null) => (n == null ? '—' : compact.format(n))
export const fmtEntier = (n: number) => entier.format(n)
export const fmtPct = (r: number | null) => (r == null ? '—' : pourcent.format(r))

/** Écart en points de pourcentage, signé : « +3 pts », « −2 pts ». */
export function fmtPoints(delta: number | null): string {
  if (delta == null) return '—'
  const pts = Math.round(delta * 100)
  if (pts === 0) return '='
  return `${pts > 0 ? '+' : '−'}${Math.abs(pts)} pt${Math.abs(pts) > 1 ? 's' : ''}`
}

export function fmtDelta(n: number): string {
  if (n === 0) return '='
  return `${n > 0 ? '+' : '−'}${Math.abs(n)}`
}

/** plural(3, 'relance') → « 3 relances » (0 et 1 au singulier en français). */
export function plural(n: number, un: string, plusieurs = `${un}s`): string {
  return `${entier.format(n)} ${pluralRules.select(n) === 'one' ? un : plusieurs}`
}

const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const jourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const dateCourte = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

export const fmtJourLong = (d: Date = new Date()) => jourLong.format(d)
export const fmtHeure = (iso: string) => heure.format(new Date(iso))

/** Date + heure d'un event : « aujourd'hui 14:05 », « hier 09:30 », « mar. 2 déc. 14:05 ». */
export function fmtDateHeure(iso: string): string {
  const d = new Date(iso)
  const ecart = diffDays(dayKey(), dayKey(d))
  if (ecart === 0) return `aujourd’hui ${heure.format(d)}`
  if (ecart === 1) return `hier ${heure.format(d)}`
  return `${jourCourt.format(d)} ${heure.format(d)}`
}

/** « à l'instant », « il y a 3 h », « il y a 2 j », puis date absolue après une semaine. */
export function fmtIlYa(iso: string): string {
  const d = new Date(iso)
  const minutes = Math.round((Date.now() - d.getTime()) / 60_000)
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  const jours = diffDays(dayKey(), dayKey(d))
  if (jours === 0) return `il y a ${Math.round(minutes / 60)} h`
  if (jours === 1) return 'hier'
  if (jours < 7) return `il y a ${jours} j`
  return `le ${dateCourte.format(d)}`
}

/** Date de relance (AAAA-MM-JJ) en clair. */
export function fmtJourRelance(key: string): string {
  const ecart = diffDays(key, dayKey())
  if (ecart === 0) return 'aujourd’hui'
  if (ecart === 1) return 'demain'
  if (ecart === -1) return 'hier'
  const [y, m, d] = key.split('-').map(Number)
  return jourCourt.format(new Date(y, m - 1, d))
}

export function fmtJourAxe(key: string): { jour: string; date: string } {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return {
    jour: new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' }).format(date),
    date: String(d),
  }
}

export function fmtJourComplet(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return jourLong.format(new Date(y, m - 1, d))
}
