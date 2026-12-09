import clsx from 'clsx'
import { useState } from 'react'
import { fmtJourAxe, fmtJourComplet } from '../lib/format'
import type { Compteurs } from '../lib/stats'
import { useV2 } from './ui'

type Jour = Compteurs & { jour: string }

const HAUTEUR = 168

function graduation(max: number): { pas: number; haut: number } {
  const brut = Math.max(1, max) / 4
  const pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((p) => p >= brut) ?? Math.ceil(brut / 100) * 100
  return { pas, haut: Math.max(pas, Math.ceil(Math.max(1, max) / pas) * pas) }
}

/**
 * Messages envoyés et réponses par jour sur 14 jours : 7 jours précédents | 7 derniers jours.
 * Colonnes groupées (≤ 12 px, coin de 4 px côté donnée, 2 px d'écart), survol = détail du jour.
 */
export function GraphiqueJours({ serie }: { serie: Jour[] }) {
  const [survol, setSurvol] = useState<number | null>(null)
  // v2 : libellés de période au-dessus du tracé (en v1 ils pouvaient passer sous une barre haute).
  const v2 = useV2()
  const max = Math.max(...serie.map((d) => Math.max(d.message_envoye, d.reponse)))
  const { pas, haut } = graduation(max)
  const ticks = Array.from({ length: haut / pas + 1 }, (_, i) => i * pas)
  const h = (v: number) => (v / haut) * HAUTEUR

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-serie-1" /> Messages envoyés
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-serie-2" /> Réponses
        </span>
      </div>

      <div className="flex gap-2">
        {/* Axe Y (v2 : décalé de la hauteur des libellés de période) */}
        <div className={clsx('shrink-0', v2 && 'pt-5')}>
          <div className="relative w-5 text-right text-[11px] text-zinc-400 tabular-nums" style={{ height: HAUTEUR }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: h(t) }}>
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="relative flex-1">
          {/* v2 : libellés des deux périodes au-dessus du tracé, jamais cachés par une barre haute */}
          {v2 && (
            <div className="relative h-5">
              <span className="absolute top-0 left-[calc(50%-6px)] -translate-x-full text-[11px] whitespace-nowrap text-zinc-400">
                7 jours précédents
              </span>
              <span className="absolute top-0 left-[calc(50%+6px)] text-[11px] font-medium whitespace-nowrap text-zinc-600">
                7 derniers jours
              </span>
            </div>
          )}
          {/* Grille */}
          <div className="relative" style={{ height: HAUTEUR }}>
            {ticks.map((t) => (
              <div
                key={t}
                className={clsx('absolute inset-x-0 h-px', t === 0 ? 'bg-zinc-300' : 'bg-zinc-100')}
                style={{ bottom: h(t) }}
              />
            ))}
            {/* Séparation des deux semaines */}
            <div className={clsx('absolute bottom-0 left-1/2 w-px bg-zinc-200', v2 ? '-top-5' : 'top-0')} />
            {!v2 && (
              <>
                <span className="absolute -top-0.5 left-[calc(50%-6px)] -translate-x-full text-[11px] text-zinc-400">
                  7 jours précédents
                </span>
                <span className="absolute -top-0.5 left-[calc(50%+6px)] text-[11px] font-medium text-zinc-600">
                  7 derniers jours
                </span>
              </>
            )}

            {/* Colonnes */}
            <div className="absolute inset-0 flex">
              {serie.map((d, i) => (
                <div
                  key={d.jour}
                  tabIndex={0}
                  role="img"
                  aria-label={`${fmtJourComplet(d.jour)} : ${d.message_envoye} messages, ${d.reponse} réponses`}
                  onPointerEnter={() => setSurvol(i)}
                  onPointerLeave={() => setSurvol((s) => (s === i ? null : s))}
                  onFocus={() => setSurvol(i)}
                  onBlur={() => setSurvol((s) => (s === i ? null : s))}
                  className={clsx(
                    'relative flex flex-1 items-end justify-center gap-[2px] rounded-t-md outline-none',
                    survol === i && 'bg-zinc-100/70',
                  )}
                >
                  <Barre valeur={d.message_envoye} hauteur={h(d.message_envoye)} couleur="bg-serie-1" />
                  <Barre valeur={d.reponse} hauteur={h(d.reponse)} couleur="bg-serie-2" />
                </div>
              ))}
            </div>

            {/* Infobulle */}
            {survol !== null && <Infobulle jour={serie[survol]} index={survol} total={serie.length} />}
          </div>

          {/* Axe X */}
          <div className="mt-2 flex">
            {serie.map((d, i) => {
              const { jour, date } = fmtJourAxe(d.jour)
              const auj = i === serie.length - 1
              return (
                <div key={d.jour} className="flex-1 text-center text-[11px] leading-tight text-zinc-400 tabular-nums">
                  <div className={clsx(auj && 'font-semibold text-zinc-900')}>{auj ? 'auj.' : jour}</div>
                  <div className={clsx(auj && 'text-zinc-700')}>{date}</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function Barre({ valeur, hauteur, couleur }: { valeur: number; hauteur: number; couleur: string }) {
  if (valeur === 0) return <span className="w-full max-w-3" />
  return <span className={clsx('w-full max-w-3 rounded-t-[4px]', couleur)} style={{ height: Math.max(2, hauteur) }} />
}

function Infobulle({ jour: d, index, total }: { jour: Jour; index: number; total: number }) {
  const gauche = ((index + 0.5) / total) * 100
  const lignes = [
    { label: 'Messages', v: d.message_envoye, cle: 'bg-serie-1' },
    { label: 'Réponses', v: d.reponse, cle: 'bg-serie-2' },
    { label: 'Relances', v: d.relance },
    { label: 'Appels prévus', v: d.appel_prevu },
    { label: 'Signatures', v: d.signee },
  ]
  return (
    <div
      className={clsx(
        'pointer-events-none absolute top-3 z-10 w-44 rounded-xl bg-white px-3 py-2.5 text-[13px] shadow-lg ring-1 ring-zinc-900/10',
        index < total / 2 ? 'ml-3' : '-ml-3 -translate-x-full',
      )}
      style={{ left: `${gauche}%` }}
    >
      <p className="mb-1.5 text-xs font-medium text-zinc-500 first-letter:uppercase">{fmtJourComplet(d.jour)}</p>
      <ul className="space-y-1">
        {lignes.map((l) => (
          <li key={l.label} className="flex items-center gap-2">
            <span className={clsx('h-0.5 w-2.5 rounded-full', l.cle ?? 'bg-transparent')} />
            <span className="font-semibold text-zinc-900 tabular-nums">{l.v}</span>
            <span className="text-zinc-500">{l.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
