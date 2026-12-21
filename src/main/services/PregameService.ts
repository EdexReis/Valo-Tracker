import { REGION } from '../constants'
import { log } from '../logger'
import type { CompWarning } from '@shared/types'
import { HttpError, type AuthService } from './AuthService'
import type { AssetCacheService } from './AssetCacheService'
import { tr } from '@shared/i18n'

export class PregameService {
  private running = false

  constructor(
    private auth: AuthService,
    private assets: AssetCacheService,
    private onStage: (s: { mapName: string; agentName: string | null }) => void,
    private onComp: (w: CompWarning | null) => void
  ) {}

  compWarning: CompWarning | null = null

  /**
   * Looks at the agents picked or hovered by the whole team. Re-evaluated on every pregame event;
   * "no controller" only fires once all five players have a pick, so early picks do not false-alarm.
   */
  private evaluateComp(players: Array<{ CharacterID?: string }>): void {
    const roles = players
      .filter((p) => p.CharacterID)
      .map((p) => (this.assets.agent(p.CharacterID!)?.role ?? '').toLowerCase())
    const messages: string[] = []
    if (roles.filter((r) => r === 'duelist').length >= 3) {
      messages.push(tr('Takımda 3 veya daha fazla Düellocu var! Kazanma şansınız düşebilir.'))
    }
    if (players.length > 0 && roles.length === players.length && !roles.includes('controller')) {
      messages.push(tr('Takımda görüş engelleyici (Smoke) yok! Kazanma şansınız düşebilir.'))
    }
    const next = messages.length ? { messages } : null
    if (JSON.stringify(next) === JSON.stringify(this.compWarning)) return
    this.compWarning = next
    this.onComp(next)
  }

  clearWarning(): void {
    if (this.compWarning) {
      this.compWarning = null
      this.onComp(null)
    }
  }

  /** Triggered by the pregame WebSocket event: reports the map and agent, and checks the team composition. */
  async handle(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      await this.run()
    } catch (e) {
      // 404 = no longer in agent select
      if (!(e instanceof HttpError && e.status === 404)) log('Pregame', 'error', tr('Hata: {msg}', { msg: (e as Error).message }))
    } finally {
      this.running = false
    }
  }

  private async run(): Promise<void> {
    const puuid = this.auth.puuid
    if (!puuid) return

    const player = await this.auth.remote<{ MatchID: string }>('GET', `${REGION.glz}/pregame/v1/players/${puuid}`)
    const match = await this.auth.remote<{
      MapID: string
      AllyTeam?: { Players: Array<{ Subject: string; CharacterID?: string; CharacterSelectionState: string }> }
    }>('GET', `${REGION.glz}/pregame/v1/matches/${player.MatchID}`)

    await this.assets.load()
    const map = this.assets.mapByMapUrl(match.MapID)
    const me = match.AllyTeam?.Players.find((p) => p.Subject === puuid)
    const locked = me?.CharacterSelectionState === 'locked'
    this.onStage({
      mapName: map?.name ?? tr('Bilinmeyen Harita'),
      agentName: locked && me?.CharacterID ? (this.assets.agent(me.CharacterID)?.name ?? null) : null
    })

    this.evaluateComp(match.AllyTeam?.Players ?? [])
  }
}
