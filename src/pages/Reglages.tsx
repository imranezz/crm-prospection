import clsx from 'clsx'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { QuotaIA } from '../components/GenerateurMessage'
import {
  Button,
  Card,
  CardHeader,
  IconCadenas,
  IconClose,
  IconEtincelle,
  IconFleche,
  IconPlus,
  PageHeader,
  PlateformeIcon,
  Segmente,
  Spinner,
  Squelette,
} from '../components/ui'
import { fmtHeure, plural } from '../lib/format'
import { genererMessage } from '../lib/ia'
import {
  abonnesTexte,
  CREATRICE_DEMO,
  ETAPE_LABEL,
  PROMPT_DEFAUT,
  PROMPT_MAX,
  REGLES_FIXES,
  TYPES_MESSAGE,
  VARIABLES,
  type TypeMessage,
} from '../lib/partage'
import { BORNES, cleMotif, MOTIFS_VERROUILLES, type Reglages as TReglages } from '../lib/reglages'
import { useStore } from '../store'

const sansAccent = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

const champ =
  'h-9 w-full rounded-lg border-0 bg-white px-3 text-base ring-1 ring-zinc-200 transition-shadow duration-150 placeholder:text-zinc-400 focus:ring-2 focus:ring-zinc-900 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400 sm:text-sm'

type EtatSauvegarde = 'repos' | 'enregistrement' | 'erreur'

/** Enregistre un morceau de réglage et expose l'état pour l'indicateur de la page. */
function useSauver() {
  const modifierReglages = useStore((s) => s.modifierReglages)
  const [enCours, setEnCours] = useState(0)
  const [erreur, setErreur] = useState(false)
  const sauver = async (patch: Partial<TReglages>) => {
    setEnCours((n) => n + 1)
    const ok = await modifierReglages(patch)
    setEnCours((n) => n - 1)
    setErreur(!ok)
    return ok
  }
  const etat: EtatSauvegarde = enCours > 0 ? 'enregistrement' : erreur ? 'erreur' : 'repos'
  return { sauver, etat }
}

export function Reglages() {
  const etat = useStore((s) => s.reglagesEtat)
  const reglages = useStore((s) => s.reglages)
  const { sauver, etat: sauvegarde } = useSauver()
  const bloque = etat !== 'ok'

  return (
    <>
      <a
        href="#/direction"
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-zinc-500 transition-colors duration-150 hover:text-zinc-900"
      >
        <IconFleche className="size-3.5" /> Direction
      </a>
      <PageHeader
        titre="Réglages"
        sousTitre="Partagés par toute l’équipe · appliqués partout en temps réel"
        action={<Indicateur etat={sauvegarde} majLe={reglages.updated_at} />}
      />

      {etat === 'chargement' ? (
        <ReglagesSquelette />
      ) : (
        <>
          {bloque && <AlerteTable erreur={etat === 'erreur'} />}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
            <Rythme reglages={reglages} sauver={sauver} bloque={bloque} />
            <Motifs reglages={reglages} sauver={sauver} bloque={bloque} />
            <Plateformes reglages={reglages} sauver={sauver} bloque={bloque} />
          </div>
          <PromptIA prompt={reglages.prompt_ia} sauver={sauver} bloque={bloque} />
        </>
      )}
    </>
  )
}

function Indicateur({ etat, majLe }: { etat: EtatSauvegarde; majLe?: string }) {
  return (
    <p className="flex h-9 items-center gap-2 text-[13px] text-zinc-500" aria-live="polite">
      {etat === 'enregistrement' ? (
        <>
          <Spinner className="size-3.5" /> Enregistrement…
        </>
      ) : etat === 'erreur' ? (
        <span className="text-rose-700">Dernière modification non enregistrée</span>
      ) : majLe ? (
        <>
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Enregistré · modifié à {fmtHeure(majLe)}
        </>
      ) : null}
    </p>
  )
}

function AlerteTable({ erreur }: { erreur: boolean }) {
  return (
    <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
      {erreur ? (
        'Réglages illisibles pour l’instant (connexion ?). Les valeurs par défaut s’appliquent.'
      ) : (
        <>
          Table <code className="rounded bg-white/70 px-1">settings</code> absente : exécute{' '}
          <code className="rounded bg-white/70 px-1">supabase/v2.sql</code> dans le SQL Editor de Supabase. En attendant, les
          valeurs par défaut s’appliquent.
        </>
      )}
    </div>
  )
}

