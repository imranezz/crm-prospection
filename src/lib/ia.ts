import { LIMITE_GENERATIONS_HEURE, type TypeMessage } from './partage'

export type ResultatIA =
  | { ok: true; message: string; restant: number }
  | { ok: false; erreur: string; quota?: boolean; restant?: number }

/** Appelle la fonction serveur /api/generate (la clé Anthropic n'est jamais dans le navigateur). */
export async function genererMessage(
  corps: { type: TypeMessage; creatorId?: string; demo?: boolean },
  signal?: AbortSignal,
): Promise<ResultatIA> {
  let r: Response
  try {
    r = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
      signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return { ok: false, erreur: 'Connexion impossible. Vérifie ta connexion et réessaie.' }
  }
  let data: { message?: string; erreur?: string; restant?: number; code?: string } = {}
  try {
    data = await r.json()
  } catch {
    /* réponse non JSON (ex. fonction absente en local) */
  }
  if (r.ok && data.message) return { ok: true, message: data.message, restant: data.restant ?? LIMITE_GENERATIONS_HEURE - 1 }
  if (data.code === 'quota' || r.status === 429) return { ok: false, quota: true, restant: 0, erreur: data.erreur ?? 'Limite de générations atteinte.' }
  if (r.status === 404 && !data.erreur) return { ok: false, erreur: 'Service IA introuvable sur ce serveur.' }
  return { ok: false, erreur: data.erreur ?? `Erreur ${r.status}. Réessaie.` }
}

/** Copie dans le presse-papiers, avec repli pour les navigateurs sans API Clipboard. */
export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte)
    return true
  } catch {
    const zone = document.createElement('textarea')
    zone.value = texte
    zone.setAttribute('readonly', '')
    zone.style.position = 'fixed'
    zone.style.opacity = '0'
    document.body.appendChild(zone)
    zone.select()
    const ok = document.execCommand('copy')
    zone.remove()
    return ok
  }
}

/** Sauvegardes de notes en attente (debounce) : vidées avant une génération pour que l'IA lise la dernière version. */
const notesEnAttente = new Map<string, () => Promise<void>>()

export function enregistrerNotesEnAttente(creatorId: string, vider: (() => Promise<void>) | null) {
  if (vider) notesEnAttente.set(creatorId, vider)
  else notesEnAttente.delete(creatorId)
}

export async function viderNotes(creatorId: string) {
  await notesEnAttente.get(creatorId)?.()
}
