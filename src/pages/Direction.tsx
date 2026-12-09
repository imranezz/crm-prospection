import clsx from 'clsx'
import { useMemo, useState, type ReactNode } from 'react'
import { GraphiqueJours } from '../components/GraphiqueJours'
import { Button, Card, CardHeader, EtatVide, IconReglages, PageHeader, useV2 } from '../components/ui'
import { fmtDelta, fmtIlYa, fmtJourLong, fmtPct, fmtPoints, plural } from '../lib/format'
import { libelleMotif } from '../lib/reglages'
import { addDays, dayKey, EVENT_LABEL, relanceStatut } from '../lib/rules'
import {
  OBJECTIFS,
  parJour,
  repartitionMotifs,
  semaine,
  serie14,
  TAUX_INFO,
  verdict,
  type Compteurs,
  type Taux,
  type Verdict,
} from '../lib/stats'
import type { EventType, Motif } from '../lib/types'
import { useRegles, useStore } from '../store'

const VIDE: Compteurs = { message_envoye: 0, relance: 0, reponse: 0, appel_prevu: 0, signee: 0, refusee: 0 }

const DOT: Record<EventType, string> = {
  message_envoye: 'bg-zinc-400',
  relance: 'bg-amber-400',
  reponse: 'bg-sky-500',
  appel_prevu: 'bg-violet-500',
  signee: 'bg-emerald-500',
  refusee: 'bg-rose-400',
}

const courte = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const plage = (de: string, a: string) => {
  const d = (k: string) => {
    const [y, m, j] = k.split('-').map(Number)
    return courte.format(new Date(y, m - 1, j))
  }
  return `${d(de)} – ${d(a)}`
}

