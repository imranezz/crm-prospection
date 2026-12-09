import { ETAPE_LABEL } from './partage'
import type { Creator, CrmEvent, Etape, EventType, MotifConnu, Plateforme, PlateformeConnue } from './types'

export { ETAPE_LABEL }

export const OBJECTIF_JOUR = 30
/** Contactée sans réponse depuis N jours → à relancer */
export const DELAI_RELANCE_JOURS = 2
/** Après N relances sans réponse → proposer « refusée, pas de réponse » */
export const MAX_RELANCES = 2

export const PLATEFORMES: PlateformeConnue[] = ['Instagram', 'TikTok', 'Twitter', 'Reddit']

export const ETAPES: Etape[] = ['contactee', 'a_repondu', 'appel_prevu', 'signee', 'refusee']

export const MOTIFS: MotifConnu[] = [
  'pas_de_reponse',
  'deja_en_agence',
  'commission_trop_elevee',
  'pas_interessee',
  'pas_le_bon_moment',
  'autre',
]

export const MOTIF_LABEL: Record<MotifConnu, string> = {
  pas_de_reponse: 'Pas de réponse',
  deja_en_agence: 'Déjà en agence',
  commission_trop_elevee: 'Commission trop élevée',
  pas_interessee: 'Pas intéressée',
  pas_le_bon_moment: 'Pas le bon moment',
  autre: 'Autre',
}

export const EVENT_LABEL: Record<EventType, string> = {
  message_envoye: 'Message envoyé',
  relance: 'Relance',
  reponse: 'Réponse',
  appel_prevu: 'Appel prévu',
  signee: 'Signée',
  refusee: 'Refusée',
}

/** Position dans l'entonnoir linéaire (refusée est hors entonnoir). */
const NIVEAU: Record<Exclude<Etape, 'refusee'>, number> = {
  contactee: 0,
  a_repondu: 1,
  appel_prevu: 2,
  signee: 3,
}
const EVENT_DU_NIVEAU: Record<number, EventType> = { 1: 'reponse', 2: 'appel_prevu', 3: 'signee' }
const NIVEAU_DE_EVENT: Partial<Record<EventType, number>> = { reponse: 1, appel_prevu: 2, signee: 3 }

/* ------------------------------------------------------------------ dates */

const pad = (n: number) => String(n).padStart(2, '0')

/** AAAA-MM-JJ dans le fuseau du navigateur. */
export function dayKey(d: Date | string = new Date()): string {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

export function diffDays(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86_400_000)
}

/* -------------------------------------------------------------- relances */

export type RelanceStatut = 'retard' | 'aujourdhui' | 'plus_tard'

export function relanceStatut(c: Creator, today = dayKey()): RelanceStatut | null {
  if (c.etape !== 'contactee' || !c.prochaine_relance) return null
  if (c.prochaine_relance < today) return 'retard'
  if (c.prochaine_relance === today) return 'aujourdhui'
  return 'plus_tard'
}

export function joursDeRetard(c: Creator, today = dayKey()): number {
  return c.prochaine_relance ? Math.max(0, diffDays(today, c.prochaine_relance)) : 0
}

/** N relances faites (2 par défaut), toujours sans réponse et de nouveau à échéance → proposer refusée. */
export function proposerRefus(c: Creator, today = dayKey(), maxRelances = MAX_RELANCES): boolean {
  const s = relanceStatut(c, today)
  return c.nb_relances >= maxRelances && (s === 'retard' || s === 'aujourdhui')
}

/* --------------------------------------------- changement d'étape → events */

export interface PlanEtape {
  aCreer: EventType[]
  aSupprimer: CrmEvent[]
}

/**
 * Calcule les events à créer / supprimer pour passer une créatrice à `cible`.
 * - En avançant, on crée l'event de chaque étape franchie (ex. contactée → appel prévu
 *   crée « réponse » + « appel prévu ») : les taux restent cohérents.
 * - En reculant (correction), on retire les events des étapes annulées.
 * - Refusée ajoute un event « refusée » ; quitter refusée le retire.
 */
