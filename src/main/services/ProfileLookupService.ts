import type { MatchSummary, ProfileResult, RegionKey } from '@shared/types'
import { parseRiotId, sameRiotId, type RiotId } from '@shared/lookup'
import { tr } from '@shared/i18n'
import type { AuthService } from './AuthService'
import type { HistoryStore } from './HistoryStore'
import type { MatchService } from './MatchService'
import type { MmrService } from './MmrService'

const MATCHES = 10

/** account-v1 is served by three clusters */
const CLUSTER: Record<RegionKey, string> = { eu: 'europe', na: 'americas', latam: 'americas', br: 'americas', ap: 'asia', kr: 'asia' }

interface Found extends RiotId {
  puuid: string
  source: ProfileResult['source']
}

/**
 * Rank, RR and recent competitive matches of a player by Riot ID. The id is resolved from the friend list, then from players seen in
 * earlier matches, and only then through Riot's official account API with the user's own key.
 */
export class ProfileLookupService {
  constructor(
    private auth: AuthService,
    private mmr: MmrService,
    private matches: MatchService,
    private history: HistoryStore,
    private apiKey: () => string,
    private region: () => RegionKey
  ) {}

  async search(input: string): Promise<ProfileResult> {
    const id = parseRiotId(String(input))
    if (!id) throw new Error(tr('İsim#TAG biçiminde yaz.'))
    if (!this.auth.puuid) throw new Error(tr('Riot Client oturumu yok'))
    const found = (await this.fromFriends(id)) ?? this.fromSeen(id) ?? (await this.fromApi(id))
    const mmr = (await this.mmr.getMany([found.puuid]))[found.puuid]
    return { name: found.name, tag: found.tag, source: found.source, mmr, matches: await this.recent(found.puuid) }
  }

  private async recent(puuid: string): Promise<MatchSummary[]> {
    try {
      const [list, rr] = await Promise.all([
        this.matches.getMatchHistory(puuid, MATCHES, ['competitive']),
        this.matches.getRRChanges(puuid).catch(() => new Map<string, number>())
      ])
      return list.map((m) => ({ ...m, rrChange: rr.get(m.matchId) }))
    } catch {
      return []
    }
  }

  private async fromFriends(id: RiotId): Promise<Found | null> {
    try {
      const { status, body } = await this.auth.localGet('/chat/v4/friends')
      if (status !== 200) return null
      const friends = (JSON.parse(body) as { friends?: Array<{ puuid: string; game_name?: string; game_tag?: string }> }).friends ?? []
      const f = friends.find((x) => sameRiotId({ name: x.game_name ?? '', tag: x.game_tag ?? '' }, id))
      return f ? { puuid: f.puuid, name: f.game_name!, tag: f.game_tag!, source: 'friend' } : null
    } catch {
      return null
    }
  }

  private fromSeen(id: RiotId): Found | null {
    const hit = this.history.seenPlayers(this.auth.puuid!).find((p) => sameRiotId(p, id))
    return hit ? { ...hit, source: 'seen' } : null
  }

  private async fromApi(id: RiotId): Promise<Found> {
    const key = this.apiKey()
    if (!key) throw new Error(tr('Arkadaşların ve karşılaştığın oyuncular arasında yok. Herkesi aramak için Ayarlar\'dan Riot API anahtarını gir.'))
    const url = `https://${CLUSTER[this.region()]}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(id.name)}/${encodeURIComponent(id.tag)}`
    const res = await fetch(url, { headers: { 'X-Riot-Token': key } })
    if (res.status === 404) throw new Error(tr('Böyle bir oyuncu bulunamadı.'))
    if (res.status === 401 || res.status === 403) throw new Error(tr('API anahtarı geçersiz veya süresi dolmuş (geliştirme anahtarı 24 saat geçerlidir).'))
    if (res.status === 429) throw new Error(tr('Çok fazla istek: biraz bekleyip tekrar dene.'))
    if (!res.ok) throw new Error(tr('Riot API hatası: {status}', { status: res.status }))
    const a = (await res.json()) as { puuid: string; gameName?: string; tagLine?: string }
    return { puuid: a.puuid, name: a.gameName ?? id.name, tag: a.tagLine ?? id.tag, source: 'api' }
  }
}
