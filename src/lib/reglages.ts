import { DELAI_RELANCE_JOURS, MAX_RELANCES, MOTIF_LABEL, MOTIFS, OBJECTIF_JOUR, PLATEFORMES } from './rules'
import type { Motif } from './types'

export interface MotifDef {
  cle: Motif
  label: string
}

/** Réglages partagés (table `settings`, une seule ligne). */
export interface Reglages {
  objectif_jour: number
  delai_relance_jours: number
  max_relances: number
  motifs: MotifDef[]
  plateformes: string[]
  /** Vide = prompt par défaut. */
  prompt_ia: string
  updated_at?: string
}

/** Les règles de la v1, figées : c'est aussi la valeur par défaut des Réglages. */
export const REGLES_V1: Reglages = {
  objectif_jour: OBJECTIF_JOUR,
  delai_relance_jours: DELAI_RELANCE_JOURS,
  max_relances: MAX_RELANCES,
  motifs: MOTIFS.map((cle) => ({ cle, label: MOTIF_LABEL[cle] })),
  plateformes: [...PLATEFORMES],
  prompt_ia: '',
}

/** Utilisés par les règles de relance : ni supprimables ni renommables. */
export const MOTIFS_VERROUILLES: Motif[] = ['pas_de_reponse', 'autre']

export const BORNES = {
  objectif_jour: { min: 1, max: 500 },
  delai_relance_jours: { min: 1, max: 30 },
  max_relances: { min: 0, max: 10 },
} as const

const entier = (v: unknown, min: number, max: number, defaut: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : defaut

/** Lit une ligne `settings` en se protégeant d'une valeur inattendue (retour aux valeurs v1). */
export function normaliserReglages(row: unknown): Reglages {
  const r = (row ?? {}) as Record<string, unknown>
  const motifs = Array.isArray(r.motifs)
    ? (r.motifs as unknown[]).filter(
        (m): m is MotifDef =>
          typeof m === 'object' && m !== null && typeof (m as MotifDef).cle === 'string' && typeof (m as MotifDef).label === 'string',
      )
    : []
  for (const cle of MOTIFS_VERROUILLES)
    if (!motifs.some((m) => m.cle === cle)) motifs.push({ cle, label: MOTIF_LABEL[cle as keyof typeof MOTIF_LABEL] })
  const plateformes = Array.isArray(r.plateformes)
    ? (r.plateformes as unknown[]).filter((p): p is string => typeof p === 'string' && p.trim() !== '')
    : []
  return {
    objectif_jour: entier(r.objectif_jour, BORNES.objectif_jour.min, BORNES.objectif_jour.max, OBJECTIF_JOUR),
    delai_relance_jours: entier(r.delai_relance_jours, BORNES.delai_relance_jours.min, BORNES.delai_relance_jours.max, DELAI_RELANCE_JOURS),
    max_relances: entier(r.max_relances, BORNES.max_relances.min, BORNES.max_relances.max, MAX_RELANCES),
    motifs,
    plateformes: plateformes.length ? plateformes : [...PLATEFORMES],
    prompt_ia: typeof r.prompt_ia === 'string' ? r.prompt_ia : '',
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  }
}

/** « trop_jeune » → « Trop jeune » (motif supprimé des Réglages mais encore utilisé). */
const humaniser = (cle: string) => {
  const t = cle.replace(/_+/g, ' ').trim()
  return t ? t[0].toUpperCase() + t.slice(1) : 'Autre'
}

export function libelleMotif(cle: Motif | null | undefined, motifs: MotifDef[]): string {
  if (!cle) return 'Refusée'
  return motifs.find((m) => m.cle === cle)?.label ?? MOTIF_LABEL[cle as keyof typeof MOTIF_LABEL] ?? humaniser(cle)
}

/** Clé stable pour un nouveau motif : « Trop jeune » → « trop_jeune ». */
export function cleMotif(label: string, existants: MotifDef[]): Motif {
  const base =
    label
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 36) || 'motif'
  let cle = base
  for (let i = 2; existants.some((m) => m.cle === cle); i++) cle = `${base}_${i}`
  return cle
}

/** Liste à proposer dans un select : la liste des Réglages + la valeur actuelle si elle n'y est plus. */
export function avecValeur<T>(liste: T[], valeur: T | null | undefined, egal: (a: T, b: T) => boolean = Object.is): T[] {
  return valeur == null || liste.some((x) => egal(x, valeur)) ? liste : [...liste, valeur]
}
