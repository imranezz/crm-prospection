import { libelleMotif, REGLES_V1, type Reglages } from './reglages'
import { addDays, dayKey } from './rules'
import type { Creator, CrmEvent, EventType, Motif } from './types'

export type Compteurs = Record<EventType, number>

const vide = (): Compteurs => ({
  message_envoye: 0,
  relance: 0,
  reponse: 0,
  appel_prevu: 0,
  signee: 0,
  refusee: 0,
})

/** Compte les events par jour (clé AAAA-MM-JJ locale). */
export function parJour(events: CrmEvent[]): Map<string, Compteurs> {
  const map = new Map<string, Compteurs>()
  for (const e of events) {
    const k = dayKey(e.date)
    let c = map.get(k)
    if (!c) map.set(k, (c = vide()))
    c[e.type]++
  }
  return map
}

/** Somme des compteurs entre deux jours inclus. */
export function somme(jours: Map<string, Compteurs>, de: string, a: string): Compteurs {
  const total = vide()
  for (let k = de; k <= a; k = addDays(k, 1)) {
    const c = jours.get(k)
    if (!c) continue
    for (const t of Object.keys(total) as EventType[]) total[t] += c[t]
  }
  return total
}

export interface Taux {
  reponse: number | null
  appel: number | null
  signature: number | null
  conversion: number | null
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : null)

export function taux(c: Compteurs): Taux {
  return {
    reponse: ratio(c.reponse, c.message_envoye),
    appel: ratio(c.appel_prevu, c.reponse),
    signature: ratio(c.signee, c.appel_prevu),
    conversion: ratio(c.signee, c.message_envoye),
  }
}

export const OBJECTIFS: Taux = { reponse: 0.25, appel: 0.35, signature: 0.35, conversion: 0.03 }

export const TAUX_INFO: Record<keyof Taux, { label: string; formule: string; conseil: string }> = {
  reponse: {
    label: 'Taux de réponse',
    formule: 'réponses / messages',
    conseil: 'Le premier message accroche peu : tester une nouvelle accroche et mieux cibler les profils.',
  },
  appel: {
    label: 'Taux d’appel',
    formule: 'appels / réponses',
    conseil: 'Les réponses débouchent peu sur un appel : proposer un créneau dès la première réponse.',
  },
  signature: {
    label: 'Taux de signature',
    formule: 'signatures / appels',
    conseil: 'Les appels signent peu : arriver avec des résultats chiffrés et mieux défendre la commission.',
  },
  conversion: {
    label: 'Conversion globale',
    formule: 'signatures / messages',
    conseil: 'L’entonnoir global convertit peu : identifier l’étape qui décroche ci-dessus.',
  },
}

export interface Semaine {
  debut: string
  fin: string
  prevDebut: string
  prevFin: string
  cur: Compteurs
  prev: Compteurs
  tauxCur: Taux
  tauxPrev: Taux
}

export function semaine(jours: Map<string, Compteurs>, today = dayKey()): Semaine {
  const debut = addDays(today, -6)
  const prevFin = addDays(today, -7)
  const prevDebut = addDays(today, -13)
  const cur = somme(jours, debut, today)
  const prev = somme(jours, prevDebut, prevFin)
  return { debut, fin: today, prevDebut, prevFin, cur, prev, tauxCur: taux(cur), tauxPrev: taux(prev) }
}

export interface Verdict {
  ton: 'ok' | 'ajuster' | 'neutre'
  titre: string
  resume: string
  points: string[]
}

const pct = (r: number) => `${Math.round(r * 100)} %`

