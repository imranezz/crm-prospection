/** Les 4 plateformes d'origine (icônes et liens automatiques). D'autres peuvent être ajoutées dans les Réglages. */
export type PlateformeConnue = 'Instagram' | 'TikTok' | 'Twitter' | 'Reddit'
export type Plateforme = string
export type Etape = 'contactee' | 'a_repondu' | 'appel_prevu' | 'signee' | 'refusee'
export type MotifConnu =
  | 'pas_de_reponse'
  | 'deja_en_agence'
  | 'commission_trop_elevee'
  | 'pas_interessee'
  | 'pas_le_bon_moment'
  | 'autre'
/** Clé de motif : les 6 d'origine ou une clé créée dans les Réglages. */
export type Motif = string
export type EventType = 'message_envoye' | 'relance' | 'reponse' | 'appel_prevu' | 'signee' | 'refusee'

export interface Creator {
  id: string
  nom: string
  pseudo: string
  plateforme: Plateforme
  lien: string | null
  abonnes: number | null
  etape: Etape
  premier_contact_at: string
  derniere_action_at: string
  /** Date locale AAAA-MM-JJ */
  prochaine_relance: string | null
  nb_relances: number
  motif_arret: Motif | null
  motif_detail: string | null
  notes: string
  created_at: string
}

export interface CrmEvent {
  id: string
  creator_id: string
  type: EventType
  date: string
}
