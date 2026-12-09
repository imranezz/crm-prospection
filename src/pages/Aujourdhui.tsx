import clsx from 'clsx'
import { useMemo, type ReactNode } from 'react'
import { CreatriceCell, LienProfil } from '../components/Creatrice'
import { Button, Card, CardHeader, EtapeBadge, EtatVide, IconCoche, IconPlus, Kbd, PageHeader, useV2 } from '../components/ui'
import { fmtHeure, fmtIlYa, fmtJourLong, plural } from '../lib/format'
import { dayKey, joursDeRetard, proposerRefus, relanceStatut } from '../lib/rules'
import type { Creator } from '../lib/types'
import { useRegles, useStore } from '../store'

export function Aujourdhui() {
  const creators = useStore((s) => s.creators)
  const events = useStore((s) => s.events)
  const flash = useStore((s) => s.flash)
  const ouvrirAjout = useStore((s) => s.ouvrirAjout)
  const { delai_relance_jours: delai } = useRegles()
  const today = dayKey()

  const d = useMemo(() => {
    const liste = Object.values(creators)
    const aRelancer = liste
      .filter((c) => {
        const s = relanceStatut(c, today)
        return s === 'retard' || s === 'aujourdhui'
      })
      .sort((a, b) => a.prochaine_relance!.localeCompare(b.prochaine_relance!) || a.premier_contact_at.localeCompare(b.premier_contact_at))
    const enRetard = aRelancer.filter((c) => relanceStatut(c, today) === 'retard').length
    const enCours = liste
      .filter((c) => c.etape === 'a_repondu' || c.etape === 'appel_prevu')
      .sort((a, b) => b.derniere_action_at.localeCompare(a.derniere_action_at))
    const contactees = liste
      .filter((c) => dayKey(c.premier_contact_at) === today)
      .sort((a, b) => b.premier_contact_at.localeCompare(a.premier_contact_at))
    const compte = { message_envoye: 0, relance: 0, reponse: 0, appel_prevu: 0, signee: 0, refusee: 0 }
    for (const e of Object.values(events)) if (dayKey(e.date) === today) compte[e.type]++
    return { aRelancer, enRetard, enCours, contactees, compte }
  }, [creators, events, today])

  return (
    <>
      <PageHeader
        titre="Aujourd’hui"
        sousTitre={fmtJourLong()}
        action={
          <Button variant="primary" size="lg" onClick={() => ouvrirAjout(true)}>
            <IconPlus />
            Ajouter une créatrice
            <Kbd>N</Kbd>
          </Button>
        }
      />

      <Compteur compte={d.compte} enRetard={d.enRetard} />

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="min-w-0">
          <CardHeader
            titre="À relancer aujourd’hui"
            compte={d.aRelancer.length}
            sousTitre={
              d.enRetard > 0 ? (
                <span className="text-red-700">
                  dont {plural(d.enRetard, 'relance')} en retard
                </span>
              ) : (
                `Contactées sans réponse depuis ${plural(delai, 'jour')}`
              )
            }
          />
          {d.aRelancer.length === 0 ? (
            <Vide titre="Aucune relance à faire" icone={<IconCoche />}>
              Rien à relancer aujourd’hui. Les créatrices contactées sans réponse depuis {plural(delai, 'jour')} apparaîtront ici.
            </Vide>
          ) : (
            <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
              {d.aRelancer.map((c) => (
                <LigneRelance key={c.id} c={c} today={today} flash={flash[c.id]} />
              ))}
            </ul>
          )}
        </Card>

        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Card>
            <CardHeader titre="Conversations en cours" compte={d.enCours.length} sousTitre="Réponses à transformer en appel, appels à conclure" />
            {d.enCours.length === 0 ? (
              <Vide titre="Aucune conversation en cours">Les créatrices qui répondent apparaîtront ici.</Vide>
            ) : (
              <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
                {d.enCours.map((c) => (
                  <LigneEnCours key={c.id} c={c} flash={flash[c.id]} />
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader titre="Contactées aujourd’hui" compte={d.contactees.length} />
            {d.contactees.length === 0 ? (
              <Vide titre="Aucun message aujourd’hui">
                Aucun message envoyé pour l’instant. Appuie sur <kbd className="rounded bg-zinc-100 px-1.5 font-sans text-xs">N</kbd> pour
                ajouter une créatrice.
              </Vide>
            ) : (
              <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
                {d.contactees.map((c) => (
                  <li key={c.id} className={clsx('flex items-center gap-3 px-5 py-2.5', flash[c.id] && 'animate-flash')}>
                    <CreatriceCell c={c} className="flex-1" />
                    <span className="text-[13px] text-zinc-400 tabular-nums">{fmtHeure(c.premier_contact_at)}</span>
                    <EtapeBadge etape={c.etape} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}

function Compteur({ compte, enRetard }: { compte: Record<string, number>; enRetard: number }) {
  const { objectif_jour: OBJECTIF_JOUR } = useRegles()
  const n = compte.message_envoye
  const ratio = Math.min(1, n / OBJECTIF_JOUR)
  const atteint = n >= OBJECTIF_JOUR
  const stats = [
    { label: 'Relances faites', valeur: compte.relance },
    { label: 'Réponses', valeur: compte.reponse },
    { label: 'Appels prévus', valeur: compte.appel_prevu },
    { label: 'Signatures', valeur: compte.signee },
    { label: 'Relances en retard', valeur: enRetard, alerte: enRetard > 0 },
  ]
  return (
    <Card className="px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-[240px] flex-1">
          <p className="text-[13px] font-medium text-zinc-500">Messages envoyés aujourd’hui</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-5xl font-semibold tracking-[-0.03em]" aria-live="polite">
              {n}
            </span>
            <span className="text-xl font-medium text-zinc-400">/ {OBJECTIF_JOUR}</span>
          </p>
          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-100"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={OBJECTIF_JOUR}
            aria-valuenow={n}
            aria-label="Progression vers l’objectif du jour"
          >
            <div
              className={clsx(
                'h-full origin-left rounded-full transition-transform duration-500 ease-out',
                atteint ? 'bg-emerald-500' : 'bg-zinc-900',
              )}
              style={{ transform: `scaleX(${ratio})` }}
            />
          </div>
          <p className="mt-2 text-[13px] text-zinc-500">
            {atteint ? 'Objectif du jour atteint.' : `Encore ${plural(OBJECTIF_JOUR - n, 'message')} pour atteindre l’objectif.`}
          </p>
        </div>
        <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-3 sm:w-auto sm:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-[13px] whitespace-nowrap text-zinc-500">{s.label}</dt>
              <dd className={clsx('mt-0.5 text-2xl font-semibold tracking-[-0.02em]', s.alerte && 'text-red-600')}>{s.valeur}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}

function LigneRelance({ c, today, flash }: { c: Creator; today: string; flash?: number }) {
  const relancer = useStore((s) => s.relancer)
  const changerEtape = useStore((s) => s.changerEtape)
  const { max_relances: MAX_RELANCES } = useRegles()
  const retard = relanceStatut(c, today) === 'retard'
  const proposer = proposerRefus(c, today, MAX_RELANCES)
  const jours = joursDeRetard(c, today)

  return (
    <li className={clsx('flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3', flash && 'animate-flash')}>
      <CreatriceCell
        c={c}
        className="min-w-[200px] flex-1"
        meta={
          <>
            @{c.pseudo} · contactée {fmtIlYa(c.premier_contact_at)} ·{' '}
            {proposer ? (
              <span className="font-medium text-amber-700">{MAX_RELANCES} relances sans réponse</span>
            ) : c.nb_relances === 0 ? (
              '1re relance'
            ) : (
              `${plural(c.nb_relances, 'relance')} déjà`
            )}
          </>
        }
      />
      <span
        className={clsx(
          'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
          retard ? 'bg-red-50 text-red-700 ring-1 ring-red-200' : 'bg-zinc-100 text-zinc-600',
        )}
      >
        {retard ? `En retard · ${jours} j` : 'Aujourd’hui'}
      </span>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
        <LienProfil c={c} />
        {proposer ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => void relancer(c.id)} title="Relancer une fois de plus">
              Relancer encore
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => void changerEtape(c.id, 'refusee', 'pas_de_reponse')}
              title="Passer en refusée, motif « pas de réponse »"
            >
              Refusée<span className="hidden sm:inline"> · pas de réponse</span>
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={() => void changerEtape(c.id, 'a_repondu')}>
              A répondu
            </Button>
            <Button size="sm" variant="primary" onClick={() => void relancer(c.id)}>
              Relancé
            </Button>
          </>
        )}
      </div>
    </li>
  )
}

function LigneEnCours({ c, flash }: { c: Creator; flash?: number }) {
  const changerEtape = useStore((s) => s.changerEtape)
  const demanderRefus = useStore((s) => s.demanderRefus)
  return (
    <li className={clsx('px-5 py-3', flash && 'animate-flash')}>
      <div className="flex items-center gap-3">
        <CreatriceCell
          c={c}
          className="flex-1"
          meta={
            <>
              {c.etape === 'a_repondu' ? 'A répondu' : 'Appel prévu'} {fmtIlYa(c.derniere_action_at)}
            </>
          }
        />
        <EtapeBadge etape={c.etape} />
      </div>
      <div className="mt-2 flex justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={() => demanderRefus(c.id)}>
          Refusée
        </Button>
        {c.etape === 'a_repondu' ? (
          <Button size="sm" variant="primary" onClick={() => void changerEtape(c.id, 'appel_prevu')}>
            Appel prévu
          </Button>
        ) : (
          <Button size="sm" variant="success" onClick={() => void changerEtape(c.id, 'signee')}>
            Signée
          </Button>
        )}
      </div>
    </li>
  )
}

/** v1 : une phrase ; v2 : état vide avec titre et pictogramme. */
function Vide({ children, titre, icone }: { children: ReactNode; titre: string; icone?: ReactNode }) {
  const v2 = useV2()
  if (v2)
    return (
      <EtatVide titre={titre} icone={icone} className="border-t border-zinc-100 py-8">
        {children}
      </EtatVide>
    )
  return <p className="border-t border-zinc-100 px-5 py-8 text-center text-sm text-zinc-500">{children}</p>
}
