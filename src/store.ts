import { create } from 'zustand'
import { toast } from 'sonner'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import {
  addDays,
  dayKey,
  DELAI_RELANCE_JOURS,
  ETAPE_LABEL,
  lienParDefaut,
  nettoyerPseudo,
  planChangementEtape,
} from './lib/rules'
import type { Creator, CrmEvent, Etape, EventType, Motif, Plateforme } from './lib/types'

/* ------------------------------------------------------------------ types */

export interface NouvelleCreatrice {
  nom: string
  pseudo: string
  plateforme: Plateforme
  lien: string
  abonnes: number | null
}

type ResultatAjout = { ok: true; creator: Creator } | { ok: false; doublon?: Creator }

interface Snapshot {
  avant: Creator
  crees: CrmEvent[]
  supprimes: CrmEvent[]
}

interface State {
  status: 'loading' | 'ready' | 'error'
  erreur: string | null
  creators: Record<string, Creator>
  events: Record<string, CrmEvent>
  live: boolean
  /** Créatrices modifiées depuis un autre poste (id → horodatage), pour un léger surlignage. */
  flash: Record<string, number>

  ficheId: string | null
  ajoutOuvert: boolean
  refusPour: string | null

  ouvrirFiche: (id: string | null) => void
  ouvrirAjout: (ouvert: boolean) => void
  demanderRefus: (id: string | null) => void

  refresh: () => Promise<void>
  ajouter: (c: NouvelleCreatrice) => Promise<ResultatAjout>
  relancer: (id: string) => Promise<void>
  changerEtape: (id: string, etape: Etape, motif?: Motif, detail?: string | null) => Promise<void>
  modifier: (id: string, patch: Partial<Creator>) => Promise<boolean>
  supprimer: (id: string) => Promise<void>
  resetDemo: () => Promise<void>
}

/* --------------------------------------------------------------- helpers */

const uuid = (): string =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (ch) =>
        (+ch ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+ch / 4)))).toString(16),
      )

const byId = <T extends { id: string }>(rows: T[]) => Object.fromEntries(rows.map((r) => [r.id, r])) as Record<string, T>

const nomAffiche = (c: Creator) => c.nom || `@${c.pseudo}`

async function fetchAll<T>(table: 'creators' | 'events'): Promise<T[]> {
  const taille = 1000
  const out: T[] = []
  for (let from = 0; ; from += taille) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id')
      .range(from, from + taille - 1)
    if (error) throw error
    out.push(...(data as T[]))
    if (data.length < taille) return out
  }
}

function messageErreur(e: unknown): string {
  const err = e as { code?: string; message?: string }
  if (err?.code === '23505') return 'Cette créatrice existe déjà sur cette plateforme.'
  if (err?.code === '42P01' || err?.code === 'PGRST205' || /does not exist|schema cache/i.test(err?.message ?? ''))
    return 'Tables introuvables : exécute supabase/schema.sql dans Supabase.'
  if (/fetch|network/i.test(err?.message ?? '')) return 'Connexion impossible à Supabase. Vérifie ta connexion.'
  return err?.message ?? 'Erreur inconnue'
}

/** Écritures en cours par créatrice : on ignore les échos realtime pendant ce temps. */
const enCours = new Map<string, number>()
/** Créatrices / events écrits depuis cet onglet récemment (pour ne pas les « flasher »). */
const ecritsIci = new Map<string, number>()
const marquerEcrit = (id: string) => ecritsIci.set(id, Date.now())
const ecritRecemment = (id: string) => Date.now() - (ecritsIci.get(id) ?? 0) < 4000

const debut = (id: string) => {
  enCours.set(id, (enCours.get(id) ?? 0) + 1)
  marquerEcrit(id)
}
const fin = (id: string) => {
  const n = (enCours.get(id) ?? 1) - 1
  if (n <= 0) enCours.delete(id)
  else enCours.set(id, n)
  marquerEcrit(id)
}

/* ------------------------------------------------------------------ store */