type PropsCarte = { reglages: TReglages; sauver: (p: Partial<TReglages>) => Promise<boolean>; bloque: boolean }

/* ------------------------------------------------------------------ rythme */

function Rythme({ reglages, sauver, bloque }: PropsCarte) {
  return (
    <Card>
      <CardHeader titre="Rythme" sousTitre="Objectif et règles de relance" />
      <div className="space-y-4 border-t border-zinc-100 px-5 py-4">
        <ChampNombre
          label="Objectif messages / jour"
          aide="Compteur de l’écran Aujourd’hui et rythme du verdict."
          valeur={reglages.objectif_jour}
          bornes={BORNES.objectif_jour}
          unite="messages"
          bloque={bloque}
          onValide={(v) => sauver({ objectif_jour: v })}
        />
        <ChampNombre
          label="Délai avant relance"
          aide="Sans réponse depuis ce délai → à relancer."
          valeur={reglages.delai_relance_jours}
          bornes={BORNES.delai_relance_jours}
          unite="jours"
          bloque={bloque}
          onValide={(v) => sauver({ delai_relance_jours: v })}
        />
        <ChampNombre
          label="Relances avant abandon"
          aide="Ensuite, l’app propose « Refusée · pas de réponse »."
          valeur={reglages.max_relances}
          bornes={BORNES.max_relances}
          unite="relances"
          bloque={bloque}
          onValide={(v) => sauver({ max_relances: v })}
        />
      </div>
    </Card>
  )
}

