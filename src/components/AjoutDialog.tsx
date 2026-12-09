import clsx from 'clsx'
import { useMemo, useRef, useState, type ClipboardEvent, type FormEvent } from 'react'
import { toast } from 'sonner'
import { fmtEntier, fmtIlYa } from '../lib/format'
import { dayKey, ETAPE_LABEL, lienParDefaut, nettoyerPseudo, parseAbonnes, parseProfil } from '../lib/rules'
import type { Plateforme } from '../lib/types'
import { regles, useRegles, useStore } from '../store'
import { Modal } from './Modal'
import { Button, IconClose, Kbd, PlateformeIcon, useV2 } from './ui'

const CLE_PLATEFORME = 'crm-derniere-plateforme'

export function AjoutDialog() {
  const ouvert = useStore((s) => s.ajoutOuvert)
  const ouvrirAjout = useStore((s) => s.ouvrirAjout)
  return (
    <Modal open={ouvert} onClose={() => ouvrirAjout(false)} label="Ajouter une créatrice" className="sm:w-[520px]">
      <AjoutForm onClose={() => ouvrirAjout(false)} />
    </Modal>
  )
}

const champ =
  'h-10 w-full rounded-lg border-0 bg-white px-3 text-base ring-1 ring-zinc-200 transition-shadow duration-150 placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900 focus:outline-none sm:text-sm'