export const useStore = create<State>()((set, get) => {
  const echec = async (e: unknown) => {
    console.error(e)
    toast.error('Modification non enregistrée', { description: messageErreur(e) })
    await get().refresh()
  }

  /** Applique un patch + des events, d'abord à l'écran puis dans Supabase. */
  async function appliquer(
    id: string,
    patch: Partial<Creator>,
    aCreer: EventType[],
    aSupprimer: CrmEvent[],
  ): Promise<Snapshot | null> {
    const avant = get().creators[id]
    if (!avant) return null
    const t0 = Date.now()
    const crees: CrmEvent[] = aCreer.map((type, i) => ({
      id: uuid(),
      creator_id: id,
      type,
      date: new Date(t0 + i).toISOString(),
    }))
    crees.forEach((e) => marquerEcrit(e.id))

    set((s) => {
      const events = { ...s.events }
      for (const e of aSupprimer) delete events[e.id]
      for (const e of crees) events[e.id] = e
      return { creators: { ...s.creators, [id]: { ...avant, ...patch } }, events }
    })

    debut(id)
    try {
      const { data, error } = await supabase.from('creators').update(patch).eq('id', id).select().single()
      if (error) throw error
      if (aSupprimer.length) {
        const { error: e } = await supabase
          .from('events')
          .delete()
          .in('id', aSupprimer.map((e) => e.id))
        if (e) throw e
      }
      if (crees.length) {
        const { error: e } = await supabase.from('events').insert(crees)
        if (e) throw e
      }
      if ((enCours.get(id) ?? 0) <= 1) set((s) => ({ creators: { ...s.creators, [id]: data as Creator } }))
      return { avant, crees, supprimes: aSupprimer }
    } catch (e) {
      await echec(e)
      return null
    } finally {
      fin(id)
    }
  }

  /** Remet une créatrice et ses events dans l'état d'avant une action. */
  async function annuler({ avant, crees, supprimes }: Snapshot) {
    const { id, created_at: _c, ...champs } = avant
    void _c
    supprimes.forEach((e) => marquerEcrit(e.id))
    set((s) => {
      const events = { ...s.events }
      for (const e of crees) delete events[e.id]
      for (const e of supprimes) events[e.id] = e
      return { creators: { ...s.creators, [id]: avant }, events }
    })
    debut(id)
    try {
      const { error } = await supabase.from('creators').update(champs).eq('id', id)
      if (error) throw error
      if (crees.length) {
        const { error: e } = await supabase
          .from('events')
          .delete()
          .in('id', crees.map((e) => e.id))
        if (e) throw e
      }
      if (supprimes.length) {
        const { error: e } = await supabase.from('events').upsert(supprimes)
        if (e) throw e
      }
      toast('Action annulée')
    } catch (e) {
      await echec(e)
    } finally {
      fin(id)
    }
  }

  const avecAnnuler = (snap: Snapshot | null, titre: string, description?: string) => {
    if (!snap) return
    toast.success(titre, {
      description,
      action: { label: 'Annuler', onClick: () => void annuler(snap) },
    })
  }

  return {
    status: 'loading',
    erreur: null,
    creators: {},
    events: {},
    live: false,
    flash: {},

    ficheId: null,
    ajoutOuvert: false,
    refusPour: null,

    ouvrirFiche: (id) => set({ ficheId: id }),
    ouvrirAjout: (ouvert) => set({ ajoutOuvert: ouvert }),
    demanderRefus: (id) => set({ refusPour: id }),

    refresh: async () => {
      if (!supabaseConfigured) {
        set({ status: 'error', erreur: 'config' })
        return
      }
      try {
        const [creators, events] = await Promise.all([fetchAll<Creator>('creators'), fetchAll<CrmEvent>('events')])
        set({ creators: byId(creators), events: byId(events), status: 'ready', erreur: null })
      } catch (e) {
        console.error(e)
        if (get().status !== 'ready') set({ status: 'error', erreur: messageErreur(e) })
      }
    },

    ajouter: async (input) => {
      const pseudo = nettoyerPseudo(input.pseudo)
      const doublon = Object.values(get().creators).find(
        (c) => c.plateforme === input.plateforme && c.pseudo.toLowerCase() === pseudo.toLowerCase(),
      )
      if (doublon) return { ok: false, doublon }

      const maintenant = new Date().toISOString()
      const creator: Creator = {
        id: uuid(),
        nom: input.nom.trim(),
        pseudo,
        plateforme: input.plateforme,
        lien: input.lien.trim() || lienParDefaut(input.plateforme, pseudo),
        abonnes: input.abonnes,
        etape: 'contactee',
        premier_contact_at: maintenant,
        derniere_action_at: maintenant,
        prochaine_relance: addDays(dayKey(), DELAI_RELANCE_JOURS),
        nb_relances: 0,
        motif_arret: null,
        motif_detail: null,
        notes: '',
        created_at: maintenant,
      }
      const event: CrmEvent = { id: uuid(), creator_id: creator.id, type: 'message_envoye', date: maintenant }
      marquerEcrit(creator.id)
      marquerEcrit(event.id)
      set((s) => ({
        creators: { ...s.creators, [creator.id]: creator },
        events: { ...s.events, [event.id]: event },
      }))

      debut(creator.id)
      try {
        const { error } = await supabase.from('creators').insert(creator)
        if (error) throw error
        const { error: e } = await supabase.from('events').insert(event)
        if (e) throw e
        return { ok: true, creator }
      } catch (e) {
        set((s) => {
          const creators = { ...s.creators }
          const events = { ...s.events }
          delete creators[creator.id]
          delete events[event.id]
          return { creators, events }
        })
        toast.error('Créatrice non ajoutée', { description: messageErreur(e) })
        return { ok: false }
      } finally {
        fin(creator.id)
      }
    },

    relancer: async (id) => {
      const c = get().creators[id]
      if (!c) return
      const prochaine = addDays(dayKey(), DELAI_RELANCE_JOURS)
      const snap = await appliquer(
        id,
        { nb_relances: c.nb_relances + 1, derniere_action_at: new Date().toISOString(), prochaine_relance: prochaine },
        ['relance'],
        [],
      )
      avecAnnuler(snap, `Relance notée · ${nomAffiche(c)}`, `Relance n°${c.nb_relances + 1}, prochaine dans ${DELAI_RELANCE_JOURS} jours`)
    },

    changerEtape: async (id, etape, motif, detail) => {
      const c = get().creators[id]
      if (!c) return
      if (c.etape === etape && etape !== 'refusee') return
      const evs = Object.values(get().events).filter((e) => e.creator_id === id)
      const plan = planChangementEtape(evs, etape)
      const patch: Partial<Creator> = { etape, derniere_action_at: new Date().toISOString() }
      if (etape === 'refusee') {
        patch.motif_arret = motif ?? 'autre'
        patch.motif_detail = detail?.trim() || null
        patch.prochaine_relance = null
      } else {
        patch.motif_arret = null
        patch.motif_detail = null
        if (etape === 'contactee') {
          const dernierContact = evs
            .filter((e) => e.type === 'message_envoye' || e.type === 'relance')
            .reduce((max, e) => (e.date > max ? e.date : max), c.premier_contact_at)
          patch.prochaine_relance = addDays(dayKey(dernierContact), DELAI_RELANCE_JOURS)
        } else {
          patch.prochaine_relance = null
        }
      }
      const snap = await appliquer(id, patch, plan.aCreer, plan.aSupprimer)
      avecAnnuler(snap, `${nomAffiche(c)} → ${ETAPE_LABEL[etape]}`)
    },

    modifier: async (id, patch) => {
      const avant = get().creators[id]
      if (!avant) return false
      if (patch.pseudo !== undefined || patch.plateforme !== undefined) {
        const pseudo = (patch.pseudo ?? avant.pseudo).toLowerCase()
        const plateforme = patch.plateforme ?? avant.plateforme
        const doublon = Object.values(get().creators).find(
          (c) => c.id !== id && c.plateforme === plateforme && c.pseudo.toLowerCase() === pseudo,
        )
        if (doublon) {
          toast.error('Déjà dans le CRM', { description: `@${doublon.pseudo} existe déjà sur ${plateforme}.` })
          return false
        }
      }
      set((s) => ({ creators: { ...s.creators, [id]: { ...avant, ...patch } } }))
      debut(id)
      try {
        const { error } = await supabase.from('creators').update(patch).eq('id', id)
        if (error) throw error
        return true
      } catch (e) {
        await echec(e)
        return false
      } finally {
        fin(id)
      }
    },

    supprimer: async (id) => {
      const c = get().creators[id]
      if (!c) return
      const evs = Object.values(get().events).filter((e) => e.creator_id === id)
      set((s) => {
        const creators = { ...s.creators }
        const events = { ...s.events }
        delete creators[id]
        for (const e of evs) delete events[e.id]
        return { creators, events, ficheId: s.ficheId === id ? null : s.ficheId }
      })
      debut(id)
      try {
        const { error } = await supabase.from('creators').delete().eq('id', id)
        if (error) throw error
        toast(`${nomAffiche(c)} supprimée`, {
          action: {
            label: 'Annuler',
            onClick: async () => {
              set((s) => ({ creators: { ...s.creators, [id]: c }, events: { ...s.events, ...byId(evs) } }))
              debut(id)
              try {
                const { error: e1 } = await supabase.from('creators').insert(c)
                if (e1) throw e1
                if (evs.length) {
                  const { error: e2 } = await supabase.from('events').insert(evs)
                  if (e2) throw e2
                }
              } catch (e) {
                await echec(e)
              } finally {
                fin(id)
              }
            },
          },
        })
      } catch (e) {
        await echec(e)
      } finally {
        fin(id)
      }
    },

    resetDemo: async () => {
      const { error } = await supabase.rpc('reset_demo')
      if (error) {
        toast.error('Réinitialisation impossible', { description: messageErreur(error) })
        return
      }
      await get().refresh()
      toast.success('Données de démo rechargées', { description: '30 créatrices sur les 14 derniers jours.' })
    },
  }
})

