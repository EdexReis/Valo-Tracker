import { describe, expect, it } from 'vitest'
import { buildReport } from './report'

const player = (subject: string, teamId: string, score: number) => ({ subject, teamId, competitiveTier: 12, stats: { kills: 1, deaths: 1, assists: 0, score, roundsPlayed: 2 } })
const details = {
  players: [player('e1', 'Red', 900), player('me', 'Blue', 200), player('mate', 'Blue', 600)],
  kills: [
    { round: 0, roundTime: 1000, killer: 'me', victim: 'e1' },
    { round: 1, roundTime: 1000, killer: 'e1', victim: 'me' },
    { round: 1, roundTime: 2000, killer: 'e1', victim: 'mate' },
    { round: 1, roundTime: 3000, killer: 'mate', victim: 'me' }
  ],
  roundResults: [{ playerStats: [{ subject: 'me', damage: [{ damage: 300, headshots: 1, bodyshots: 3, legshots: 0 }] }] }]
}

describe('buildReport', () => {
  const r = buildReport(details, 'me')

  it('puts my team first, sorted by ACS', () => {
    expect(r.rows.map((x) => x.puuid)).toEqual(['mate', 'me', 'e1'])
  })

  it('computes the per player numbers', () => {
    expect(r.rows[1]).toMatchObject({ acs: 100, adr: 150, hsPercent: 25, firstBloods: 1, firstDeaths: 1 })
  })

  it('counts duels between enemies only', () => {
    expect(r.duels).toEqual({ me: { e1: 1 }, e1: { me: 1, mate: 1 } })
  })

  it('has no duel table without two teams', () => {
    const ffa = buildReport({ players: [player('a', 'a', 1), player('b', 'b', 1), player('c', 'c', 1)] }, 'a')
    expect(ffa).toMatchObject({ teamMode: false, duels: {} })
  })
})