/** `regles` : objectif du jour et libellés des motifs (Réglages en v2, valeurs d'origine en v1). */
export function verdict(
  s: Semaine,
  motifTop: { motif: Motif; n: number } | null,
  regles: Pick<Reglages, 'objectif_jour' | 'motifs'> = REGLES_V1,
): Verdict {
  const { cur, tauxCur, tauxPrev } = s
  if (cur.message_envoye === 0) {
    return {
      ton: 'neutre',
      titre: 'Pas encore assez de données',
      resume: 'Aucun message envoyé sur les 7 derniers jours : le verdict apparaîtra dès les premiers envois.',
      points: [],
    }
  }

  const etapes = (['reponse', 'appel', 'signature'] as const).filter((k) => tauxCur[k] !== null)
  const faibles = etapes
    .filter((k) => (tauxCur[k] as number) < OBJECTIFS[k]!)
    .sort((a, b) => (tauxCur[a] as number) / OBJECTIFS[a]! - (tauxCur[b] as number) / OBJECTIFS[b]!)

  const points: string[] = []
  const conv = tauxCur.conversion
  if (conv !== null) {
    const prev = tauxPrev.conversion
    const ecart = prev === null ? '' : ` (${formatEcart(conv - prev)} vs semaine précédente)`
    points.push(`Conversion globale : ${(conv * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %${ecart}.`)
  }
  for (const k of etapes) {
    const p = tauxPrev[k]
    const v = tauxCur[k] as number
    if (p !== null && Math.abs(v - p) >= 0.1) {
      points.push(`${TAUX_INFO[k].label} ${v > p ? 'en hausse' : 'en baisse'} : ${pct(p)} → ${pct(v)}.`)
    }
  }
  const moyenne = cur.message_envoye / 7
  points.push(
    `Rythme : ${moyenne.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} messages/jour en moyenne (objectif ${regles.objectif_jour}).`,
  )
  if (motifTop) points.push(`Motif d’arrêt n°1 : ${libelleMotif(motifTop.motif, regles.motifs).toLowerCase()} (${motifTop.n}).`)
  if (cur.message_envoye < 20) {
    points.push(`Échantillon réduit (${cur.message_envoye} messages) : tendance à confirmer la semaine prochaine.`)
  }

  const lecture = etapes.map((k) => `${pct(tauxCur[k] as number)} ${LIBELLE_COURT[k]}`).join(', ')

  if (faibles.length === 0) {
    return {
      ton: 'ok',
      titre: 'La stratégie fonctionne',
      resume: `Sur 7 jours : ${lecture}. Toutes les étapes sont au-dessus des objectifs.`,
      points,
    }
  }
  const pire = faibles[0]
  return {
    ton: 'ajuster',
    titre: `À ajuster : ${TAUX_INFO[pire].label.toLowerCase()}`,
    resume: `${TAUX_INFO[pire].label} à ${pct(tauxCur[pire] as number)} pour un objectif de ${pct(OBJECTIFS[pire]!)}. ${TAUX_INFO[pire].conseil}`,
    points: [
      ...faibles.slice(1).map((k) => `${TAUX_INFO[k].label} aussi sous l’objectif (${pct(tauxCur[k] as number)} / ${pct(OBJECTIFS[k]!)}).`),
      ...points,
    ],
  }
}

const LIBELLE_COURT = { reponse: 'de réponse', appel: 'd’appel', signature: 'de signature' } as const

function formatEcart(d: number): string {
  const pts = Math.round(d * 1000) / 10
  if (pts === 0) return 'stable'
  return `${pts > 0 ? '+' : '−'}${Math.abs(pts).toLocaleString('fr-FR')} pt${Math.abs(pts) >= 2 ? 's' : ''}`
}

export function repartitionMotifs(creators: Creator[]): { motif: Motif; n: number }[] {
  const map = new Map<Motif, number>()
  for (const c of creators) {
    if (c.etape !== 'refusee') continue
    const m = c.motif_arret ?? 'autre'
    map.set(m, (map.get(m) ?? 0) + 1)
  }
  return [...map.entries()].map(([motif, n]) => ({ motif, n })).sort((a, b) => b.n - a.n)
}

/** Série des 14 derniers jours (plus ancien → aujourd'hui). */
export function serie14(jours: Map<string, Compteurs>, today = dayKey()) {
  return Array.from({ length: 14 }, (_, i) => {
    const k = addDays(today, i - 13)
    return { jour: k, ...(jours.get(k) ?? vide()) }
  })
}