/* --------------------------------------------------------------- realtime */

type Change =
  | { table: 'creators'; payload: RealtimePostgresChangesPayload<Creator> }
  | { table: 'events'; payload: RealtimePostgresChangesPayload<CrmEvent> }

let file: Change[] = []
let timer: ReturnType<typeof setTimeout> | null = null

/** Les changements arrivent groupés (ex. réinitialisation de la démo) : on les applique par lots. */
function vider() {
  timer = null
  const lot = file
  file = []
  useStore.setState((s) => {
    const creators = { ...s.creators }
    const events = { ...s.events }
    const flash = { ...s.flash }
    const now = Date.now()
    for (const ch of lot) {
      const p = ch.payload
      if (ch.table === 'creators') {
        if (p.eventType === 'DELETE') {
          const id = (p.old as Partial<Creator>).id
          if (id) delete creators[id]
        } else {
          const row = p.new as Creator
          if (enCours.has(row.id)) continue
          creators[row.id] = row
          if (!ecritRecemment(row.id)) flash[row.id] = now
        }
      } else {
        if (p.eventType === 'DELETE') {
          const id = (p.old as Partial<CrmEvent>).id
          if (id) delete events[id]
        } else {
          const row = p.new as CrmEvent
          events[row.id] = row
          if (!ecritRecemment(row.id) && !ecritRecemment(row.creator_id)) flash[row.creator_id] = now
        }
      }
    }
    // Les events d'une créatrice supprimée disparaissent avec elle (on delete cascade).
    for (const [id, e] of Object.entries(events)) if (!creators[e.creator_id]) delete events[id]
    return { creators, events, flash }
  })
  setTimeout(eteindreFlash, 2000)
}

