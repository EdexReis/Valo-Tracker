import { openingDuels } from './vts'

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ReportRow {
  puuid: string
  teamId: string
  characterId: string
  tier: number
  kills: number
  deaths: number
  assists: number
  acs: number
  adr: number
  hsPercent: number
  firstBloods: number
  firstDeaths: number
}

export interface Report {
  /** my team first, each team sorted by ACS */
  rows: ReportRow[]
  /** duels[a][b] = how often a killed the enemy b; empty for modes without two teams */
  duels: Record<string, Record<string, number>>
  teamMode: boolean
}

/** Scoreboard of every player and the kill matrix between the two teams, from raw match details. */
export function buildReport(d: any, selfId: string): Report {
  const players: any[] = d.players ?? []
  const teamOf = new Map<string, string>(players.map((p) => [p.subject, p.teamId]))
  const teamMode = new Set(teamOf.values()).size === 2
  const myTeam = teamOf.get(selfId)

  const rows: ReportRow[] = players.map((p) => {
    const rounds: number = p.stats?.roundsPlayed || (d.roundResults ?? []).length || 1
    let head = 0
    let shots = 0
    let damage = 0
    for (const r of d.roundResults ?? []) {
      for (const dm of (r.playerStats ?? []).find((x: any) => x.subject === p.subject)?.damage ?? []) {
        head += dm.headshots ?? 0
        shots += (dm.headshots ?? 0) + (dm.bodyshots ?? 0) + (dm.legshots ?? 0)
        damage += dm.damage ?? 0
      }
    }
    return {
      puuid: p.subject,
      teamId: p.teamId,
      characterId: p.characterId ?? '',
      tier: p.competitiveTier ?? 0,
      kills: p.stats?.kills ?? 0,
      deaths: p.stats?.deaths ?? 0,
      assists: p.stats?.assists ?? 0,
      acs: Math.round((p.stats?.score ?? 0) / rounds),
      adr: Math.round(damage / rounds),
      hsPercent: shots ? Math.round((head / shots) * 100) : 0,
      ...openingDuels(d, p.subject)
    }
  })
  rows.sort((a, b) => Number(b.teamId === myTeam) - Number(a.teamId === myTeam) || b.acs - a.acs)

  const duels: Report['duels'] = {}
  if (teamMode) {
    for (const k of Array.isArray(d.kills) ? d.kills : []) {
      const a = teamOf.get(k.killer)
      const b = teamOf.get(k.victim)
      if (!a || !b || a === b) continue // spike, fall damage and team kills are not duels
      const row = (duels[k.killer] ??= {})
      row[k.victim] = (row[k.victim] ?? 0) + 1
    }
  }
  return { rows, duels, teamMode }
}