export function Direction() {
  const creators = useStore((s) => s.creators)
  const events = useStore((s) => s.events)
  const ouvrirFiche = useStore((s) => s.ouvrirFiche)
  const regles = useRegles()
  const v2 = useV2()
  const today = dayKey()

  const d = useMemo(() => {
    const evs = Object.values(events)
    const liste = Object.values(creators)
    const jours = parJour(evs)
    const motifs = repartitionMotifs(liste)
    const sem = semaine(jours, today)
    return {
      auj: jours.get(today) ?? VIDE,
      hier: jours.get(addDays(today, -1)) ?? VIDE,
      enRetard: liste.filter((c) => relanceStatut(c, today) === 'retard').length,
      sem,
      motifs,
      verdict: verdict(sem, motifs[0] ?? null, regles),
      serie: serie14(jours, today),
      recents: evs.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
      total: liste.length,
    }
  }, [creators, events, today, regles])

  if (d.total === 0) return <BaseVide />

  const tuiles: { label: string; v: number; hier?: number; alerte?: boolean }[] = [
    { label: 'Messages envoyés', v: d.auj.message_envoye, hier: d.hier.message_envoye },
    { label: 'Relances', v: d.auj.relance, hier: d.hier.relance },
    { label: 'Réponses', v: d.auj.reponse, hier: d.hier.reponse },
    { label: 'Appels prévus', v: d.auj.appel_prevu, hier: d.hier.appel_prevu },
    { label: 'Signatures', v: d.auj.signee, hier: d.hier.signee },
    { label: 'Relances en retard', v: d.enRetard, alerte: d.enRetard > 0 },
  ]

  return (
    <>
      <PageHeader
        titre="Direction"
        sousTitre={`Récap du ${fmtJourLong()} · mis à jour en temps réel`}
        action={
          v2 && (
            <a
              href="#/reglages"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3.5 text-sm font-medium text-zinc-800 shadow-xs ring-1 ring-zinc-200 transition-[transform,background-color,box-shadow] duration-150 ease-out hover:bg-zinc-50 hover:ring-zinc-300 active:scale-[0.97]"
            >
              <IconReglages />
              Réglages
            </a>
          )
        }
      />

      {/* Récap du jour */}
      <h2 className="mb-2 text-[13px] font-medium text-zinc-500">Aujourd’hui</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tuiles.map((t) => (
          <Card key={t.label} className={clsx('px-4 py-3.5', t.alerte && 'bg-red-50/70 ring-red-200')}>
            <p className={clsx('text-[13px]', t.alerte ? 'text-red-700' : 'text-zinc-500')}>{t.label}</p>
            <p className={clsx('mt-1 text-3xl font-semibold tracking-[-0.02em]', t.alerte && 'text-red-700')}>{t.v}</p>
            <p className="mt-0.5 text-xs text-zinc-400">
              {t.hier !== undefined ? `hier : ${t.hier}` : t.alerte ? 'à traiter par la prospection' : 'aucune'}
            </p>
          </Card>
        ))}
      </div>

      {/* Verdict */}
      <VerdictCard v={d.verdict} />

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            titre="Vue semaine"
            sousTitre={`${plage(d.sem.debut, d.sem.fin)} comparé au ${plage(d.sem.prevDebut, d.sem.prevFin)}`}
          />
          <TableSemaine sem={d.sem} />
        </Card>

        <Card>
          <CardHeader titre="Activité par jour" sousTitre="14 derniers jours · survoler une colonne pour le détail" />
          <div className="px-5 pb-5">
            <GraphiqueJours serie={d.serie} />
          </div>
        </Card>

        <Card>
          <CardHeader
            titre="Motifs d’arrêt"
            compte={d.motifs.reduce((s, m) => s + m.n, 0)}
            sousTitre="Créatrices passées en refusée, toutes périodes"
          />
          <Motifs motifs={d.motifs} />
        </Card>

        <Card>
          <CardHeader titre="Dernières actions" sousTitre="En direct depuis l’espace prospection" />
          <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
            {d.recents.map((e) => {
              const c = creators[e.creator_id]
              if (!c) return null
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => ouvrirFiche(c.id)}
                    className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm transition-colors duration-150 hover:bg-zinc-50"
                  >
                    <span className={clsx('size-2 shrink-0 rounded-full', DOT[e.type])} />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{c.nom || `@${c.pseudo}`}</span>
                      <span className="text-zinc-500"> · {EVENT_LABEL[e.type]}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-zinc-400">{fmtIlYa(e.date)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <ResetDemo />
    </>
  )
}

function VerdictCard({ v }: { v: Verdict }) {
  const ok = v.ton === 'ok'
  const ajuster = v.ton === 'ajuster'
  return (
    <section
      className={clsx(
        'mt-4 rounded-2xl px-5 py-5 ring-1 sm:px-6',
        ok && 'bg-emerald-50/80 ring-emerald-200',
        ajuster && 'bg-amber-50/80 ring-amber-200',
        v.ton === 'neutre' && 'bg-white ring-zinc-200',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={clsx(
            'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-white',
            ok ? 'bg-emerald-600' : ajuster ? 'bg-amber-500' : 'bg-zinc-400',
          )}
          aria-hidden
        >
          {ok ? (
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3.5 8.5 3 3 6-7" />
            </svg>
          ) : (
            <span className="text-sm font-bold">!</span>
          )}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">Verdict de la semaine</p>
          <h2
            className={clsx(
              'mt-0.5 text-xl font-semibold tracking-[-0.02em]',
              ok ? 'text-emerald-900' : ajuster ? 'text-amber-950' : 'text-zinc-900',
            )}
          >
            {v.titre}
          </h2>
          <p className="mt-1 max-w-[75ch] text-sm leading-relaxed text-zinc-700">{v.resume}</p>
          {v.points.length > 0 && (
            <ul className="mt-3 grid gap-x-8 gap-y-1 text-[13px] text-zinc-600 md:grid-cols-2">
              {v.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-zinc-400" />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}

function TableSemaine({ sem }: { sem: ReturnType<typeof semaine> }) {
  const volumes: { label: string; cle: EventType; neutre?: boolean }[] = [
    { label: 'Messages envoyés', cle: 'message_envoye' },
    { label: 'Relances', cle: 'relance' },
    { label: 'Réponses', cle: 'reponse' },
    { label: 'Appels prévus', cle: 'appel_prevu' },
    { label: 'Signatures', cle: 'signee' },
    { label: 'Refus', cle: 'refusee', neutre: true },
  ]
  const taux: (keyof Taux)[] = ['reponse', 'appel', 'signature', 'conversion']

  const th = 'px-3 py-2 text-right text-xs font-medium text-zinc-500'
  return (
    <div className="overflow-x-auto border-t border-zinc-100">
      <table className="w-full min-w-[440px] text-sm">
        <thead>
          <tr className="border-b border-zinc-100">
            <th className="py-2 pr-3 pl-5 text-left text-xs font-medium text-zinc-500">Indicateur</th>
            <th className={th}>7 derniers j.</th>
            <th className={th}>7 j. précédents</th>
            <th className={clsx(th, 'pr-5')}>Évolution</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <SousTitre>Totaux</SousTitre>
          {volumes.map((l) => {
            const a = sem.cur[l.cle]
            const b = sem.prev[l.cle]
            return (
              <tr key={l.cle} className="border-b border-zinc-50">
                <td className="py-2 pr-3 pl-5 text-zinc-700">{l.label}</td>
                <td className="px-3 py-2 text-right font-semibold">{a}</td>
                <td className="px-3 py-2 text-right text-zinc-500">{b}</td>
                <td className={clsx('py-2 pr-5 pl-3 text-right', couleurDelta(a - b, l.neutre))}>{fmtDelta(a - b)}</td>
              </tr>
            )
          })}
          <SousTitre>Taux</SousTitre>
          {taux.map((k) => {
            const a = sem.tauxCur[k]
            const b = sem.tauxPrev[k]
            const objectif = OBJECTIFS[k]!
            const atteint = a !== null && a >= objectif
            return (
              <tr key={k} className="border-b border-zinc-50 last:border-0">
                <td className="py-2 pr-3 pl-5">
                  <span className="block text-zinc-700">{TAUX_INFO[k].label}</span>
                  <span className="block text-xs text-zinc-400">
                    {TAUX_INFO[k].formule} · objectif {fmtPct(objectif)}
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {a !== null && (
                      <span
                        className={clsx('size-1.5 rounded-full', atteint ? 'bg-emerald-500' : 'bg-amber-500')}
                        title={atteint ? 'Objectif atteint' : 'Sous l’objectif'}
                      />
                    )}
                    <span className="sr-only">{atteint ? 'Objectif atteint :' : 'Sous l’objectif :'}</span>
                    {fmtTaux(a)}
                  </span>
                </td>
                <td className="px-3 py-2 text-right text-zinc-500">{fmtTaux(b)}</td>
                <td className={clsx('py-2 pr-5 pl-3 text-right', a !== null && b !== null && couleurDelta(Math.round((a - b) * 100)))}>
                  {a === null || b === null ? '—' : fmtPoints(a - b)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const fmtTaux = (r: number | null) =>
  r === null ? '—' : `${(r * 100).toLocaleString('fr-FR', { maximumFractionDigits: r < 0.1 ? 1 : 0 })} %`

function couleurDelta(d: number, neutre?: boolean) {
  if (d === 0 || neutre) return 'text-zinc-500'
  return d > 0 ? 'text-emerald-700' : 'text-rose-700'
}

function SousTitre({ children }: { children: ReactNode }) {
  return (
    <tr>
      <td colSpan={4} className="bg-zinc-50/70 py-1.5 pl-5 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
        {children}
      </td>
    </tr>
  )
}

function Motifs({ motifs }: { motifs: { motif: Motif; n: number }[] }) {
  const { motifs: definitions } = useRegles()
  const v2 = useV2()
  const total = motifs.reduce((s, m) => s + m.n, 0)
  const max = Math.max(1, ...motifs.map((m) => m.n))
  if (total === 0 && v2)
    return (
      <EtatVide titre="Aucun refus pour l’instant" className="border-t border-zinc-100 py-8">
        Les motifs apparaissent ici dès qu’une créatrice passe en refusée.
      </EtatVide>
    )
  if (total === 0) return <p className="border-t border-zinc-100 px-5 py-8 text-center text-sm text-zinc-500">Aucun refus pour l’instant.</p>
  return (
    <ul className="space-y-3 border-t border-zinc-100 px-5 py-4">
      {motifs.map((m) => (
        <li key={m.motif}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-zinc-700">{libelleMotif(m.motif, definitions)}</span>
            <span className="tabular-nums">
              <span className="font-semibold">{m.n}</span>
              <span className="ml-2 text-zinc-400">{Math.round((m.n / total) * 100)} %</span>
            </span>
          </div>
          <div className="h-2 rounded-r-[4px] bg-zinc-100">
            <div className="h-full rounded-r-[4px] bg-zinc-800" style={{ width: `${(m.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function BaseVide() {
  const resetDemo = useStore((s) => s.resetDemo)
  const [chargement, setChargement] = useState(false)
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl bg-white p-6 text-center shadow-xs ring-1 ring-zinc-200">
      <h1 className="text-lg font-semibold">Aucune donnée pour l’instant</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Le récap se remplit dès que la prospection ajoute des créatrices. Pour une démo, charge 30 créatrices fictives sur 14 jours.
      </p>
      <Button
        variant="primary"
        className="mt-5"
        disabled={chargement}
        onClick={async () => {
          setChargement(true)
          await resetDemo()
          setChargement(false)
        }}
      >
        {chargement ? 'Chargement…' : 'Charger les données de démo'}
      </Button>
    </div>
  )
}

function ResetDemo() {
  const resetDemo = useStore((s) => s.resetDemo)
  const total = useStore((s) => Object.keys(s.creators).length)
  const [chargement, setChargement] = useState(false)
  return (
    <p className="mt-10 text-center text-[13px] text-zinc-400">
      {plural(total, 'créatrice')} en base ·{' '}
      <button
        type="button"
        disabled={chargement}
        className="underline decoration-zinc-300 underline-offset-2 hover:text-zinc-700"
        onClick={async () => {
          if (!confirm('Remplacer TOUTES les données par les 30 créatrices de démo ? Cette action efface ce qui a été saisi.')) return
          setChargement(true)
          await resetDemo()
          setChargement(false)
        }}
      >
        {chargement ? 'Rechargement…' : 'Recharger les données de démo'}
      </button>
    </p>
  )
}