/** Retire le surlignage après l'animation, pour qu'une prochaine modification le rejoue. */
function eteindreFlash() {
  const now = Date.now()
  const flash = { ...useStore.getState().flash }
  let change = false
  for (const [id, t] of Object.entries(flash))
    if (now - t >= 1900) {
      delete flash[id]
      change = true
    }
  if (change) useStore.setState({ flash })
}

function pousser(ch: Change) {
  file.push(ch)
  if (!timer) timer = setTimeout(vider, 60)
}

let demarre = false

export function demarrer() {
  if (demarre) return
  demarre = true
  const { refresh } = useStore.getState()
  if (!supabaseConfigured) {
    useStore.setState({ status: 'error', erreur: 'config' })
    return
  }
  void refresh()

  supabase
    .channel('crm-sync')
    .on<Creator>('postgres_changes', { event: '*', schema: 'public', table: 'creators' }, (payload) =>
      pousser({ table: 'creators', payload }),
    )
    .on<CrmEvent>('postgres_changes', { event: '*', schema: 'public', table: 'events' }, (payload) =>
      pousser({ table: 'events', payload }),
    )
    .subscribe((status) => {
      const live = status === 'SUBSCRIBED'
      const etait = useStore.getState().live
      useStore.setState({ live })
      // Après une reconnexion, on se resynchronise pour ne rien rater.
      if (live && !etait && useStore.getState().status === 'ready') void refresh()
    })

  // Au retour sur l'onglet (ordinateur en veille, etc.), on se resynchronise.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && useStore.getState().status === 'ready') void refresh()
  })
}

/* -------------------------------------------------------------- sélecteurs */

export function eventsDe(events: Record<string, CrmEvent>, creatorId: string): CrmEvent[] {
  return Object.values(events)
    .filter((e) => e.creator_id === creatorId)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}
