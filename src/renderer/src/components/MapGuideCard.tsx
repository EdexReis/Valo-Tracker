import { useEffect, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import type { MatchSummary } from '@shared/types'
import { mapGuide } from '@shared/stats'
import { useApp } from '../store'
import { tr } from '@shared/i18n'

/** During agent select: the player's own record on this map, best agents and latest scores. */
export default function MapGuideCard(): JSX.Element | null {
  const { stage, status } = useApp()
  const [matches, setMatches] = useState<MatchSummary[] | null>(null)
  const map = stage?.mapName
  const inPregame = status.gameState === 'PREGAME'

  useEffect(() => {
    if (!map || !inPregame) {
      setMatches(null)
      return
    }
    let cancelled = false
    void window.api.getStats().then((s) => !cancelled && setMatches(s.matches))
    return () => {
      cancelled = true
    }
  }, [map, inPregame])

  if (!inPregame || !map || !matches) return null
  const guide = mapGuide(matches, map)
  return (
    <section className="mb-5 space-y-3 rounded border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <Lightbulb className="shrink-0 text-emerald-400" size={20} />
        <h2 className="font-bold">{tr('{map} rehberi', { map })}</h2>
        {guide && <span className="text-val-mute">{tr('{w}G {l}M · %{rate} galibiyet', { w: guide.wins, l: guide.losses, rate: guide.winRate })}</span>}
      </div>
      {!guide ? (
        <p className="text-val-mute">{tr('Bu haritada kayıtlı maçın yok.')}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {guide.agents.map((a) => (
              <div key={a.key} className="flex items-center gap-2 rounded border border-val-line bg-val-panel px-3 py-2">
                {a.icon && <img src={a.icon} alt="" className="h-9 w-9 rounded bg-val-raised" />}
                <div className="leading-tight">
                  <div className="font-bold">
                    {a.key} <span className={a.winRate >= 50 ? 'text-emerald-400' : 'text-val-red'}>%{a.winRate}</span>
                  </div>
                  <div className="text-xs text-val-mute">
                    {tr('{n} maç', { n: a.games })} · K/D {a.kd.toFixed(2)} · ACS {a.acs}
                    {a.games < 3 && ` · ${tr('az veri')}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-val-mute">{tr('Son maçların')}</span>
            {guide.recent.map((m) => (
              <span
                key={m.matchId}
                title={`${m.agentName} · ${m.kills}/${m.deaths}/${m.assists}`}
                className={`flex items-center gap-1 rounded border px-2 py-1 font-bold ${
                  m.result === 'win' ? 'border-emerald-400/60 text-emerald-300' : m.result === 'loss' ? 'border-val-red/60 text-val-red' : 'border-val-line text-val-mute'
                }`}
              >
                {m.agentIcon && <img src={m.agentIcon} alt="" className="h-4 w-4 rounded" />}
                {m.roundsWon}-{m.roundsLost}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
