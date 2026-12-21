import { useState, type FormEvent } from 'react'
import { Loader2, Search } from 'lucide-react'
import type { MatchSummary, ProfileResult } from '@shared/types'
import { summarizePlayerStats } from '@shared/stats'
import { locale, tr } from '@shared/i18n'

const SOURCE: Record<ProfileResult['source'], () => string> = {
  friend: () => tr('Arkadaş listenden'),
  seen: () => tr('Daha önce karşılaştığın oyunculardan'),
  api: () => tr('Riot hesap API\'sinden')
}

function Stat({ label, value }: { label: string; value: string | number }): JSX.Element {
  return (
    <div className="text-center">
      <div className="text-xs text-val-mute">{label}</div>
      <div className="text-base font-bold">{value}</div>
    </div>
  )
}

function Summary({ matches }: { matches: MatchSummary[] }): JSX.Element | null {
  const s = summarizePlayerStats(matches)
  if (!s) return null
  const adr = Math.round(matches.reduce((n, m) => n + m.adr, 0) / matches.length)
  const agents = new Map<string, number>()
  for (const m of matches) agents.set(m.agentName, (agents.get(m.agentName) ?? 0) + 1)
  const topAgent = [...agents].sort((a, b) => b[1] - a[1])[0][0]
  return (
    <section className="rounded border border-val-line bg-val-panel p-4">
      <div className="mb-2 text-xs text-val-mute">{tr('Son {n} maç', { n: matches.length })}</div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        <Stat label="K/D" value={s.kd.toFixed(2)} />
        <Stat label="HS" value={`${s.hsPercent}%`} />
        <Stat label="ACS" value={s.acs} />
        <Stat label="ADR" value={adr} />
        <Stat label={tr('Kazanma')} value={`${s.winRate}%`} />
        <Stat label={tr('Ajan')} value={topAgent} />
      </div>
    </section>
  )
}

function MatchRow({ m }: { m: MatchSummary }): JSX.Element {
  const color = m.result === 'win' ? 'border-l-emerald-400' : m.result === 'loss' ? 'border-l-val-red' : 'border-l-val-mute'
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded border border-l-4 border-val-line bg-val-panel px-3 py-2 text-sm ${color}`}>
      {m.agentIcon && <img src={m.agentIcon} alt={m.agentName} title={m.agentName} className="h-8 w-8 rounded bg-val-raised" />}
      <span className="w-20 font-semibold">{m.mapName}</span>
      <span className="w-14 font-bold">
        {m.roundsWon}-{m.roundsLost}
      </span>
      <span className="w-24">
        {m.kills} / {m.deaths} / {m.assists}
      </span>
      <span className="text-val-mute">ACS {m.acs}</span>
      <span className="text-val-mute">ADR {m.adr}</span>
      <span className="text-val-mute">HS {m.hsPercent}%</span>
      {m.rrChange != null && (
        <span className={`font-bold ${m.rrChange >= 0 ? 'text-emerald-400' : 'text-val-red'}`}>
          {m.rrChange > 0 ? '+' : ''}
          {m.rrChange} RR
        </span>
      )}
      <span className="ml-auto text-xs text-val-mute">{new Date(m.startMillis).toLocaleString(locale())}</span>
    </div>
  )
}

function ResultCard({ r }: { r: ProfileResult }): JSX.Element {
  const m = r.mmr
  return (
    <section className="max-w-xl space-y-3 rounded border border-val-line bg-val-panel p-5">
      <div className="flex items-center gap-4">
        {m.currentTierIcon && <img src={m.currentTierIcon} alt="" className="h-14 w-14" />}
        <div className="min-w-0">
          <div className="truncate text-lg font-bold select-text">
            {r.name}
            <span className="font-normal text-val-mute"> #{r.tag}</span>
          </div>
          <div className="text-sm font-semibold">
            {m.currentTierName}
            {m.currentTier > 0 && ` - ${m.currentRR} RR`}
          </div>
          <div className="text-xs text-val-mute">
            {tr('Tepe: {rank}', { rank: m.peakTierName })}
            {m.peakSeason && ` · ${m.peakSeason}`}
            {m.peakWins > 0 && ` · ${tr('bu ranktaki galibiyet: {n}', { n: m.peakWins })}`}
          </div>
        </div>
      </div>
      {m.pastRanks.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-val-mute">
          <span>{tr('Önceki sezonlar')}</span>
          {m.pastRanks.map((p) => (
            <span key={p.season} title={p.tierName} className="flex items-center gap-1">
              {p.tierIcon && <img src={p.tierIcon} alt="" className="h-5 w-5" />}
              {p.season}
            </span>
          ))}
        </div>
      )}
      <div className="text-[11px] text-val-mute/60">{SOURCE[r.source]()}</div>
    </section>
  )
}

export default function ProfilePage(): JSX.Element {
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ProfileResult | null>(null)
  const [error, setError] = useState('')

  const search = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    const res = await window.api.searchProfile(query)
    if (res.ok) setResult(res.profile)
    else setError(res.error)
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">{tr('Profil Ara')}</h1>
        <p className="text-sm text-val-mute">{tr('Bir oyuncunun rankını, RR\'ını ve son rekabetçi maçlarını gösterir. Yalnızca seçili bölgedeki oyuncular için çalışır.')}</p>
      </div>
      <form onSubmit={(e) => void search(e)} className="flex max-w-xl gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tr('İsim#TAG')}
          className="min-w-0 flex-1 rounded border border-val-line bg-val-bg px-3 py-2 text-sm select-text"
        />
        <button type="submit" disabled={busy || !query.trim()} className="flex items-center gap-2 rounded bg-val-red px-4 py-2 text-sm font-bold hover:opacity-90 disabled:opacity-40">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
          {tr('Ara')}
        </button>
      </form>
      {error && <p className="max-w-xl text-sm text-val-red select-text">{error}</p>}
      {result && (
        <>
          <ResultCard r={result} />
          <Summary matches={result.matches} />
          {result.matches.length > 0 ? (
            <div className="space-y-2">
              {result.matches.map((m) => (
                <MatchRow key={m.matchId} m={m} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-val-mute">{tr('Yeterli maç verisi yok')}</p>
          )}
        </>
      )}
    </div>
  )
}
