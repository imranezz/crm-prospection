import { libelleMotif, type MotifDef } from './reglages'
import { dayKey, ETAPE_LABEL } from './rules'
import type { Creator } from './types'

const pad = (n: number) => String(n).padStart(2, '0')
const dateHeure = (iso: string) => {
  const d = new Date(iso)
  return `${dayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Échappe une cellule ; neutralise les formules (=, +, -, @) qu'Excel exécuterait à l'ouverture. */
function cellule(v: string | number | null | undefined): string {
  if (v == null) return ''
  let t = String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

const COLONNES: { titre: string; valeur: (c: Creator, motifs: MotifDef[]) => string | number | null }[] = [
  { titre: 'Nom', valeur: (c) => c.nom },
  { titre: 'Pseudo', valeur: (c) => c.pseudo },
  { titre: 'Plateforme', valeur: (c) => c.plateforme },
  { titre: 'Lien', valeur: (c) => c.lien },
  { titre: 'Abonnés', valeur: (c) => c.abonnes },
  { titre: 'Étape', valeur: (c) => ETAPE_LABEL[c.etape] },
  { titre: 'Premier contact', valeur: (c) => dateHeure(c.premier_contact_at) },
  { titre: 'Dernière action', valeur: (c) => dateHeure(c.derniere_action_at) },
  { titre: 'Prochaine relance', valeur: (c) => (c.etape === 'contactee' ? c.prochaine_relance : null) },
  { titre: 'Relances', valeur: (c) => c.nb_relances },
  { titre: 'Motif d’arrêt', valeur: (c, m) => (c.etape === 'refusee' ? libelleMotif(c.motif_arret, m) : null) },
  { titre: 'Précision du motif', valeur: (c) => (c.etape === 'refusee' ? c.motif_detail : null) },
  { titre: 'Notes', valeur: (c) => c.notes },
]

/** CSV pour Excel en français : séparateur « ; », UTF-8 avec BOM, fins de ligne CRLF. */
export function versCsv(liste: Creator[], motifs: MotifDef[]): string {
  const lignes = [
    COLONNES.map((c) => cellule(c.titre)).join(';'),
    ...liste.map((cr) => COLONNES.map((c) => cellule(c.valeur(cr, motifs))).join(';')),
  ]
  return '﻿' + lignes.join('\r\n') + '\r\n'
}

export function telechargerCsv(liste: Creator[], motifs: MotifDef[], suffixe = '') {
  const blob = new Blob([versCsv(liste, motifs)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pipeline-${dayKey()}${suffixe ? `-${suffixe}` : ''}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Événement envoyé par la palette pour exporter la vue filtrée affichée par le Pipeline. */
export const EVENEMENT_EXPORT = 'crm:exporter-csv'