function AjoutForm({ onClose }: { onClose: () => void }) {
  const ajouter = useStore((s) => s.ajouter)
  const ouvrirFiche = useStore((s) => s.ouvrirFiche)
  const creators = useStore((s) => s.creators)
  const { plateformes } = useRegles()
  const v2 = useV2()

  const [nom, setNom] = useState('')
  const [pseudo, setPseudo] = useState('')
  const [choix, setPlateforme] = useState<Plateforme>(
    () => (localStorage.getItem(CLE_PLATEFORME) as Plateforme | null) ?? 'Instagram',
  )
  // Plateforme mémorisée retirée des Réglages : on prend la première de la liste.
  const plateforme = plateformes.includes(choix) ? choix : plateformes[0]
  const [lien, setLien] = useState('')
  const [abonnes, setAbonnes] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [session, setSession] = useState<string[]>([])

  const nomRef = useRef<HTMLInputElement>(null)
  const pseudoRef = useRef<HTMLInputElement>(null)
  const abonnesRef = useRef<HTMLInputElement>(null)

  const pseudoPropre = nettoyerPseudo(pseudo)
  const doublon = useMemo(() => {
    if (!pseudoPropre) return undefined
    const p = pseudoPropre.toLowerCase()
    return Object.values(creators).find((c) => c.plateforme === plateforme && c.pseudo.toLowerCase() === p)
  }, [creators, plateforme, pseudoPropre])

  const abonnesNombre = parseAbonnes(abonnes)
  const abonnesInvalide = abonnes.trim() !== '' && abonnesNombre === null

  function choisirPlateforme(p: Plateforme) {
    setPlateforme(p)
    localStorage.setItem(CLE_PLATEFORME, p)
  }

  /** Coller un lien de profil n'importe où remplit pseudo + plateforme + lien. */
  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const profil = parseProfil(e.clipboardData.getData('text'))
    if (!profil) return
    e.preventDefault()
    setPseudo(profil.pseudo)
    setLien(profil.lien)
    choisirPlateforme(profil.plateforme)
    setErreur(null)
    requestAnimationFrame(() => (nom.trim() ? abonnesRef : nomRef).current?.focus())
  }

  async function valider(e?: FormEvent) {
    e?.preventDefault()
    if (!pseudoPropre) {
      setErreur('Le pseudo est obligatoire (ou colle le lien du profil).')
      pseudoRef.current?.focus()
      return
    }
    if (abonnesInvalide) {
      setErreur('Nombre d’abonnés illisible. Exemples : 48200, 48k, 1,2M.')
      abonnesRef.current?.focus()
      return
    }
    if (doublon) {
      pseudoRef.current?.focus()
      return
    }

    const saisie = { nom, pseudo: pseudoPropre, plateforme, lien, abonnes: abonnesNombre }
    // On vide tout de suite pour enchaîner la suivante (l'enregistrement part en arrière-plan).
    setNom('')
    setPseudo('')
    setLien('')
    setAbonnes('')
    setErreur(null)
    nomRef.current?.focus()

    const res = await ajouter(saisie)
    if (res.ok) {
      const libelle = saisie.nom.trim() || `@${saisie.pseudo}`
      setSession((s) => [libelle, ...s])
      const today = dayKey()
      const etat = useStore.getState()
      const envoyes = Object.values(etat.events).filter(
        (ev) => ev.type === 'message_envoye' && dayKey(ev.date) === today,
      ).length
      const { objectif_jour: objectif, delai_relance_jours: delai } = regles(etat)
      toast.success(`${libelle} ajoutée`, {
        description: `Message compté : ${envoyes} / ${objectif} aujourd’hui · relance dans ${delai} jour${delai > 1 ? 's' : ''}`,
      })
    } else if (res.doublon) {
      toast.error('Déjà dans le CRM', { description: `@${res.doublon.pseudo} sur ${res.doublon.plateforme}` })
    }
  }

  return (
    <form
      onSubmit={valider}
      onKeyDown={(e) => {
        // Entrée valide aussi depuis le choix de plateforme.
        const t = e.target as HTMLInputElement
        if (e.key === 'Enter' && t.type === 'radio') {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
      noValidate
    >
      <div className="flex items-start justify-between gap-4 px-5 pt-5">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Ajouter une créatrice</h2>
          <p className="mt-0.5 text-[13px] text-zinc-500">
            Astuce : colle le lien du profil, le pseudo et la plateforme se remplissent seuls.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fermer" className="-mt-1 -mr-2">
          <IconClose />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-x-3 gap-y-4 px-5 pt-5 pb-1 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-700">Nom</span>
          <input
            ref={nomRef}
            data-autofocus
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            onPaste={onPaste}
            placeholder="Léa Martin"
            autoComplete="off"
            className={champ}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-700">
            Pseudo <span className="text-rose-600">*</span>
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400">@</span>
            <input
              ref={pseudoRef}
              value={pseudo}
              onChange={(e) => {
                setPseudo(e.target.value)
                setErreur(null)
              }}
              onPaste={onPaste}
              placeholder="lea.martin"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={Boolean(doublon) || undefined}
              className={clsx(champ, 'pl-7', doublon && 'ring-amber-400 focus:ring-amber-500')}
            />
          </div>
        </label>

        {doublon && (
          <div className="-mt-1 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200 sm:col-span-2">
            Déjà dans le CRM : contactée {fmtIlYa(doublon.premier_contact_at)} · {ETAPE_LABEL[doublon.etape]}.{' '}
            <button
              type="button"
              className="font-medium underline underline-offset-2"
              onClick={() => {
                onClose()
                ouvrirFiche(doublon.id)
              }}
            >
              Ouvrir la fiche
            </button>
          </div>
        )}

        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium text-zinc-700">Plateforme</legend>
          <div
            className={clsx(
              'grid gap-1 rounded-[10px] bg-zinc-100 p-1',
              plateformes.length === 4 ? 'grid-cols-4' : plateformes.length < 4 ? ['grid-cols-1', 'grid-cols-2', 'grid-cols-3'][plateformes.length - 1] : 'grid-cols-3 sm:grid-cols-4',
            )}
          >
            {plateformes.map((p) => (
              <label
                key={p}
                className={clsx(
                  'flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium',
                  'transition-[background-color,color,box-shadow] duration-150 ease-out has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-900',
                  plateforme === p ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900',
                )}
              >
                <input
                  type="radio"
                  name="plateforme"
                  value={p}
                  checked={plateforme === p}
                  onChange={() => choisirPlateforme(p)}
                  className="sr-only"
                />
                <PlateformeIcon plateforme={p} className="size-3.5" />
                {/* v2 : libellé tronqué si une plateforme ajoutée dans les Réglages a un nom long */}
                <span className={v2 ? 'hidden min-w-0 truncate min-[380px]:block' : 'hidden min-[380px]:inline'}>{p}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-700">Lien du profil</span>
          <input
            value={lien}
            onChange={(e) => setLien(e.target.value)}
            onPaste={onPaste}
            placeholder={
              pseudoPropre && lienParDefaut(plateforme, pseudoPropre)
                ? lienParDefaut(plateforme, pseudoPropre).replace('https://', '')
                : lienParDefaut(plateforme, 'x')
                  ? 'Auto depuis le pseudo'
                  : 'https://…'
            }
            autoComplete="off"
            inputMode="url"
            spellCheck={false}
            className={champ}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-zinc-700">
            Abonnés
            {abonnesNombre !== null && abonnes.trim() !== String(abonnesNombre) && (
              <span className="font-normal text-zinc-500 tabular-nums">= {fmtEntier(abonnesNombre)}</span>
            )}
          </span>
          <input
            ref={abonnesRef}
            value={abonnes}
            onChange={(e) => {
              setAbonnes(e.target.value)
              setErreur(null)
            }}
            placeholder="48k"
            autoComplete="off"
            inputMode="decimal"
            aria-invalid={abonnesInvalide || undefined}
            className={clsx(champ, abonnesInvalide && 'ring-rose-300')}
          />
        </label>
      </div>

      {erreur && <p className="px-5 pt-3 text-sm text-rose-700">{erreur}</p>}

      <div className="mt-5 flex items-center justify-between gap-3 rounded-b-2xl border-t border-zinc-100 bg-zinc-50/80 px-5 py-3">
        <p className="min-w-0 truncate text-[13px] text-zinc-500">
          {session.length > 0 ? (
            <>
              <span className="font-medium text-zinc-700 tabular-nums">{session.length}</span> ajoutée
              {session.length > 1 ? 's' : ''} : {session.slice(0, 3).join(', ')}
              {session.length > 3 ? '…' : ''}
            </>
          ) : (
            <span className="hidden sm:inline">Entrée pour ajouter · Échap pour fermer</span>
          )}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="ghost" onClick={onClose}>
            {session.length ? 'Terminer' : 'Fermer'}
          </Button>
          <Button type="submit" variant="primary" disabled={Boolean(doublon)}>
            Ajouter
            <Kbd>↵</Kbd>
          </Button>
        </div>
      </div>
    </form>
  )
}