function ChampNombre({
  label,
  aide,
  valeur,
  bornes,
  unite,
  bloque,
  onValide,
}: {
  label: string
  aide: string
  valeur: number
  bornes: { min: number; max: number }
  unite: string
  bloque: boolean
  onValide: (v: number) => void
}) {
  const [texte, setTexte] = useState(String(valeur))
  const focus = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const id = useId()

  // Valeur changée depuis un autre poste : affichée si on n'est pas en train de saisir.
  useEffect(() => {
    if (!focus.current && !timer.current) setTexte(String(valeur))
  }, [valeur])
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const n = Number(texte)
  const valide = texte.trim() !== '' && Number.isInteger(n) && n >= bornes.min && n <= bornes.max

  const valider = (t: string, immediat = false) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const v = Number(t)
    if (t.trim() === '' || !Number.isInteger(v) || v < bornes.min || v > bornes.max || v === valeur) return
    if (immediat) onValide(v)
    else
      timer.current = setTimeout(() => {
        timer.current = null
        onValide(v)
      }, 450)
  }

  const pas = (d: number) => {
    const v = Math.min(bornes.max, Math.max(bornes.min, (valide ? n : valeur) + d))
    setTexte(String(v))
    valider(String(v))
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <p className="mt-0.5 text-[13px] leading-snug text-zinc-500">{aide}</p>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center rounded-lg ring-1 ring-zinc-200 focus-within:ring-2 focus-within:ring-zinc-900">
          <button
            type="button"
            onClick={() => pas(-1)}
            disabled={bloque || (valide ? n : valeur) <= bornes.min}
            aria-label={`Diminuer : ${label}`}
            className="flex size-9 items-center justify-center rounded-l-lg text-zinc-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 active:scale-[0.94] disabled:text-zinc-300"
          >
            −
          </button>
          <input
            id={id}
            value={texte}
            inputMode="numeric"
            disabled={bloque}
            onFocus={() => (focus.current = true)}
            onChange={(e) => {
              setTexte(e.target.value)
              valider(e.target.value)
            }}
            onBlur={() => {
              focus.current = false
              if (!valide) setTexte(String(valeur))
              else valider(texte, true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault()
                pas(e.key === 'ArrowUp' ? 1 : -1)
              }
            }}
            aria-invalid={!valide || undefined}
            className="h-9 w-14 border-0 bg-transparent text-center text-base font-semibold tabular-nums focus:outline-none sm:text-sm"
          />
          <button
            type="button"
            onClick={() => pas(1)}
            disabled={bloque || (valide ? n : valeur) >= bornes.max}
            aria-label={`Augmenter : ${label}`}
            className="flex size-9 items-center justify-center rounded-r-lg text-zinc-500 transition-[background-color,color,transform] duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 active:scale-[0.94] disabled:text-zinc-300"
          >
            +
          </button>
        </div>
        <span className="text-[13px] text-zinc-500">{unite}</span>
      </div>
      {!valide && (
        <p className="mt-1 text-xs text-rose-700">
          Entre {bornes.min} et {bornes.max}.
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ motifs */

function Motifs({ reglages, sauver, bloque }: PropsCarte) {
  const creators = useStore((s) => s.creators)
  const usage = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of Object.values(creators)) if (c.etape === 'refusee' && c.motif_arret) m.set(c.motif_arret, (m.get(c.motif_arret) ?? 0) + 1)
    return m
  }, [creators])
  const motifs = reglages.motifs

  const renommer = (cle: string, label: string) => {
    const t = label.trim()
    const actuel = motifs.find((m) => m.cle === cle)
    if (!t || !actuel || t === actuel.label) return false
    if (motifs.some((m) => m.cle !== cle && sansAccent(m.label) === sansAccent(t))) {
      toast.error('Ce motif existe déjà')
      return false
    }
    void sauver({ motifs: motifs.map((m) => (m.cle === cle ? { ...m, label: t.slice(0, 40) } : m)) })
    return true
  }

  const retirer = (cle: string) => {
    const n = usage.get(cle) ?? 0
    const label = motifs.find((m) => m.cle === cle)?.label ?? cle
    if (n > 0 && !confirm(`« ${label} » est le motif de ${plural(n, 'créatrice')}. Elles le gardent, mais il ne sera plus proposé. Retirer ?`))
      return
    void sauver({ motifs: motifs.filter((m) => m.cle !== cle) })
  }

  return (
    <Card>
      <CardHeader titre="Motifs d’arrêt" compte={motifs.length} sousTitre="Proposés quand une créatrice passe en refusée" />
      <ul className="space-y-1.5 border-t border-zinc-100 px-5 pt-4">
        {motifs.map((m) => {
          const verrou = MOTIFS_VERROUILLES.includes(m.cle)
          const n = usage.get(m.cle) ?? 0
          return (
            <li key={m.cle} className="flex items-center gap-2">
              <LibelleEditable valeur={m.label} bloque={bloque} onValide={(t) => renommer(m.cle, t)} aria={`Motif : ${m.label}`} />
              <span className="w-7 shrink-0 text-right text-xs text-zinc-400 tabular-nums" title={`${plural(n, 'créatrice')} avec ce motif`}>
                {n || ''}
              </span>
              {verrou ? (
                <span
                  className="flex size-8 shrink-0 items-center justify-center text-zinc-400"
                  title="Utilisé par les règles de relance : ne peut pas être retiré"
                >
                  <IconCadenas />
                  <span className="sr-only">Motif verrouillé</span>
                </span>
              ) : (
                <BoutonRetirer label={m.label} disabled={bloque} onClick={() => retirer(m.cle)} />
              )}
            </li>
          )
        })}
      </ul>
      <Ajouter
        placeholder="Nouveau motif"
        max={40}
        bloque={bloque || motifs.length >= 30}
        verifier={(t) => (motifs.some((m) => sansAccent(m.label) === sansAccent(t)) ? 'Ce motif existe déjà.' : null)}
        onAjout={(t) => sauver({ motifs: [...motifs, { cle: cleMotif(t, motifs), label: t }] })}
      />
    </Card>
  )
}

/* ------------------------------------------------------------- plateformes */