export function planChangementEtape(events: CrmEvent[], cible: Etape): PlanEtape {
  const refus = events.filter((e) => e.type === 'refusee')
  if (cible === 'refusee') {
    return { aCreer: refus.length ? [] : ['refusee'], aSupprimer: [] }
  }
  const atteint = events.reduce((max, e) => Math.max(max, NIVEAU_DE_EVENT[e.type] ?? 0), 0)
  const vise = NIVEAU[cible]
  const aCreer: EventType[] = []
  for (let n = atteint + 1; n <= vise; n++) aCreer.push(EVENT_DU_NIVEAU[n])
  const aSupprimer = [
    ...refus,
    ...events.filter((e) => {
      const n = NIVEAU_DE_EVENT[e.type]
      return n !== undefined && n > vise
    }),
  ]
  return { aCreer, aSupprimer }
}

/* ---------------------------------------------------------- saisie rapide */

const URL_PATTERNS: { plateforme: PlateformeConnue; re: RegExp }[] = [
  { plateforme: 'Instagram', re: /instagram\.com\/([A-Za-z0-9._]+)/i },
  { plateforme: 'TikTok', re: /tiktok\.com\/@([A-Za-z0-9._-]+)/i },
  { plateforme: 'Twitter', re: /(?:twitter|x)\.com\/([A-Za-z0-9_]+)/i },
  { plateforme: 'Reddit', re: /reddit\.com\/(?:u|user)\/([A-Za-z0-9_-]+)/i },
]

const RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'stories', 'home', 'i', 'search', 'video'])

/** Reconnaît un lien de profil collé : renvoie plateforme + pseudo. */
export function parseProfil(texte: string): { plateforme: Plateforme; pseudo: string; lien: string } | null {
  const t = texte.trim()
  for (const { plateforme, re } of URL_PATTERNS) {
    const m = t.match(re)
    if (m && !RESERVED.has(m[1].toLowerCase())) {
      const lien = /^https?:\/\//i.test(t) ? t.split(/[?#]/)[0] : `https://${t.split(/[?#]/)[0]}`
      return { plateforme, pseudo: m[1], lien }
    }
  }
  return null
}

export function lienParDefaut(plateforme: Plateforme, pseudo: string): string {
  switch (plateforme) {
    case 'Instagram':
      return `https://www.instagram.com/${pseudo}`
    case 'TikTok':
      return `https://www.tiktok.com/@${pseudo}`
    case 'Twitter':
      return `https://x.com/${pseudo}`
    case 'Reddit':
      return `https://www.reddit.com/user/${pseudo}`
    default:
      // Plateforme ajoutée dans les Réglages : pas de lien deviné.
      return ''
  }
}

export function nettoyerPseudo(p: string): string {
  return p.trim().replace(/^@+/, '').replace(/^u\//i, '').replace(/\s+/g, '')
}

/** « 48k », « 48,2 k », « 1.2M », « 48 200 » → nombre. */
export function parseAbonnes(texte: string): number | null {
  const t = texte.trim().toLowerCase().replace(/\s| | /g, '')
  if (!t) return null
  const m = t.match(/^(\d+(?:[.,]\d+)?)([km])?$/)
  if (!m) return null
  // « 48.200 » ou « 48,200 » sans suffixe = séparateur de milliers
  const milliers = !m[2] && /^\d+[.,]\d{3}$/.test(m[1])
  const base = milliers ? parseInt(m[1].replace(/[.,]/, ''), 10) : parseFloat(m[1].replace(',', '.'))
  const mult = m[2] === 'k' ? 1_000 : m[2] === 'm' ? 1_000_000 : 1
  const n = Math.round(base * mult)
  return Number.isFinite(n) ? n : null
}
