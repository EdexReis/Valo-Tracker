import type { MatchDetail, ReportPlayer } from '@shared/types'
import { tr } from '@shared/i18n'

const label = (p: ReportPlayer): string => (p.isSelf ? tr('Sen') : (p.name ?? p.agentName))

function Agent({ p }: { p: ReportPlayer }): JSX.Element {
  return p.agentIcon ? <img src={p.agentIcon} alt={p.agentName} title={p.agentName} className="h-6 w-6 rounded bg-val-raised" /> : <div className="h-6 w-6 rounded bg-val-raised" />
}

function Scoreboard({ players }: { players: ReportPlayer[] }): JSX.Element {
  const myTeam = players.find((p) => p.isSelf)?.teamId
  return (
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-widest text-val-mute">
          <th className="pb-1">{tr('Oyuncu')}</th>
          <th>Rank</th>
          <th>K / D / A</th>
          <th>ACS</th>
          <th>ADR</th>
          <th>HS%</th>
          <th title={tr('Raundun ilk kill\'i / ilk ölümü')}>FK / FD</th>
        </tr>
      </thead>
      <tbody>
        {players.map((p, i) => (
          <tr
            key={p.id}
            className={`border-val-line ${i > 0 && players[i - 1].teamId !== p.teamId ? 'border-t-4' : 'border-t'} ${p.isSelf ? 'bg-val-red/10 font-bold' : ''}`}
          >
            <td className="py-1">
              <span className="flex items-center gap-2">
                <span className={`h-5 w-1 rounded ${p.teamId === myTeam ? 'bg-val-blue' : 'bg-val-red'}`} />
                <Agent p={p} />
                <span className="max-w-[12rem] truncate">{label(p)}</span>
              </span>
            </td>
            <td>{p.tierIcon ? <img src={p.tierIcon} alt={p.tierName} title={p.tierName} className="h-5 w-5" /> : '—'}</td>
            <td>
              {p.kills} / {p.deaths} / {p.assists}
            </td>
            <td>{p.acs}</td>
            <td>{p.adr}</td>
            <td>{p.hsPercent}%</td>
            <td>
              {p.firstBloods} / {p.firstDeaths}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DuelTable({ players, duels }: { players: ReportPlayer[]; duels: MatchDetail['duels'] }): JSX.Element {
  const myTeam = players.find((p) => p.isSelf)?.teamId
  const mine = players.filter((p) => p.teamId === myTeam)
  const theirs = players.filter((p) => p.teamId !== myTeam)
  return (
    <table className="text-center text-xs tabular-nums">
      <thead>
        <tr>
          <th />
          {theirs.map((e) => (
            <th key={e.id} className="px-2 pb-1 font-normal" title={label(e)}>
              <span className="flex justify-center">
                <Agent p={e} />
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {mine.map((m) => (
          <tr key={m.id} className={`border-t border-val-line ${m.isSelf ? 'bg-val-red/10 font-bold' : ''}`}>
            <td className="py-1 pr-2 text-left">
              <span className="flex items-center gap-2">
                <Agent p={m} />
                <span className="max-w-[8rem] truncate">{label(m)}</span>
              </span>
            </td>
            {theirs.map((e) => {
              const won = duels[m.id]?.[e.id] ?? 0
              const lost = duels[e.id]?.[m.id] ?? 0
              return (
                <td key={e.id} className={`px-2 ${won > lost ? 'text-emerald-400' : won < lost ? 'text-val-red' : 'text-val-mute'}`}>
                  {won}-{lost}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function MatchReport({ detail }: { detail: MatchDetail }): JSX.Element {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-val-mute">{tr('Skor tablosu')}</h3>
        <Scoreboard players={detail.players} />
        <p className="mt-2 text-[11px] text-val-mute">
          {tr('Adlar yalnızca bu maçı canlı taradıysan ve oyuncu kimliğini gizlemiyorsa görünür; diğerleri ajan adıyla listelenir.')}
        </p>
      </div>
      {detail.teamMode && (
        <div className="overflow-x-auto">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-val-mute">{tr('Düellolar (öldürme - ölme)')}</h3>
          <DuelTable players={detail.players} duels={detail.duels} />
        </div>
      )}
    </div>
  )
}