function Plateformes({ reglages, sauver, bloque }: PropsCarte) {
  const creators = useStore((s) => s.creators)
  const usage = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of Object.values(creators)) m.set(c.plateforme, (m.get(c.plateforme) ?? 0) + 1)
    return m
  }, [creators])
  const liste = reglages.plateformes

  const retirer = (p: string) => {
    const n = usage.get(p) ?? 0
    if (n > 0 && !confirm(`${plural(n, 'créatrice')} sur ${p}. Elles restent dans le CRM, mais ${p} ne sera plus proposée à l’ajout. Retirer ?`))
      return
    void sauver({ plateformes: liste.filter((x) => x !== p) })
  }

  return (
    <Card>
      <CardHeader titre="Plateformes" compte={liste.length} sousTitre="Proposées à l’ajout et dans les filtres" />
      <ul className="space-y-1.5 border-t border-zinc-100 px-5 pt-4">
        {liste.map((p) => {
          const n = usage.get(p) ?? 0
          return (
            <li key={p} className="flex h-9 items-center gap-2.5 rounded-lg bg-zinc-50 pr-0.5 pl-3 ring-1 ring-zinc-200/70">
              <PlateformeIcon plateforme={p} className="text-zinc-500" />
              <span className="min-w-0 flex-1 truncate text-sm">{p}</span>
              <span className="text-xs text-zinc-400 tabular-nums" title={`${plural(n, 'créatrice')} sur ${p}`}>
                {n || ''}
              </span>
              <BoutonRetirer
                label={p}
                disabled={bloque || liste.length <= 1}
                title={liste.length <= 1 ? 'Il faut au moins une plateforme' : undefined}
                onClick={() => retirer(p)}
              />
            </li>
          )
        })}
      </ul>
      <Ajouter
        placeholder="Nouvelle plateforme (ex. YouTube)"
        max={30}
        bloque={bloque || liste.length >= 20}
        verifier={(t) => (liste.some((p) => sansAccent(p) === sansAccent(t)) ? 'Cette plateforme existe déjà.' : null)}
        onAjout={(t) => sauver({ plateformes: [...liste, t] })}
      />
      <p className="px-5 pb-4 text-xs leading-relaxed text-zinc-400">
        Instagram, TikTok, Twitter et Reddit remplissent le lien automatiquement depuis le pseudo.
      </p>
    </Card>
  )
}

/* ------------------------------------------------------- éléments de liste */

function LibelleEditable({
  valeur,
  bloque,
  onValide,
  aria,
}: {
  valeur: string
  bloque: boolean
  onValide: (t: string) => boolean
  aria: string
}) {
  const [texte, setTexte] = useState(valeur)
  const focus = useRef(false)
  useEffect(() => {
    if (!focus.current) setTexte(valeur)
  }, [valeur])
  return (
    <input
      value={texte}
      disabled={bloque}
      maxLength={40}
      aria-label={aria}
      onFocus={() => (focus.current = true)}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={() => {
        focus.current = false
        if (!onValide(texte)) setTexte(valeur)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          const el = e.currentTarget
          setTexte(valeur)
          requestAnimationFrame(() => el.blur())
        }
      }}
      className={clsx(champ, 'min-w-0 flex-1 bg-zinc-50 ring-zinc-200/70 focus:bg-white')}
    />
  )
}

function BoutonRetirer({ label, disabled, title, onClick }: { label: string; disabled: boolean; title?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? `Retirer « ${label} »`}
      aria-label={`Retirer « ${label} »`}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-[background-color,color,transform] duration-150 ease-out hover:bg-rose-50 hover:text-rose-700 active:scale-[0.94] disabled:text-zinc-300 disabled:hover:bg-transparent"
    >
      <IconClose className="size-3.5" />
    </button>
  )
}

