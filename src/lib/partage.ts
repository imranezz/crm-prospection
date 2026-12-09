/**
 * Code partagé entre le navigateur et la fonction serveur `api/generate.ts`.
 * Aucune dépendance (ni import) : le serveur l'embarque tel quel.
 */

export type EtapeCle = 'contactee' | 'a_repondu' | 'appel_prevu' | 'signee' | 'refusee'

export const ETAPE_LABEL: Record<EtapeCle, string> = {
  contactee: 'Contactée',
  a_repondu: 'A répondu',
  appel_prevu: 'Appel prévu',
  signee: 'Signée',
  refusee: 'Refusée',
}

/* ------------------------------------------------------------ génération */

export type TypeMessage = 'premier_contact' | 'relance_1' | 'relance_2'

export const TYPES_MESSAGE: { cle: TypeMessage; label: string; consigne: string }[] = [
  {
    cle: 'premier_contact',
    label: 'Premier contact',
    consigne:
      'Premier message : elle ne nous connaît pas encore. Accroche personnalisée, présente l’agence en une phrase, termine par une question simple.',
  },
  {
    cle: 'relance_1',
    label: 'Relance 1',
    consigne:
      'Première relance : elle n’a pas répondu au premier message. Rappel léger avec un angle différent, sans reproche.',
  },
  {
    cle: 'relance_2',
    label: 'Relance 2',
    consigne: 'Deuxième et dernière relance : très court, porte ouverte, aucune pression.',
  },
]

export const LIMITE_GENERATIONS_HEURE = 20

/** Variables utilisables dans le prompt des Réglages. */
export const VARIABLES: { cle: string; description: string }[] = [
  { cle: 'pseudo', description: 'Pseudo, sans @' },
  { cle: 'plateforme', description: 'Instagram, TikTok…' },
  { cle: 'abonnés', description: 'Ex. 48,2 k' },
  { cle: 'étape', description: 'Contactée, A répondu…' },
  { cle: 'notes', description: 'Notes de la fiche' },
  { cle: 'relances', description: 'Relances déjà envoyées' },
]

export const PROMPT_MAX = 4000

export const PROMPT_DEFAUT = `Tu écris au nom d’une agence qui accompagne des créatrices de contenu : gestion du compte, stratégie, croissance de leurs revenus.

Rédige un message privé pour @{pseudo} sur {plateforme} ({abonnés} abonnés).
Étape : {étape}. Relances déjà envoyées : {relances}.
Ce qu’on sait d’elle : {notes}

Ton : chaleureux et direct, tutoiement, comme une vraie personne de l’équipe. Appuie-toi sur son contenu quand les notes le permettent. Termine par une question simple qui donne envie de répondre.`

/**
 * Règles appliquées par le serveur, toujours prioritaires sur le prompt des Réglages.
 * Affichées en lecture seule dans les Réglages.
 */
export const REGLES_FIXES: string[] = [
  'Message court : 2 à 4 phrases, 350 caractères maximum.',
  'En français, quelle que soit la langue des consignes.',
  'Ton de message privé naturel : pas de formule commerciale, pas de liste, pas de hashtag, 1 emoji maximum.',
  'Aucune promesse chiffrée : ni revenus, ni pourcentages, ni « x2 », ni résultat garanti.',
  'N’invente rien sur la créatrice : seulement les informations de la fiche.',
  'Professionnel et respectueux : aucun contenu explicite, aucune insistance.',
  'Uniquement le texte du message, prêt à copier.',
]

/** Créatrice fictive utilisée par le bouton « Tester » des Réglages. */
export const CREATRICE_DEMO = {
  nom: 'Léa (démo)',
  pseudo: 'lea.sunset',
  plateforme: 'Instagram',
  abonnes: 48200 as number | null,
  etape: 'contactee' as EtapeCle,
  notes: 'Contenu lifestyle et fitness, poste tous les jours, quelques collabs avec des marques de sport.',
  nb_relances: 0,
}

export interface FichePourIA {
  pseudo: string
  plateforme: string
  abonnes: number | null
  etape: string
  notes: string
  nb_relances: number
}

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

export function abonnesTexte(n: number | null): string {
  return n == null ? '?' : compact.format(n)
}

const sansAccent = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Valeurs des variables pour une fiche. */
export function valeursVariables(f: FichePourIA): Record<string, string> {
  return {
    pseudo: f.pseudo.replace(/^@+/, ''),
    plateforme: f.plateforme,
    abonnes: abonnesTexte(f.abonnes),
    etape: ETAPE_LABEL[f.etape as EtapeCle] ?? f.etape,
    notes: f.notes.trim() || 'aucune note',
    relances: String(f.nb_relances),
  }
}

/** Remplace {pseudo}, {abonnés} (avec ou sans accent)… Les accolades inconnues restent telles quelles. */
export function remplirPrompt(modele: string, f: FichePourIA): string {
  const v = valeursVariables(f)
  return modele.replace(/\{([^{}\n]{1,20})\}/g, (tout, nom: string) => v[sansAccent(nom.trim())] ?? tout)
}

/** Détecte une promesse chiffrée (revenus, %, multiplicateur) dans un message généré. */
export const PROMESSE_CHIFFREE = /\d[\d\s.,]*\s?(?:%|€|k€|euros?\b|\$|dollars?\b|fois\b|x\b)|\bx\s?\d/i

export const LONGUEUR_MAX_MESSAGE = 600
