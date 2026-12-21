import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setLanguage } from '@shared/i18n'
import type { AppSettings, CoachEvent, PregameStage, CompWarning, SessionRR, AppStatus, AssetsPayload, LogEntry, MatchSnapshot } from '@shared/types'

interface AppState {
  status: AppStatus
  assets: AssetsPayload
  match: MatchSnapshot | null
  sessionRR: SessionRR
  comp: CompWarning | null
  appSettings: AppSettings
  appLoaded: boolean
  updateApp: (patch: Partial<AppSettings>) => void
  lastCoach: CoachEvent | null
  stage: PregameStage | null
  logs: LogEntry[]
  scanning: boolean
  scanMatch: () => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside AppProvider')
  return v
}

export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  const [status, setStatus] = useState<AppStatus>({ connection: 'waiting', gameState: 'UNKNOWN', puuid: null })
  const [assets, setAssets] = useState<AssetsPayload>({ agents: [], maps: [], weapons: [] })
  const [match, setMatch] = useState<MatchSnapshot | null>(null)
  const [sessionRR, setSessionRR] = useState<SessionRR>({ ready: false, delta: 0, initialRR: 0, currentRR: 0 })
  const [comp, setComp] = useState<CompWarning | null>(null)
  const [appSettings, setAppSettings] = useState<AppSettings>({
    startWithWindows: false,
    minimizeToTray: false,
    discordRpc: true,
    overlayEnabled: true,
    overlayShortcut: 'CommandOrControl+Tab',
    region: 'eu',
    autoCoach: false,
    breakReminders: true,
    breakAfterHours: 3,
    nativeNotifications: true,
    telegramCommands: true,
    weeklyReport: true,
    goalWeeklyMatches: 10,
    goalWeeklyWins: 5,
    goalAvgVts: 500,
    goalHsPercent: 25,
    musicControl: false,
    onboardingDone: true, // avoids a flash of the wizard before the saved settings arrive
    overlayCorner: 'tr',
    overlayOpacity: 1,
    aiUrl: 'http://127.0.0.1:1234/v1',
    aiModel: '',
    discordMatchSummary: true,
    language: 'tr',
    lightMode: true,
    overlayMode: 'players',
    playerStats: false
  })
  const [appLoaded, setAppLoaded] = useState(false)
  // Set during render so every child already renders in the right language (App remounts on change).
  setLanguage(appSettings.language)
  useEffect(() => {
    document.documentElement.lang = appSettings.language // keeps CSS uppercase correct (Turkish dotted İ)
  }, [appSettings.language])
  const [lastCoach, setLastCoach] = useState<CoachEvent | null>(null)
  const [stage, setStage] = useState<PregameStage | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [scanning, setScanning] = useState(false)

  useEffect(() => {
    const api = window.api
    void api.getStatus().then(setStatus)
    void api.getMatch().then(setMatch)
    void api.getSessionRR().then(setSessionRR)
    void api.getCompWarning().then(setComp)
    void api.getAppSettings().then((s) => {
      setAppSettings(s)
      setAppLoaded(true)
    })
    void api.getLogs().then(setLogs)
    // Assets may need a network fetch; retry until available.
    let cancelled = false
    const loadAssets = (): void => {
      api.getAssets().then(
        (a) => !cancelled && setAssets(a),
        () => !cancelled && setTimeout(loadAssets, 5000)
      )
    }
    loadAssets()

    const offs = [
      api.onStatus(setStatus),
      api.onMatch(setMatch),
      api.onSessionRR(setSessionRR),
      api.onCompWarning(setComp),
      api.onLightMode((on) => document.documentElement.classList.toggle('light-mode', on)),
      api.onCoach(setLastCoach),
      api.onStage(setStage),
      api.onLog((e) => setLogs((l) => [...l.slice(-199), e]))
    ]
    return () => {
      cancelled = true
      offs.forEach((off) => off())
    }
  }, [])


  const updateApp = useCallback((patch: Partial<AppSettings>) => {
    setAppSettings((prev) => {
      const next = { ...prev, ...patch }
      void window.api.saveAppSettings(next).then(setAppSettings)
      return next
    })
  }, [])

  const scanMatch = useCallback(async () => {
    setScanning(true)
    try {
      setMatch(await window.api.scanMatch())
    } finally {
      setScanning(false)
    }
  }, [])


  const value = useMemo(
    () => ({ status, assets, match, sessionRR, comp, appSettings, appLoaded, updateApp, lastCoach, stage, logs, scanning, scanMatch }),
    [status, assets, match, sessionRR, comp, appSettings, appLoaded, updateApp, lastCoach, stage, logs, scanning, scanMatch]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