function Ajouter({
  placeholder,
  max,
  bloque,
  verifier,
  onAjout,
}: {
  placeholder: string
  max: number
  bloque: boolean
  verifier: (t: string) => string | null
  onAjout: (t: string) => Promise<boolean>
}) {
  const [texte, setTexte] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const valider = async (e: FormEvent) => {
    e.preventDefault()
    const t = texte.trim().replace(/\s+/g, ' ')
    if (!t) return ref.current?.focus()
    const probleme = verifier(t)
    if (probleme) return setErreur(probleme)
    setTexte('')
    if (!(await onAjout(t))) setTexte(t)
    ref.current?.focus()
  }
  return (
    <form onSubmit={valider} className="px-5 pt-3 pb-4" noValidate>
      <div className="flex gap-2">
        <input
          ref={ref}
          value={texte}
          maxLength={max}
          disabled={bloque}
          onChange={(e) => {
            setTexte(e.target.value)
            setErreur(null)
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className={clsx(champ, 'min-w-0 flex-1', erreur && 'ring-rose-300')}
        />
        <Button type="submit" size="md" disabled={bloque} aria-label="Ajouter">
          <IconPlus />
          <span className="hidden sm:inline lg:hidden xl:inline">Ajouter</span>
        </Button>
      </div>
      {erreur && <p className="mt-1.5 text-xs text-rose-700">{erreur}</p>}
    </form>
  )
}

/* --------------------------------------------------------------- prompt IA */

const affiche = (p: string) => (p.trim() ? p : PROMPT_DEFAUT)
/** Le prompt par défaut est stocké vide : il suit les améliorations de l'app. */
const aStocker = (t: string) => (t.trim() === PROMPT_DEFAUT.trim() ? '' : t)

function PromptIA({
  prompt,
  sauver,
  bloque,
}: {
  prompt: string
  sauver: (p: Partial<TReglages>) => Promise<boolean>
  bloque: boolean
}) {
  const [texte, setTexte] = useState(() => affiche(prompt))
  const [type, setType] = useState<TypeMessage>('premier_contact')
  const [test, setTest] = useState<{ etat: 'repos' | 'chargement'; message?: string; erreur?: string; quota?: boolean }>({
    etat: 'repos',
  })
  const setIaRestant = useStore((s) => s.setIaRestant)
  const zone = useRef<HTMLTextAreaElement>(null)
  const focus = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dernier = useRef(prompt)

  // Prompt modifié depuis un autre poste : affiché si on n'est pas en train d'écrire.
  useEffect(() => {
    if (!focus.current && !timer.current) {
      setTexte(affiche(prompt))
      dernier.current = prompt
    }
  }, [prompt])
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const enregistrer = async (t: string) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const v = aStocker(t)
    if (v === dernier.current) return true
    dernier.current = v
    const ok = await sauver({ prompt_ia: v })
    if (!ok) dernier.current = prompt
    return ok
  }

  const changer = (t: string) => {
    setTexte(t)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void enregistrer(t), 800)
  }

  const inserer = (nom: string) => {
    const z = zone.current
    if (!z) return
    const debut = z.selectionStart ?? texte.length
    const fin = z.selectionEnd ?? texte.length
    const ajout = `{${nom}}`
    changer(texte.slice(0, debut) + ajout + texte.slice(fin))
    requestAnimationFrame(() => {
      z.focus()
      z.setSelectionRange(debut + ajout.length, debut + ajout.length)
    })
  }

  const reinitialiser = () => {
    const avant = texte
    changer(PROMPT_DEFAUT)
    void enregistrer(PROMPT_DEFAUT)
    toast('Prompt réinitialisé', {
      action: {
        label: 'Annuler',
        onClick: () => {
          setTexte(avant)
          void enregistrer(avant)
        },
      },
    })
  }

  const tester = async () => {
    setTest({ etat: 'chargement', message: test.message })
    // Le serveur lit le prompt dans Supabase : on enregistre d'abord la dernière version.
    if (!(await enregistrer(texte))) return setTest({ etat: 'repos', erreur: 'Prompt non enregistré : test annulé.' })
    const res = await genererMessage({ type, demo: true })
    if (res.ok) {
      setIaRestant(res.restant)
      setTest({ etat: 'repos', message: res.message })
    } else {
      if (res.restant !== undefined) setIaRestant(res.restant)
      setTest({ etat: 'repos', erreur: res.erreur, quota: res.quota, message: test.message })
    }
  }

  const parDefaut = aStocker(texte) === ''
  const variablesAbsentes = VARIABLES.filter(
    (v) => !new RegExp(`\\{\\s*${sansAccent(v.cle)}\\s*\\}`).test(sansAccent(texte)),
  ).length

  return (
    <Card className="mt-4">
      <CardHeader
        titre={
          <>
            <IconEtincelle className="size-4 text-zinc-500" /> Prompt IA
          </>
        }
        sousTitre="Consignes envoyées à l’IA pour chaque message généré depuis une fiche."
        action={
          <span
            className={clsx(
              'mt-0.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
              parDefaut ? 'bg-zinc-100 text-zinc-600' : 'bg-violet-50 text-violet-800 ring-1 ring-violet-200/70',
            )}
          >
            {parDefaut ? 'Par défaut' : 'Personnalisé'}
          </span>
        }
      />
      <div className="grid grid-cols-1 gap-5 border-t border-zinc-100 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <label htmlFor="prompt-ia" className="sr-only">
            Prompt IA
          </label>
          <textarea
            id="prompt-ia"
            ref={zone}
            value={texte}
            disabled={bloque}
            maxLength={PROMPT_MAX}
            onFocus={() => (focus.current = true)}
            onChange={(e) => changer(e.target.value)}
            onBlur={() => {
              focus.current = false
              void enregistrer(texte)
            }}
            rows={13}
            spellCheck
            className="block w-full resize-y rounded-xl border-0 bg-white px-3.5 py-3 text-base leading-relaxed ring-1 ring-zinc-200 focus:ring-2 focus:ring-zinc-900 focus:outline-none disabled:bg-zinc-50 sm:text-sm"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-zinc-400 tabular-nums">
              {texte.length.toLocaleString('fr-FR')} / {PROMPT_MAX.toLocaleString('fr-FR')} caractères
              {variablesAbsentes > 0 && ` · ${plural(variablesAbsentes, 'variable')} non utilisée${variablesAbsentes > 1 ? 's' : ''}`}
            </span>
            <Button size="sm" variant="ghost" onClick={reinitialiser} disabled={bloque || parDefaut}>
              Réinitialiser par défaut
            </Button>
          </div>
        </div>

        <aside className="space-y-5 text-sm">
          <div>
            <h3 className="mb-2 text-[13px] font-medium text-zinc-500">Variables · cliquer pour insérer</h3>
            <ul className="space-y-1">
              {VARIABLES.map((v) => (
                <li key={v.cle} className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={bloque}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => inserer(v.cle)}
                    className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-800 transition-[background-color,transform] duration-150 ease-out hover:bg-zinc-200 active:scale-[0.96]"
                  >
                    {`{${v.cle}}`}
                  </button>
                  <span className="truncate text-[13px] text-zinc-500">{v.description}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-zinc-500">
              <IconCadenas /> Règles du serveur, toujours appliquées
            </h3>
            <ul className="space-y-1 text-[13px] leading-snug text-zinc-600">
              {REGLES_FIXES.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-zinc-400" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Tester */}
      <div className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Tester le prompt</p>
            <p className="mt-0.5 text-[13px] text-zinc-500">
              Sur une créatrice de démo : @{CREATRICE_DEMO.pseudo} · {CREATRICE_DEMO.plateforme} ·{' '}
              {abonnesTexte(CREATRICE_DEMO.abonnes)} abonnés · {ETAPE_LABEL[CREATRICE_DEMO.etape]}
            </p>
          </div>
          <QuotaIA />
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Segmente
            nom="type-test"
            label="Type de message à tester"
            options={TYPES_MESSAGE}
            valeur={type}
            onChange={setType}
            className="min-w-0 sm:w-[380px]"
          />
          <Button variant="primary" onClick={() => void tester()} disabled={bloque || test.etat === 'chargement'} className="sm:w-[120px]">
            {test.etat === 'chargement' ? (
              <>
                <Spinner className="size-4 text-current" /> Test…
              </>
            ) : (
              <>
                <IconEtincelle /> Tester
              </>
            )}
          </Button>
        </div>
        {test.etat === 'chargement' && !test.message && (
          <div className="mt-3 max-w-[640px] space-y-2 rounded-xl bg-white p-4 ring-1 ring-zinc-200">
            <Squelette className="h-3 w-[90%]" />
            <Squelette className="h-3 w-[80%]" />
            <Squelette className="h-3 w-[55%]" />
          </div>
        )}
        {test.message && (
          <Resultat attenue={test.etat === 'chargement'}>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{test.message}</p>
          </Resultat>
        )}
        {test.erreur && (
          <p
            role="alert"
            className={clsx(
              'apparition mt-3 max-w-[640px] rounded-lg px-3 py-2 text-[13px] ring-1',
              test.quota ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-rose-50 text-rose-800 ring-rose-200',
            )}
          >
            {test.erreur}
          </p>
        )}
      </div>
    </Card>
  )
}

function Resultat({ children, attenue }: { children: ReactNode; attenue: boolean }) {
  return (
    <div
      data-testid="resultat-test"
      className={clsx(
        'apparition mt-3 max-w-[640px] rounded-xl bg-white px-4 py-3 ring-1 ring-zinc-200 transition-opacity duration-150',
        attenue && 'opacity-60',
      )}
    >
      <p className="mb-1 text-xs font-medium text-zinc-400">Exemple généré</p>
      {children}
    </div>
  )
}

function ReglagesSquelette() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Chargement des réglages">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="space-y-3 p-5">
          <Squelette className="h-4 w-32" />
          <Squelette className="h-3 w-48" />
          <Squelette className="mt-5 h-9 w-full" />
          <Squelette className="h-9 w-full" />
          <Squelette className="h-9 w-3/4" />
        </Card>
      ))}
    </div>
  )
}
