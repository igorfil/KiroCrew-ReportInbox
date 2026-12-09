import { useAppApi } from '@kirocrew/app-sdk'
import { ChevronDown, Plus, RefreshCw, Settings, Trash2, X } from 'lucide-react'
import {
  CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode,
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react'
import {
  Artifact, Feed, InboxState, INBOX_TAG, RemoteReportRow, Report, Rule, RuleType,
  applyAction, capitalize, crewHue, dateOf, describeRule, dropDuplicates, firstSeries, friendlyError, groupReports, hiddenBy, isCrew,
  keepDatesTogether, normalizeState, runLabel, seriesKey, seriesTitle, toLocalReport, toRemoteReport, usesScripts,
} from './reports'

type View = 'cards' | 'digest'
type GroupBy = 'none' | 'day' | 'crew' | 'agent'
type Filter = 'inbox' | 'unread' | 'archived' | 'removed' | 'hidden'
type SourceStatus = { id: string; synced_at?: number | null; error?: string; count?: number; syncing?: boolean }
type RemoteError = { id?: string; feed: string; error: string }
type AutoFolder = { key: string; source_id: string; crew: string; agent: string; path: string; enabled: boolean }
type SeriesPref = { keep: 0 | 1 | 3; pinned: boolean }
type Prefs = {
  kinds: string[]
  rules: Rule[]
  series: Record<string, SeriesPref>
  known_agents: string[]
  dismissed: string[]
  auto_archive_days: number
  archive_superseded: boolean
  auto_folders: boolean
  local_artifacts: boolean
}
type Suggestion = { id: string; text: string; actions: Array<{ label: string; run: () => void }> }
type RemotePayload = {
  reports: RemoteReportRow[]
  errors: RemoteError[]
  sources?: SourceStatus[]
  fetched_at?: number | null
  next_sync_at?: number | null
  refreshing?: boolean
  auto_folders?: AutoFolder[]
}
type Toast = { id: number; message: string; undo?: () => void }
// A remote crew as Kiro Crew lists it in GET /api/instances (only the fields this app reads).
type KiroInstance = { id: string; name?: string; ssh_host?: string; connection_method?: string; disabled?: boolean; via_instance_id?: string }
// One place reports come from: a crew plus where on it.
type Place = { key: string; crew: string; crewNote: string; location: string; path?: string; statusId?: string; remove: () => void }

const API = '/apps/report-inbox/api'
const WORKSPACES_ID = 'workspaces'
const VIEW_KEY = 'report-inbox:view'
const FIRST_OPEN_KEY = 'report-inbox:first-open'
const KEPT_KEY = 'report-inbox:kept'
const GROUP_KEY = 'report-inbox:group'
const COLLAPSED_KEY = 'report-inbox:collapsed'
const GROUP_OPTIONS: Array<{ value: GroupBy; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'day', label: 'Day' },
  { value: 'crew', label: 'Crew' },
  { value: 'agent', label: 'Agent' },
]
// Series (cards) a group shows in Cards view before "Show all".
const GROUP_PREVIEW = 6
const KIND_OPTIONS = [
  { kind: 'html', label: 'HTML pages' },
  { kind: 'dashboard', label: 'Dashboards' },
  { kind: 'widget', label: 'Widgets' },
]
const EMPTY_STATE: InboxState = { read: [], archived: [], deleted: [], updated: [] }
const DEFAULT_PREFS: Prefs = {
  kinds: ['html', 'dashboard'],
  rules: [],
  series: {},
  known_agents: [],
  dismissed: [],
  auto_archive_days: 0,
  archive_superseded: false,
  auto_folders: true,
  local_artifacts: true,
}
const TOAST_MS = 5000
const FILTER_LABELS: Record<Filter, string> = { inbox: 'Inbox', unread: 'Unread', archived: 'Archived', removed: 'Removed', hidden: 'Hidden' }
const RULE_LABELS: Record<RuleType, string> = { agent: 'Agent', title: 'Title', crew: 'Crew', kind: 'Type' }
// Hues spaced around the wheel so crews added one after another always look different.
const CREW_HUES = [222, 142, 24, 280, 340, 190, 45, 0]


function readList(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function writeList(key: string, items: string[]) {
  try { localStorage.setItem(key, JSON.stringify(items.slice(-500))) } catch { /* browser storage is optional */ }
}

// Remembers which series was opened first each day, for the "pin it to the top" suggestion.
function noteFirstOpen(report: Report) {
  const today = new Date().toISOString().slice(0, 10)
  const entries = readList(FIRST_OPEN_KEY)
  if (entries.some((entry) => entry.startsWith(`${today}\n`))) return
  writeList(FIRST_OPEN_KEY, [...entries, `${today}\n${seriesKey(report)}`])
}



function dayLabel(date: Date | null): string {
  if (!date) return 'Earlier'
  const today = new Date()
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((start(today) - start(date)) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

function timeLabel(date: Date | null): string {
  if (!date) return ''
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

function relativeTime(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  return `at ${timeLabel(new Date(at))}`
}

function shortWhen(date: Date | null): string {
  if (!date) return ''
  const day = dayLabel(date)
  return day === 'Today' ? timeLabel(date) : day === 'Yesterday' ? day : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}


function initialView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'digest' ? 'digest' : 'cards'
  } catch {
    return 'cards'
  }
}

// Digest was always grouped by day, so it stays that way until a grouping is chosen.
function initialGroupBy(): GroupBy {
  try {
    const saved = GROUP_OPTIONS.find((option) => option.value === localStorage.getItem(GROUP_KEY))
    if (saved) return saved.value
  } catch { /* browser storage is optional */ }
  return initialView() === 'digest' ? 'day' : 'none'
}


function focusReport(key: string) {
  document.querySelector<HTMLElement>(`[data-report-key="${window.CSS.escape(key)}"]`)?.focus()
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}


function CrewChip({ report, hue }: { report: Report; hue?: number }) {
  const remote = report.source === 'remote' && !report.onThisCrew
  return (
    <span
      className={`ri-crew${remote ? ' remote' : ''}`}
      style={remote ? { '--ri-crew-hue': hue ?? crewHue(report.sourceName) } as CSSProperties : undefined}
      title={remote ? `From the ${report.sourceName} crew` : 'From this crew'}
    >
      {report.sourceName}
    </span>
  )
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

// The page is one scroll area inside the dashboard, so the dialog covers only that area, not the dashboard's own chrome.
function useAppArea(root: HTMLElement | null): CSSProperties {
  const [rect, setRect] = useState<DOMRect | null>(null)
  useEffect(() => {
    if (!root) return
    const measure = () => setRect(root.getBoundingClientRect())
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [root])
  return rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height } : { inset: 0 }
}

function SettingsDialog({ root, notice, onClose, children }: {
  root: HTMLElement | null
  notice: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const area = useAppArea(root)

  useEffect(() => { heading.current?.focus() }, [])

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !dialog.current) return
    const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === heading.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="ri-modal-layer" style={area}>
      <div ref={dialog} className="ri-modal" role="dialog" aria-modal="true" aria-labelledby="ri-settings-title" onKeyDown={onKeyDown}>
        <div className="ri-modal-head">
          <h2 id="ri-settings-title" ref={heading} tabIndex={-1}>Settings</h2>
          <button className="ri-button ri-modal-close" aria-label="Close settings" onClick={onClose}>
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {notice}
        <div className="ri-modal-body">{children}</div>
      </div>
    </div>
  )
}

// aria-disabled rather than disabled: a disabled button gets no hover or focus, so its tooltip could not show.
function SyncButton({ busy, label, onSync }: { busy: boolean; label: string; onSync: () => void }) {
  const [tip, setTip] = useState(false)
  const name = busy ? 'Syncing…' : label
  return (
    <span className="ri-tip-anchor" onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)}>
      <button
        className="ri-button ri-icon-button"
        aria-label={name}
        aria-busy={busy}
        aria-disabled={busy}
        onClick={() => { if (!busy) onSync() }}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setTip(false) }}
      >
        {busy ? <span className="ri-spinner" aria-hidden="true" /> : <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
      </button>
      {tip && <span className="ri-tip" aria-hidden="true">{name}</span>}
    </span>
  )
}

function ReportFrame({ title, html }: { title: string; html: string }) {
  return (
    <iframe
      className="ri-frame"
      title={title}
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={html}
    />
  )
}

function ReportBody({ report, onOpenInBrowser, hiddenNote }: { report: Report; onOpenInBrowser: () => void; hiddenNote?: string }) {
  const api = useAppApi()
  const [html, setHtml] = useState('')
  const [error, setError] = useState('')
  const url = report.source === 'remote'
    ? `${API}/remote-reports/${encodeURIComponent(report.remoteSource || '')}/${encodeURIComponent(report.remoteId || '')}`
    : `/api/artifacts/${encodeURIComponent(report.slug || report.key)}`

  useEffect(() => {
    let live = true
    setHtml('')
    setError('')
    api.get<{ content?: string; html?: string }>(url)
      .then((body) => {
        if (live) setHtml(body.content || body.html || '<p>This report is empty.</p>')
      })
      .catch(() => {
        if (live) setError('Could not load this report.')
      })
    return () => { live = false }
  }, [api, url])

  if (error && hiddenNote) return <p className="ri-muted ri-hidden-note">{hiddenNote}</p>
  if (error) return <p className="ri-error">{error}</p>
  if (!html) {
    return (
      <div className="ri-frame ri-frame-loading" role="status">
        <span className="ri-spinner" aria-hidden="true" />
        Loading report…
      </div>
    )
  }
  return (
    <>
      {usesScripts(html) && (
        <div className="ri-notice">
          <span>This report uses scripts, which can't run here, so parts of it may be missing.</span>
          <button className="ri-button" onClick={onOpenInBrowser}>Open in browser</button>
        </div>
      )}
      <ReportFrame title={report.name} html={html} />
    </>
  )
}

export default function ReportInbox() {
  const api = useAppApi()
  const [localReports, setLocalReports] = useState<Report[]>([])
  const [remoteReports, setRemoteReports] = useState<Report[]>([])
  const [remoteErrors, setRemoteErrors] = useState<RemoteError[]>([])
  const [sourceStatuses, setSourceStatuses] = useState<SourceStatus[]>([])
  const [remoteFetchedAt, setRemoteFetchedAt] = useState<number | null>(null)
  const [remoteRefreshing, setRemoteRefreshing] = useState(false)
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [state, setState] = useState<InboxState>(EMPTY_STATE)
  const [view, setView] = useState<View>(initialView)
  const [groupBy, setGroupBy] = useState<GroupBy>(initialGroupBy)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(readList(COLLAPSED_KEY)))
  const [showAll, setShowAll] = useState<Set<string>>(() => new Set())
  const [filter, setFilter] = useState<Filter>('inbox')
  const [agent, setAgent] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState('')
  const [openReportKey, setOpenReportKey] = useState('')
  const [focusKey, setFocusKey] = useState('')
  const [showSources, setShowSources] = useState(false)
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null)
  const settingsButton = useRef<HTMLButtonElement>(null)
  const settingsOpener = useRef<HTMLElement | null>(null)
  // 'local' (this crew) or an SSH crew's feed id.
  const [addCrew, setAddCrew] = useState('local')
  // 'artifacts', 'folder' (a folder path) or 'ws:<folder key>' (a removed workspace folder).
  const [addWhere, setAddWhere] = useState('artifacts')
  const [busyPlace, setBusyPlace] = useState('')
  const [feedFolder, setFeedFolder] = useState('')
  const [autoFolders, setAutoFolders] = useState<AutoFolder[]>([])
  const [addingSource, setAddingSource] = useState(false)
  const [addFormOpen, setAddFormOpen] = useState(false)
  const addSourceButton = useRef<HTMLButtonElement>(null)
  const addCrewSelect = useRef<HTMLSelectElement>(null)
  const [loading, setLoading] = useState(true)
  const [syncingLocal, setSyncingLocal] = useState(false)
  const [remoteChecks, setRemoteChecks] = useState(0)
  const [manualRefresh, setManualRefresh] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [liveMessage, setLiveMessage] = useState('')
  const [toast, setToast] = useState<Toast | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)
  const [menuKey, setMenuKey] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [error, setError] = useState('')
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef<Promise<void> | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const applyRemote = useCallback((remote: RemotePayload | null) => {
    if (remote) {
      setRemoteReports((Array.isArray(remote.reports) ? remote.reports : []).map(toRemoteReport))
      setRemoteErrors(Array.isArray(remote.errors) ? remote.errors : [])
      setSourceStatuses(Array.isArray(remote.sources) ? remote.sources : [])
      setAutoFolders(Array.isArray(remote.auto_folders) ? remote.auto_folders : [])
      setRemoteFetchedAt(typeof remote.fetched_at === 'number' ? remote.fetched_at * 1000 : null)
      setRemoteRefreshing(Boolean(remote.refreshing))
    } else {
      setRemoteErrors([{ feed: 'Remote sources', error: 'Could not load remote reports.' }])
      setRemoteRefreshing(false)
    }
    setRemoteChecks((count) => count + 1)
  }, [])

  const load = useCallback((): Promise<void> => {
    // Polls and clicks share one in-flight load so overlapping requests never race each other.
    // A call made while one runs may follow a change, so it gets one more load after it, shared by all such calls.
    const start = (): Promise<void> => {
      const run = (async () => {
        setSyncingLocal(true)
        const savedPrefs = await api.get<Partial<Prefs>>(`${API}/prefs`).catch(() => null)
        const nextPrefs = { ...DEFAULT_PREFS, ...(savedPrefs || {}) }
        const localQueries = nextPrefs.local_artifacts === false ? [] : [
          `/api/artifacts?tag=${INBOX_TAG}&snippet=1`,
          ...nextPrefs.kinds.map((kind) => `/api/artifacts?kind=${encodeURIComponent(kind)}&snippet=1`),
        ]
        const [lists, saved, config, remote] = await Promise.all([
          Promise.all(localQueries.map((query) => api.get<{ artifacts: Artifact[] }>(query).catch(() => null))),
          api.get<InboxState>(`${API}/state`).catch(() => null),
          api.get<{ feeds: Feed[] }>(`${API}/config`).catch(() => null),
          api.get<RemotePayload>(`${API}/remote-reports`).catch(() => null),
        ])
        if (savedPrefs) setPrefs(nextPrefs)
        if (localQueries.length === 0) {
          setLocalReports([])
          setLastUpdated(Date.now())
        } else if (lists.some(Boolean)) {
          const bySlug = new Map<string, Artifact>()
          lists.forEach((list) => (Array.isArray(list?.artifacts) ? list.artifacts : []).forEach((artifact) => bySlug.set(artifact.slug, artifact)))
          setLocalReports(Array.from(bySlug.values())
            .filter((artifact) => KIND_OPTIONS.some((option) => option.kind === (artifact.kind || 'html')))
            .map(toLocalReport))
          setLastUpdated(Date.now())
          setError('')
        } else {
          setError('Could not load local reports. Check that Report Inbox is enabled.')
        }
        if (saved) setState(normalizeState(saved))
        if (config) setFeeds(Array.isArray(config.feeds) ? config.feeds : [])
        applyRemote(remote)
        setLoading(false)
        setSyncingLocal(false)
      })().finally(() => { inflight.current = null })
      inflight.current = run
      return run
    }
    if (!inflight.current) return start()
    if (!queued.current) {
      queued.current = inflight.current.catch(() => undefined).then(() => {
        queued.current = null
        return start()
      })
    }
    return queued.current
  }, [api, applyRemote])

  const refresh = useCallback(async (sourceId?: string) => {
    setManualRefresh(true)
    setLiveMessage('Syncing…')
    const remote = await api.request<RemotePayload>(`${API}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sourceId ? { id: sourceId } : {}),
    }).catch(() => null)
    if (remote) applyRemote(remote)
    await load()
    setManualRefresh(false)
    setLiveMessage(remote ? 'Reports updated.' : '')
  }, [api, applyRemote, load])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const timer = window.setInterval(() => { void load() }, 30000)
    return () => window.clearInterval(timer)
  }, [load])
  useEffect(() => {
    if (!remoteRefreshing) return
    const timer = window.setTimeout(() => { void load() }, 3000)
    return () => window.clearTimeout(timer)
  }, [load, remoteRefreshing, remoteChecks])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, view) } catch { /* browser storage is optional */ }
  }, [view])
  useEffect(() => {
    try { localStorage.setItem(GROUP_KEY, groupBy) } catch { /* browser storage is optional */ }
  }, [groupBy])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  const reports = useMemo(() => {
    return dropDuplicates([...localReports, ...remoteReports].sort(
      (a, b) => (dateOf(b)?.getTime() || 0) - (dateOf(a)?.getTime() || 0),
    ))
  }, [localReports, remoteReports])

  const read = useMemo(() => new Set(state.read), [state.read])
  const archived = useMemo(() => new Set(state.archived), [state.archived])
  const deleted = useMemo(() => new Set(state.deleted), [state.deleted])
  const updated = useMemo(() => new Set(state.updated), [state.updated])

  const seriesOf = useMemo(() => {
    const groups = new Map<string, Report[]>()
    reports.filter((report) => !deleted.has(report.key)).forEach((report) => {
      const key = seriesKey(report)
      groups.set(key, [...(groups.get(key) || []), report])
    })
    return groups
  }, [reports, deleted])

  const hiddenReason = useMemo(() => {
    const reasons = new Map<string, string>()
    reports.forEach((report) => {
      const rule = hiddenBy(prefs.rules, report)
      if (rule) reasons.set(report.key, `Hidden: ${describeRule(rule)}`)
    })
    seriesOf.forEach((items, key) => {
      const keep = prefs.series[key]?.keep || 0
      if (keep === 0) return
      items.slice(keep).forEach((report) => {
        if (!reasons.has(report.key)) {
          reasons.set(report.key, keep === 1 ? 'Older version: this series shows only the latest' : `Older version: this series shows the latest ${keep}`)
        }
      })
    })
    return reasons
  }, [reports, seriesOf, prefs.rules, prefs.series])

  const shown = useMemo(() => reports.filter((report) => !hiddenReason.has(report.key)), [reports, hiddenReason])
  const agents = useMemo(() => Array.from(new Set(shown.map((report) => report.agent))).sort(), [shown])
  const crews = useMemo(() => Array.from(new Set(shown.map((report) => report.sourceName))).sort(), [shown])
  const crewHueOf = useCallback((name: string) => {
    const index = feeds.findIndex((feed) => feed.name === name)
    return index >= 0 ? CREW_HUES[index % CREW_HUES.length] : crewHue(name)
  }, [feeds])
  const chip = (report: Report) => <CrewChip report={report} hue={crewHueOf(report.sourceName)} />

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pool = filter === 'hidden'
      ? reports.filter((report) => hiddenReason.has(report.key))
      : filter === 'removed' ? reports : shown
    return pool.filter((report) => {
      const isDeleted = deleted.has(report.key)
      if (filter === 'removed' ? !isDeleted : isDeleted) return false
      const isArchived = archived.has(report.key)
      if (filter !== 'removed' && filter !== 'hidden' && (filter === 'archived' ? !isArchived : isArchived)) return false
      if (filter === 'unread' && read.has(report.key)) return false
      if (agent.startsWith('agent:') && report.agent !== agent.slice(6)) return false
      if (agent.startsWith('crew:') && report.sourceName !== agent.slice(5)) return false
      if (!q) return true
      return `${report.name} ${report.description || ''} ${report.snippet || ''} ${report.agent} ${report.sourceName}`
        .toLowerCase()
        .includes(q)
    })
  }, [reports, shown, hiddenReason, deleted, archived, read, filter, agent, query])

  const matchCount = useMemo(() => {
    const counts = new Map<string, number>()
    matches.forEach((report) => counts.set(seriesKey(report), (counts.get(seriesKey(report)) || 0) + 1))
    return counts
  }, [matches])

  // Cards show one card per series (the newest), pinned series first; "N earlier" expands the rest.
  const visible = useMemo(() => {
    if (view !== 'cards' || filter === 'hidden' || filter === 'removed') return matches
    const groups = new Map<string, Report[]>()
    matches.forEach((report) => {
      const key = seriesKey(report)
      groups.set(key, [...(groups.get(key) || []), report])
    })
    const pinned = (key: string) => (prefs.series[key]?.pinned ? 1 : 0)
    return Array.from(groups.entries())
      .sort(([a], [b]) => pinned(b) - pinned(a))
      .flatMap(([key, items]) => (expanded.has(key) ? items : items.slice(0, 1)))
  }, [matches, view, filter, prefs.series, expanded])

  const grouping: GroupBy = groupBy === 'crew' && crews.length < 2 ? 'none' : groupBy
  const collapsedId = useCallback((key: string) => `${grouping}:${key}`, [grouping])

  // Each group holds every matching report (for its counts and actions) and the cards it shows.
  const groups = useMemo(() => {
    const keyOf = (report: Report) =>
      grouping === 'day' ? dayLabel(dateOf(report)) : grouping === 'crew' ? report.sourceName : grouping === 'agent' ? report.agent : ''
    const bySeries = view === 'cards' && filter !== 'hidden' && filter !== 'removed'
    const all = groupReports(matches, keyOf, { first: grouping === 'crew' ? 'This crew' : undefined, bySeries })
    const groupOf = new Map(all.flatMap((group) => group.items.map((report) => [report.key, group.key] as const)))
    const cards = new Map<string, Report[]>()
    visible.forEach((report) => {
      const key = groupOf.get(report.key) ?? ''
      cards.set(key, [...(cards.get(key) || []), report])
    })
    return all.map((group) => {
      const items = cards.get(group.key) || []
      const series = new Set(items.map(seriesKey)).size
      const isCollapsed = grouping !== 'none' && collapsed.has(collapsedId(group.key))
      const limited = view === 'cards' && grouping !== 'none' && series > GROUP_PREVIEW && !showAll.has(group.key)
      const shownItems = isCollapsed ? [] : limited ? firstSeries(items, GROUP_PREVIEW) : items
      return { ...group, cards: shownItems, series, collapsed: isCollapsed, limited }
    })
  }, [matches, visible, grouping, view, filter, collapsed, collapsedId, showAll])

  // The cards in the order they are on screen, for j/k and the reader's previous and next.
  const ordered = useMemo(() => groups.flatMap((group) => group.cards), [groups])

  const selected = reports.find((report) => report.key === selectedKey) || null
  const kept = shown.filter((report) => !deleted.has(report.key))
  const unreadCount = kept.filter((report) => !archived.has(report.key) && !read.has(report.key)).length
  const removedCount = reports.filter((report) => deleted.has(report.key)).length
  const hiddenCount = reports.filter((report) => hiddenReason.has(report.key) && !deleted.has(report.key)).length
  const hasAnyReports = kept.length > 0
  const filtersActive = query.trim() !== '' || agent !== 'all' || filter !== 'inbox'
  const failedSources = Array.from(new Set(remoteErrors.map((item) => item.feed)))
  const visibleUnread = filter === 'hidden' ? [] : matches.filter((report) => !read.has(report.key))
  const visibleRead = matches.filter((report) => read.has(report.key))

  // Unread count in the browser tab title.
  useEffect(() => {
    document.title = unreadCount > 0 ? `(${unreadCount}) Report Inbox` : 'Report Inbox'
  }, [unreadCount])

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ id: Date.now(), message, undo })
  }, [])

  const changeState = useCallback(async (action: string, keys: string[]): Promise<boolean> => {
    if (keys.length === 0) return true
    const previous = stateRef.current
    setState((current) => applyAction(current, action, keys))
    try {
      const body = keys.length === 1 ? { action, key: keys[0] } : { action: `${action}_many`, keys }
      const next = await api.request<InboxState>(`${API}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      setState(normalizeState(next))
      setError('')
      return true
    } catch {
      setState(previous)
      setError('Could not save that change. Try again.')
      return false
    }
  }, [api])

  const updateState = useCallback(
    (action: string, key: string) => changeState(action, [key]),
    [changeState],
  )

  const changePrefs = useCallback(async (body: Record<string, unknown>): Promise<Prefs | null> => {
    try {
      const next = await api.request<Prefs>(`${API}/prefs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const merged = { ...DEFAULT_PREFS, ...next }
      setPrefs(merged)
      return merged
    } catch {
      setError('Could not save that setting. Try again.')
      return null
    }
  }, [api])

  const hideBy = useCallback(async (type: RuleType, value: string) => {
    const next = await changePrefs({ action: 'add_rule', type, value })
    const rule = next?.rules.find((item) => item.type === type && item.value === value)
    if (!rule) return
    if (selectedKey) setSelectedKey('')
    showToast(`Hiding ${describeRule(rule)}.`, () => void changePrefs({ action: 'remove_rule', id: rule.id }))
  }, [changePrefs, selectedKey, showToast])

  const setSeries = useCallback(async (key: string, patch: Partial<SeriesPref>, message: string) => {
    const before = prefs.series[key] || { keep: 0, pinned: false }
    if (await changePrefs({ action: 'set_series', key, ...patch })) {
      showToast(message, () => void changePrefs({ action: 'set_series', key, ...before }))
    }
  }, [changePrefs, prefs.series, showToast])

  const dismissSuggestion = useCallback((id: string) => {
    void changePrefs({ action: 'dismiss', value: id })
  }, [changePrefs])

  const suggestions = useMemo((): Suggestion[] => {
    const dismissed = new Set(prefs.dismissed)
    const known = new Set(prefs.known_agents)
    const live = shown.filter((report) => !deleted.has(report.key))
    const byAgent = new Map<string, Report[]>()
    live.forEach((report) => byAgent.set(report.agent, [...(byAgent.get(report.agent) || []), report]))
    const newAgents = Array.from(byAgent.entries())
      .filter(([name, items]) => !known.has(name) && !dismissed.has(`agent:${name}`) && items.every((report) => !report.tagged))
      .map(([name, items]): Suggestion => ({
        id: `agent:${name}`,
        text: `New agent: ${name} published ${items.length === 1 ? 'a report' : `${items.length} reports`}. Keep showing its reports?`,
        actions: [
          { label: 'Keep', run: () => void changePrefs({ action: 'keep_agent', value: name }) },
          { label: 'Hide', run: () => void hideBy('agent', name) },
        ],
      }))
    const ignored = Array.from(seriesOf.entries())
      .map(([key, items]) => ({ key, items, skipped: items.filter((report) => archived.has(report.key) && !read.has(report.key)).length }))
      .filter(({ key, items, skipped }) => skipped >= 3 && !dismissed.has(`ignored:${key}`) && !hiddenReason.has(items[0].key))
      .map(({ key, items, skipped }): Suggestion => ({
        id: `ignored:${key}`,
        text: `You archived ${skipped} "${items[0].name}" reports without opening them. Hide this series?`,
        actions: [
          { label: 'Hide', run: () => void hideBy('title', seriesTitle(items[0].name)) },
          { label: 'Keep showing', run: () => dismissSuggestion(`ignored:${key}`) },
        ],
      }))
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
    const firsts = new Map<string, number>()
    readList(FIRST_OPEN_KEY)
      .map((entry) => entry.split('\n'))
      .filter(([day, key]) => key && day >= weekAgo)
      .forEach(([, key]) => firsts.set(key, (firsts.get(key) || 0) + 1))
    const pins = Array.from(firsts.entries())
      .filter(([key, count]) => count >= 3 && seriesOf.has(key) && !prefs.series[key]?.pinned && !dismissed.has(`pin:${key}`))
      .map(([key]): Suggestion => ({
        id: `pin:${key}`,
        text: `You often open "${seriesOf.get(key)![0].name}" first. Pin it to the top?`,
        actions: [
          { label: 'Pin', run: () => void setSeries(key, { pinned: true }, 'Pinned to the top.') },
          { label: 'Not now', run: () => dismissSuggestion(`pin:${key}`) },
        ],
      }))
    return [...newAgents, ...ignored, ...pins].slice(0, 3)
  }, [prefs, shown, deleted, seriesOf, archived, read, hiddenReason, changePrefs, hideBy, dismissSuggestion, setSeries])

  // Auto-archive runs in the page, so it only acts while the inbox is open.
  const autoTried = useRef(new Set<string>())
  useEffect(() => {
    if (loading) return
    const days = prefs.auto_archive_days
    if (!days && !prefs.archive_superseded) return
    const keptByUser = new Set(readList(KEPT_KEY))
    const cutoff = Date.now() - days * 86400000
    const due = new Set<string>()
    if (days) {
      shown.forEach((report) => {
        const at = dateOf(report)?.getTime()
        if (at !== undefined && at < cutoff && read.has(report.key)) due.add(report.key)
      })
    }
    if (prefs.archive_superseded) {
      seriesOf.forEach((items) => items.slice(1).forEach((report) => due.add(report.key)))
    }
    const keys = Array.from(due).filter((key) =>
      !archived.has(key) && !deleted.has(key) && !keptByUser.has(key) && !autoTried.current.has(key))
    if (keys.length === 0) return
    keys.forEach((key) => autoTried.current.add(key))
    void changeState('archive', keys)
  }, [loading, prefs.auto_archive_days, prefs.archive_superseded, shown, seriesOf, read, archived, deleted, changeState])

  const openReport = useCallback((report: Report) => {
    noteFirstOpen(report)
    setSelectedKey(report.key)
    if (!read.has(report.key)) void updateState('read', report.key)
  }, [read, updateState])

  const backToInbox = useCallback(() => {
    const key = selectedKey
    setSelectedKey('')
    window.requestAnimationFrame(() => focusReport(key))
  }, [selectedKey])

  const toggleRead = useCallback((report: Report) => {
    void updateState(read.has(report.key) ? 'unread' : 'read', report.key)
  }, [read, updateState])

  const toggleArchive = useCallback((report: Report) => {
    const archiving = !archived.has(report.key)
    // A report the user takes back out of the archive is never auto-archived again.
    if (!archiving) writeList(KEPT_KEY, [...readList(KEPT_KEY), report.key])
    void updateState(archiving ? 'archive' : 'unarchive', report.key)
    showToast(
      archiving ? `Archived "${report.name}".` : `Moved "${report.name}" to the inbox.`,
      () => void updateState(archiving ? 'unarchive' : 'archive', report.key),
    )
  }, [archived, showToast, updateState])

  const closeIfOpen = useCallback((key: string) => {
    if (selectedKey === key) setSelectedKey('')
    if (openReportKey === key) setOpenReportKey('')
  }, [openReportKey, selectedKey])

  const deleteReport = useCallback(async (report: Report): Promise<boolean> => {
    if (report.source === 'remote') {
      closeIfOpen(report.key)
      void updateState('delete', report.key)
      showToast(`Removed "${report.name}" from this inbox.`, () => void updateState('restore', report.key))
      return true
    }
    if (!window.confirm(`Delete "${report.name}" from Artifacts? This cannot be undone.`)) return false
    try {
      await api.request(`/api/artifacts/${encodeURIComponent(report.slug || report.key)}`, { method: 'DELETE' })
      await updateState('forget', report.key)
      closeIfOpen(report.key)
      showToast(`Deleted "${report.name}".`)
      await load()
      return true
    } catch {
      setError('Could not delete this report. Try again.')
      return false
    }
  }, [api, closeIfOpen, load, showToast, updateState])

  const restoreReport = useCallback((report: Report) => {
    void updateState('restore', report.key)
    showToast(`Restored "${report.name}".`, () => void updateState('delete', report.key))
  }, [showToast, updateState])

  const neighborOf = useCallback((report: Report, step: number): Report | null => {
    const index = ordered.findIndex((item) => item.key === report.key)
    return index < 0 ? null : ordered[index + step] || null
  }, [ordered])

  const goTo = useCallback((report: Report | null) => {
    if (report) openReport(report)
    else backToInbox()
  }, [backToInbox, openReport])

  // In the reader, an action that moves the report out of the current view continues to the next one.
  const thenAdvance = useCallback((report: Report, act: () => void | Promise<boolean>) => {
    const inReader = view === 'cards' && selectedKey === report.key
    const next = neighborOf(report, 1) || neighborOf(report, -1)
    void Promise.resolve(act()).then((done) => {
      if (inReader && done !== false) goTo(next)
    })
  }, [goTo, neighborOf, selectedKey, view])

  const markRead = useCallback((items: Report[]) => {
    const keys = items.map((report) => report.key)
    void changeState('read', keys)
    showToast(`Marked ${keys.length} ${keys.length === 1 ? 'report' : 'reports'} read.`, () => void changeState('unread', keys))
  }, [changeState, showToast])

  const markAllRead = useCallback(() => markRead(visibleUnread), [markRead, visibleUnread])

  const archiveReports = useCallback((items: Report[]) => {
    const keys = items.map((report) => report.key)
    void changeState('archive', keys)
    showToast(`Archived ${keys.length} ${keys.length === 1 ? 'report' : 'reports'}.`, () => void changeState('unarchive', keys))
  }, [changeState, showToast])

  const toggleGroup = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(collapsedId(key))) next.delete(collapsedId(key))
      else next.add(collapsedId(key))
      writeList(COLLAPSED_KEY, Array.from(next))
      return next
    })
  }, [collapsedId])

  const toggleShowAll = useCallback((key: string) => {
    setShowAll((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const archiveAllRead = useCallback(() => {
    const keys = visibleRead.map((report) => report.key)
    void changeState('archive', keys)
    showToast(`Archived ${keys.length} read ${keys.length === 1 ? 'report' : 'reports'}.`, () => void changeState('unarchive', keys))
  }, [changeState, showToast, visibleRead])

  const resetSourceForm = () => setFeedFolder('')

  // The control that had focus unmounts on open and close, so move focus to its replacement once it renders.
  const openAddForm = useCallback(() => {
    setAddFormOpen(true)
    window.requestAnimationFrame(() => addCrewSelect.current?.focus())
  }, [])

  const closeAddForm = useCallback(() => {
    setAddFormOpen(false)
    window.requestAnimationFrame(() => addSourceButton.current?.focus())
  }, [])

  const addPlace = useMemo(() => {
    const crew = feeds.find((feed) => feed.id === addCrew && isCrew(feed))
    const sourceId = crew ? crew.id : WORKSPACES_ID
    const artifactsOn = crew ? crew.artifacts !== false : prefs.local_artifacts
    const options: Array<{ value: string; label: string; disabled?: boolean }> = [
      { value: 'artifacts', label: artifactsOn ? 'Artifacts (already added)' : 'Artifacts', disabled: artifactsOn },
      ...autoFolders
        .filter((folder) => folder.source_id === sourceId && !folder.enabled)
        .map((folder) => ({ value: `ws:${folder.key}`, label: `${folder.agent} workspace` })),
      { value: 'folder', label: 'Folder…' },
    ]
    const chosen = options.find((option) => option.value === addWhere && !option.disabled) || options.find((option) => !option.disabled)
    return { crew, options, where: chosen?.value || 'folder', label: `${crew ? crew.name : 'This crew'} · ${(chosen?.label || '').replace(/…$/, '')}` }
  }, [addCrew, addWhere, autoFolders, feeds, prefs.local_artifacts])

  const postConfig = useCallback((body: Record<string, unknown>) => api.request<{ feeds: Feed[] }>(`${API}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }), [api])

  const addSource = useCallback(async (event: FormEvent) => {
    event.preventDefault()
    const { crew, where } = addPlace
    const folder = feedFolder.trim()
    const savePrefs = async (body: Record<string, unknown>) => {
      if (!(await changePrefs(body))) throw new Error('could not save')
    }
    setAddingSource(true)
    try {
      if (where === 'artifacts') {
        if (crew) setFeeds((await postConfig({ action: 'set_feed_artifacts', id: crew.id, enabled: true })).feeds)
        else await savePrefs({ action: 'set_local_artifacts', enabled: true })
      } else if (where.startsWith('ws:')) {
        await savePrefs({ action: 'set_folder', key: where.slice(3), enabled: true })
      } else {
        const name = folder.replace(/\/+$/, '').split('/').pop() || folder
        setFeeds((await postConfig({ action: 'add_folder', name: name.slice(0, 80), folder, host: crew?.host || '' })).feeds)
      }
      showToast(`Added ${where === 'folder' ? `${crew ? crew.name : 'This crew'} · ${folder}` : addPlace.label}.`)
      resetSourceForm()
      closeAddForm()
      setError('')
      void refresh()
    } catch {
      setError(where !== 'folder'
        ? 'Could not add that source back. Try again.'
        : crew
          ? 'Could not add that folder. Use a full path without spaces or "..".'
          : 'Could not add that folder. Use a full path to a folder that exists on this computer, like ~/reports.')
    } finally {
      setAddingSource(false)
    }
  }, [addPlace, changePrefs, closeAddForm, feedFolder, postConfig, refresh, showToast])

  // A place the app reads by default (artifacts, a workspace folder). Removing it only stops reading it,
  // so it happens at once with an Undo instead of a confirmation.
  const removePlace = useCallback(async (key: string, label: string, remove: () => Promise<unknown>, restore: () => Promise<unknown>) => {
    setBusyPlace(key)
    try {
      if (!(await remove())) throw new Error('could not save')
      showToast(`Removed ${label}.`, () => void restore().then(() => load()).catch(() => setError('Could not restore that source.')))
      await load()
    } catch {
      setError('Could not remove that source. Try again.')
    } finally {
      setBusyPlace('')
    }
  }, [load, showToast])

  // Remote crews come from Kiro Crew itself (its Remote Crews list). Only the page can read that list,
  // so it hands the crews it can reach over SSH to the backend, which adds or drops their sources.
  const syncCrews = useCallback(async () => {
    const listed = await api.get<{ instances?: KiroInstance[] }>('/api/instances').catch(() => null)
    if (!listed || !Array.isArray(listed.instances)) return
    const crews = listed.instances
      .filter((item) => (item.connection_method || 'ssh') === 'ssh' && item.ssh_host && !item.disabled && !item.via_instance_id)
      .map((item) => ({ id: item.id, name: item.name || item.id, host: item.ssh_host as string }))
    const current = feeds.filter((feed) => isCrew(feed) && feed.instance)
    const same = crews.length === current.length && crews.every((crew) =>
      current.some((feed) => feed.instance === crew.id && feed.name === crew.name && feed.host === crew.host))
    if (same) return
    const config = await postConfig({ action: 'sync_crews', crews }).catch(() => null)
    if (config) {
      setFeeds(config.feeds)
      void refresh()
    }
  }, [api, feeds, postConfig, refresh])
  const syncCrewsRef = useRef(syncCrews)
  syncCrewsRef.current = syncCrews
  // Once after the first load, and each time Settings opens, so a crew added in Kiro Crew shows up.
  useEffect(() => {
    if (!loading) void syncCrewsRef.current()
  }, [loading, showSources])

  const removeFeed = useCallback(async (feed: Feed) => {
    const count = reports.filter((report) =>
      report.remoteSource === feed.id && !deleted.has(report.key) && !hiddenReason.has(report.key)).length
    const loss = count > 0 ? ` Its ${count} ${count === 1 ? 'report' : 'reports'} will disappear from this inbox.` : ''
    const kept = feed.folder ? ' The files in the folder stay where they are.' : ''
    if (!window.confirm(`Remove "${feed.name}"?${loss}${kept} You can add it again later.`)) return
    try {
      const config = await api.request<{ feeds: Feed[] }>(`${API}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_feed', id: feed.id }),
      })
      setFeeds(config.feeds)
      showToast(`Removed "${feed.name}".`)
      await load()
    } catch {
      setError('Could not remove that source. Try again.')
    }
  }, [api, deleted, hiddenReason, load, reports, showToast])

  const clearFilters = useCallback(() => {
    setQuery('')
    setAgent('all')
    setFilter('inbox')
  }, [])

  const openInBrowser = useCallback(async (report: Report) => {
    // The backend runs on this computer: it saves the report and opens it with the system browser.
    const body =
      report.source === 'remote'
        ? { source: 'remote', source_id: report.remoteSource, id: report.remoteId }
        : { source: 'local', id: report.slug || report.key }
    try {
      await api.request(`${API}/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    } catch {
      setError('Could not open this report in the browser.')
    }
  }, [api])

  const openSettings = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    settingsOpener.current = event.currentTarget
    setShowShortcuts(false)
    setShowSources(true)
  }, [])

  const closeSettings = useCallback(() => {
    setShowSources(false)
    const opener = settingsOpener.current
    // After the dialog unmounts. "View sources" is gone by then if its banner hid while the dialog was open.
    window.requestAnimationFrame(() => (opener?.isConnected ? opener : settingsButton.current)?.focus())
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (showSources || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return
      const inReader = view === 'cards' && Boolean(selected)
      const current = selected || ordered.find((report) => report.key === focusKey) || null
      if (event.key === '?') {
        setShowShortcuts((value) => !value)
      } else if (event.key === 'Escape') {
        if (menuKey) {
          setMenuKey('')
          document.querySelector<HTMLButtonElement>(`[data-menu-for="${window.CSS.escape(menuKey)}"]`)?.focus()
        } else if (showShortcuts) setShowShortcuts(false)
        else if (inReader) backToInbox()
        else if (openReportKey) setOpenReportKey('')
        else return
      } else if ((event.key === 'j' || event.key === 'k') && inReader && selected) {
        const next = neighborOf(selected, event.key === 'j' ? 1 : -1)
        if (next) openReport(next)
      } else if (event.key === 'j' || event.key === 'k') {
        if (ordered.length === 0) return
        const index = ordered.findIndex((report) => report.key === focusKey)
        const next = event.key === 'j' ? Math.min(index + 1, ordered.length - 1) : Math.max(index - 1, 0)
        focusReport(ordered[next].key)
      } else if (event.key === 'e' && current && filter !== 'removed') {
        thenAdvance(current, () => toggleArchive(current))
      } else if (event.key === 'u' && current) {
        toggleRead(current)
      } else {
        return
      }
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [backToInbox, filter, focusKey, menuKey, neighborOf, openReport, openReportKey, ordered, selected, showShortcuts, showSources, thenAdvance, toggleArchive, toggleRead, view])

  useEffect(() => {
    if (!menuKey) return
    const close = (event: MouseEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.ri-menu-wrap'))) setMenuKey('')
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuKey])

  const toggleExpanded = (key: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const menuItems = (report: Report) => {
    const key = seriesKey(report)
    const pref = prefs.series[key] || { keep: 0, pinned: false }
    const hide = [
      { label: `Hide reports from ${report.agent}`, run: () => void hideBy('agent', report.agent) },
      { label: 'Hide reports titled like this', run: () => void hideBy('title', seriesTitle(report.name)) },
      ...(report.source === 'remote' && !report.onThisCrew
        ? [{ label: `Hide everything from ${report.sourceName}`, run: () => void hideBy('crew', report.sourceName) }]
        : []),
      ...(report.kind !== 'html'
        ? [{ label: `Hide all ${report.kind}s`, run: () => void hideBy('kind', report.kind) }]
        : []),
    ]
    const series = [
      {
        label: pref.pinned ? 'Unpin from the top' : 'Pin to the top',
        run: () => void setSeries(key, { pinned: !pref.pinned }, pref.pinned ? 'Unpinned.' : 'Pinned to the top.'),
      },
      ...([[1, 'Show only the latest'], [3, 'Show the latest 3'], [0, 'Show every version']] as const).map(([keep, label]) => ({
        label,
        checked: pref.keep === keep,
        run: () => void setSeries(key, { keep }, `${label}.`),
      })),
    ]
    return { hide, series }
  }

  const reportMenu = (report: Report) => {
    const open = menuKey === report.key
    const { hide, series } = open ? menuItems(report) : { hide: [], series: [] }
    const item = (entry: { label: string; checked?: boolean; run: () => void }) => (
      <button
        key={entry.label}
        aria-pressed={entry.checked}
        className={entry.checked ? 'checked' : ''}
        onClick={() => { setMenuKey(''); entry.run() }}
      >
        {entry.label}
      </button>
    )
    return (
      <span className="ri-menu-wrap">
        <button
          className="ri-menu-button"
          data-menu-for={report.key}
          aria-expanded={open}
          aria-label={`More actions for ${report.name}`}
          title="Hide similar, pin, versions"
          onClick={() => setMenuKey(open ? '' : report.key)}
        >
          ⋯
        </button>
        {open && (
          <span className="ri-menu">
            {hide.map(item)}
            <span className="ri-menu-label">This series</span>
            {series.map(item)}
          </span>
        )}
      </span>
    )
  }

  const hiddenNoteFor = (report: Report) => {
    const reason = hiddenReason.get(report.key)
    return reason && report.source === 'remote' && !report.onThisCrew
      ? `${reason}. Hidden reports aren't copied from ${report.sourceName}. Turn the rule off under Hidden to read it here.`
      : undefined
  }

  const actions = (report: Report) => deleted.has(report.key) ? (
    <div className="ri-detail-actions">
      <button className="ri-button" onClick={() => void openInBrowser(report)}>Open in browser</button>
      <button className="ri-button primary" onClick={() => thenAdvance(report, () => restoreReport(report))}>Restore</button>
    </div>
  ) : (
    <div className="ri-detail-actions">
      <button className="ri-button" onClick={() => void openInBrowser(report)}>
        Open in browser
      </button>
      <button className="ri-button" onClick={() => toggleRead(report)}>
        Mark {read.has(report.key) ? 'unread' : 'read'}
      </button>
      <button className="ri-button" onClick={() => thenAdvance(report, () => toggleArchive(report))}>
        {archived.has(report.key) ? 'Unarchive' : 'Archive'}
      </button>
      <button className="ri-button danger" onClick={() => thenAdvance(report, () => deleteReport(report))}>
        {report.source === 'local' ? 'Delete' : 'Remove'}
      </button>
      {reportMenu(report)}
    </div>
  )

  const groupHead = (group: (typeof groups)[number]) => {
    if (grouping === 'none') return null
    const live = filter !== 'hidden' && filter !== 'removed'
    const unread = live ? group.items.filter((report) => !read.has(report.key)) : []
    const canArchive = filter === 'inbox' || filter === 'unread'
    return (
      <div className="ri-group-head">
        <h2 className="ri-group-title">
          <button aria-expanded={!group.collapsed} onClick={() => toggleGroup(group.key)}>
            <ChevronDown className="ri-group-chevron" size={16} strokeWidth={2} aria-hidden="true" />
            {group.key}
          </button>
        </h2>
        <span className="ri-muted">
          {group.items.length} {group.items.length === 1 ? 'report' : 'reports'}
          {unread.length > 0 && ` · ${unread.length} unread`}
        </span>
        <span className="ri-group-actions">
          {unread.length > 0 && (
            <button className="ri-link-button" aria-label={`Mark all read in ${group.key}`} onClick={() => markRead(unread)}>Mark all read</button>
          )}
          {canArchive && (
            <button className="ri-link-button" aria-label={`Archive all in ${group.key}`} onClick={() => archiveReports(group.items)}>Archive all</button>
          )}
        </span>
      </div>
    )
  }

  const errorBanner = error && (
    <div className="ri-banner" role="alert">
      <span>{error}</span>
      <button className="ri-link" onClick={() => setError('')}>Dismiss</button>
    </div>
  )

  const toastView = toast && (
    <div className="ri-toast" key={toast.id}>
      <span>{toast.message}</span>
      {toast.undo && (
        <button className="ri-link" onClick={() => { toast.undo?.(); setToast(null) }}>Undo</button>
      )}
    </div>
  )

  const overlays = (
    <>
      <div className="ri-sr-only" role="status" aria-live="polite">{liveMessage}</div>
      <div className="ri-toast-region" role="status" aria-live="polite">{toastView}</div>
    </>
  )

  if (view === 'cards' && selected) {
    const previous = neighborOf(selected, -1)
    const next = neighborOf(selected, 1)
    const position = ordered.findIndex((item) => item.key === selected.key)
    return (
      <div className="ri-root ri-reader">
        <style>{CSS}</style>
        <header className="ri-reader-header">
          <button className="ri-button" onClick={backToInbox}>← Back to inbox</button>
          <div className="ri-pager" role="group" aria-label="Move between reports">
            <button className="ri-button" disabled={!previous} onClick={() => previous && openReport(previous)} aria-label="Previous report" title="Previous (k)">‹</button>
            {position >= 0 && <span className="ri-muted">{position + 1} of {ordered.length}</span>}
            <button className="ri-button" disabled={!next} onClick={() => next && openReport(next)} aria-label="Next report" title="Next (j)">›</button>
          </div>
          <div className="ri-reader-title">
            <h1>{selected.name}</h1>
            <p className="ri-muted ri-meta">{chip(selected)} {[selected.agent, runLabel(selected), dateOf(selected)?.toLocaleString()].filter(Boolean).join(' · ')}</p>
          </div>
          {actions(selected)}
        </header>
        {errorBanner}
        <div className="ri-reader-body">
          <ReportBody report={selected} onOpenInBrowser={() => void openInBrowser(selected)} hiddenNote={hiddenNoteFor(selected)} />
        </div>
        {overlays}
      </div>
    )
  }

  const localStatus = syncingLocal && lastUpdated !== null
    ? 'Updating…'
    : lastUpdated !== null ? `Updated ${relativeTime(lastUpdated, now)}` : ''
  const remoteStatus = feeds.length === 0
    ? ''
    : remoteRefreshing
      ? 'Syncing remote sources…'
      : remoteFetchedAt !== null ? `Remote synced ${relativeTime(remoteFetchedAt, now)}` : ''
  const filterSummary = [
    query.trim() && `"${query.trim()}"`,
    filter !== 'inbox' && FILTER_LABELS[filter],
    agent !== 'all' && agent.replace(/^(agent|crew):/, ''),
  ].filter((part): part is string => Boolean(part)).join(' · ')
  const sourceError = (statusId: string): ReactNode => {
    const status = sourceStatuses.find((item) => item.id === statusId)
    if (!status?.error) return null
    const feed = feeds.find((item) => item.id === statusId)
    return (
      <div className="ri-src-error">
        <span>
          {friendlyError(status.error, feed)}
          {status.synced_at ? ` Showing the copy synced ${relativeTime(status.synced_at * 1000, now)}.` : ''}
        </span>
        <span className="ri-src-error-actions">
          {statusId !== WORKSPACES_ID && (
            <button className="ri-link-button" disabled={remoteRefreshing || Boolean(status.syncing)} onClick={() => void refresh(statusId)}>
              Retry
            </button>
          )}
          <details>
            <summary>Details</summary>
            <code>{status.error}</code>
          </details>
        </span>
      </div>
    )
  }
  const crewFeeds = feeds.filter(isCrew)
  const shortPath = (path: string) => path.replace(/^.*?(workspace-[^/]+\/reports)\/?$/, '$1')
  const workspacePlaces = (sourceId: string, crew: string, crewNote: string, statusId: string): Place[] => autoFolders
    .filter((folder) => folder.source_id === sourceId && folder.enabled)
    .map((folder) => {
      const location = `${folder.agent} workspace`
      const toggle = (enabled: boolean) => () => changePrefs({ action: 'set_folder', key: folder.key, enabled })
      return {
        key: `ws:${folder.key}`,
        crew,
        crewNote,
        location,
        path: shortPath(folder.path),
        statusId,
        remove: () => void removePlace(`ws:${folder.key}`, `${crew} · ${location}`, toggle(false), toggle(true)),
      }
    })
  const folderPlaces = (host: string, crew: string, crewNote: string): Place[] => feeds
    .filter((feed) => feed.folder && (feed.host || '') === host)
    .map((feed) => ({ key: feed.id, crew, crewNote, location: 'Folder', path: feed.folder, statusId: feed.id, remove: () => void removeFeed(feed) }))
  const crewArtifacts = (crew: Feed, enabled: boolean) => async () => {
    setFeeds((await postConfig({ action: 'set_feed_artifacts', id: crew.id, enabled })).feeds)
    return true
  }
  const localArtifacts = (enabled: boolean) => () => changePrefs({ action: 'set_local_artifacts', enabled })
  const hostsWithoutCrew = Array.from(new Set(feeds
    .filter((feed) => feed.folder && feed.host && !crewFeeds.some((crew) => crew.host === feed.host))
    .map((feed) => feed.host as string)))
  const places: Place[] = [
    ...(prefs.local_artifacts
      ? [{
          key: 'artifacts:local',
          crew: 'This crew',
          crewNote: 'This computer',
          location: 'Artifacts',
          path: 'Artifact library',
          remove: () => void removePlace('artifacts:local', 'This crew · Artifacts', localArtifacts(false), localArtifacts(true)),
        }]
      : []),
    ...workspacePlaces(WORKSPACES_ID, 'This crew', 'This computer', WORKSPACES_ID),
    ...folderPlaces('', 'This crew', 'This computer'),
    ...crewFeeds.flatMap((crew) => [
      ...(crew.artifacts !== false
        ? [{
            key: `artifacts:${crew.id}`,
            crew: crew.name,
            crewNote: crew.host || '',
            location: 'Artifacts',
            path: crew.path || 'Found automatically',
            statusId: crew.id,
            remove: () => void removePlace(`artifacts:${crew.id}`, `${crew.name} · Artifacts`, crewArtifacts(crew, false), crewArtifacts(crew, true)),
          }]
        : []),
      ...workspacePlaces(crew.id, crew.name, crew.host || '', crew.id),
      ...folderPlaces(crew.host || '', crew.name, crew.host || ''),
    ]),
    ...hostsWithoutCrew.flatMap((host) => folderPlaces(host, host, 'SSH host')),
    ...feeds.filter((feed) => feed.url).map((feed) => ({
      key: feed.id,
      crew: feed.name,
      crewNote: 'URL feed',
      location: 'Feed',
      path: feed.url,
      statusId: feed.id,
      remove: () => void removeFeed(feed),
    })),
  ]
  const shownErrors = new Set<string>()
  const feedFor = (item: RemoteError) => feeds.find((feed) => feed.id === item.id || feed.name === item.feed)
  const filterTabs: Filter[] = removedCount > 0 || filter === 'removed'
    ? ['inbox', 'unread', 'archived', 'hidden', 'removed']
    : ['inbox', 'unread', 'archived', 'hidden']

  return (
    <div className="ri-root" ref={setRootEl}>
      <style>{CSS}</style>
      <header className="ri-header">
        <div>
          <h1>Report Inbox</h1>
          <p className="ri-status">
            <span>{kept.length} {kept.length === 1 ? 'report' : 'reports'}</span>
            {localStatus && <span> · {localStatus}</span>}
            {remoteStatus && !remoteRefreshing && <span> · {remoteStatus}</span>}
            {remoteStatus && remoteRefreshing && (
              <span className="ri-syncing">
                <span className="ri-spinner" aria-hidden="true" />
                {remoteStatus}
              </span>
            )}
          </p>
        </div>
        <div className="ri-header-actions">
          <div className="ri-switch" role="group" aria-label="Report layout">
            <button className={view === 'cards' ? 'active' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}>Cards</button>
            <button className={view === 'digest' ? 'active' : ''} aria-pressed={view === 'digest'} onClick={() => setView('digest')}>Digest</button>
          </div>
          <label className="ri-group-by">
            Group by
            <select className="ri-select" value={grouping} onChange={(event) => setGroupBy(event.target.value as GroupBy)}>
              {GROUP_OPTIONS.filter((option) => option.value !== 'crew' || crews.length > 1).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <button
            ref={settingsButton}
            className="ri-button"
            aria-haspopup="dialog"
            aria-expanded={showSources}
            aria-label={failedSources.length > 0
              ? `Settings, ${failedSources.length} ${failedSources.length === 1 ? 'source' : 'sources'} with errors`
              : 'Settings'}
            onClick={openSettings}
          >
            <Settings size={16} strokeWidth={2} aria-hidden="true" />
            Settings
            {failedSources.length > 0 && <span className="ri-badge" aria-hidden="true">{failedSources.length}</span>}
          </button>
          <SyncButton
            busy={manualRefresh || remoteRefreshing}
            label={feeds.length > 0 ? 'Sync now' : 'Refresh'}
            onSync={() => void refresh()}
          />
        </div>
      </header>

      <div className="ri-toolbar">
        <input
          className="ri-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search reports"
          aria-label="Search reports"
        />
        <div className="ri-filters" role="group" aria-label="Filter reports">
          {filterTabs.map((item) => (
            <button key={item} className={filter === item ? 'active' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>
              {item === 'unread'
                ? `Unread (${unreadCount})`
                : item === 'removed'
                  ? `Removed (${removedCount})`
                  : item === 'hidden' && hiddenCount > 0 ? `Hidden (${hiddenCount})` : FILTER_LABELS[item]}
            </button>
          ))}
        </div>
        <div className="ri-bulk">
          {filter !== 'removed' && visibleUnread.length > 0 && (
            <button className="ri-link-button" onClick={markAllRead}>Mark all read</button>
          )}
          {filter === 'inbox' && visibleRead.length > 0 && (
            <button className="ri-link-button" onClick={archiveAllRead}>Archive read</button>
          )}
        </div>
        <select className="ri-select" value={agent} onChange={(event) => setAgent(event.target.value)} aria-label="Show reports from">
          <option value="all">From anyone</option>
          {crews.length > 1 && (
            <optgroup label="Crews">
              {crews.map((name) => <option key={name} value={`crew:${name}`}>{name}</option>)}
            </optgroup>
          )}
          <optgroup label="Agents">
            {agents.map((name) => <option key={name} value={`agent:${name}`}>{name}</option>)}
          </optgroup>
        </select>
      </div>

      {showSources && (
        <SettingsDialog root={rootEl} notice={errorBanner} onClose={closeSettings}>
          <section className="ri-sources">
            <h3 className="ri-sources-heading" id="ri-sources-title">Sources</h3>
            {loading ? (
              <p className="ri-muted ri-syncing"><span className="ri-spinner" aria-hidden="true" /> Loading sources…</p>
            ) : places.length === 0 ? (
              <p className="ri-muted ri-src-empty">No sources. Add one to start collecting reports.</p>
            ) : (
              <div className="ri-src-list">
                <div className="ri-src-row ri-src-head" aria-hidden="true">
                  <span>Crew</span>
                  <span>Location</span>
                  <span />
                </div>
                <ul aria-labelledby="ri-sources-title">
                  {places.map((place) => {
                    const statusId = place.statusId
                    const firstOfCrew = Boolean(statusId) && !shownErrors.has(statusId as string)
                    if (statusId) shownErrors.add(statusId)
                    const syncing = Boolean(statusId && sourceStatuses.find((item) => item.id === statusId)?.syncing)
                    return (
                      <li className="ri-src-row" key={place.key}>
                        <span className="ri-src-cell">
                          <span className="ri-src-main" title={place.crew}>{place.crew}</span>
                          <span className="ri-src-sub" title={place.crewNote}>{place.crewNote}</span>
                        </span>
                        <span className="ri-src-cell">
                          <span className="ri-src-main">
                            {place.location}
                            {syncing && <span className="ri-src-syncing"><span className="ri-spinner" aria-hidden="true" /> Syncing…</span>}
                          </span>
                          {place.path && <span className="ri-src-sub" title={place.path}>{place.path}</span>}
                        </span>
                        <button
                          className="ri-icon-ghost"
                          aria-label={`Remove ${place.crew} · ${place.location}`}
                          title="Remove"
                          disabled={busyPlace === place.key}
                          onClick={place.remove}
                        >
                          <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                        </button>
                        {firstOfCrew && sourceError(statusId as string)}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {addFormOpen ? (
              <form className="ri-feed-form" id="ri-add-source-form" onSubmit={addSource} aria-labelledby="ri-add-source">
                <div className="ri-feed-form-head">
                  <strong id="ri-add-source">Add source</strong>
                  <button type="button" className="ri-button" onClick={closeAddForm}>Cancel</button>
                </div>
                <div className="ri-field">
                  <label htmlFor="ri-add-crew">Crew</label>
                  <select id="ri-add-crew" ref={addCrewSelect} value={addPlace.crew ? addPlace.crew.id : 'local'} onChange={(event) => setAddCrew(event.target.value)}>
                    <option value="local">This crew</option>
                    {crewFeeds.map((crew) => <option key={crew.id} value={crew.id}>{crew.name}</option>)}
                  </select>
                </div>
                <div className="ri-field">
                  <label htmlFor="ri-add-where">Location</label>
                  <select id="ri-add-where" value={addPlace.where} onChange={(event) => setAddWhere(event.target.value)}>
                    {addPlace.options.map((option) => (
                      <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
                    ))}
                  </select>
                </div>
                {addPlace.where === 'folder' && (
                  <label className="ri-field">
                    <span>Folder path</span>
                    <input
                      value={feedFolder}
                      onChange={(event) => setFeedFolder(event.target.value)}
                      placeholder="~/reports"
                      aria-describedby="ri-folder-help"
                      autoComplete="off"
                      spellCheck={false}
                      required
                    />
                    <small id="ri-folder-help">Its <code>.html</code> files show as reports.</small>
                  </label>
                )}
                <div className="ri-feed-form-wide ri-feed-form-submit">
                  <button className="ri-button primary" type="submit" disabled={addingSource} aria-busy={addingSource}>
                    {addingSource ? 'Adding…' : 'Add'}
                  </button>
                </div>
              </form>
            ) : (
              <button
                ref={addSourceButton}
                className="ri-add-ghost"
                aria-expanded={false}
                onClick={openAddForm}
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Add source
              </button>
            )}

            <h3 className="ri-sources-heading">Auto-archive</h3>
            <div className="ri-auto-archive">
              <label>
                Archive read reports older than
                <select
                  className="ri-select"
                  value={prefs.auto_archive_days}
                  onChange={(event) => void changePrefs({ action: 'set_auto_archive', days: Number(event.target.value) })}
                >
                  <option value={0}>Never</option>
                  <option value={1}>1 day</option>
                  <option value={3}>3 days</option>
                  <option value={7}>7 days</option>
                  <option value={30}>30 days</option>
                </select>
              </label>
              <label className="ri-check-row">
                <input
                  type="checkbox"
                  checked={prefs.archive_superseded}
                  onChange={(event) => void changePrefs({ action: 'set_auto_archive', superseded: event.target.checked })}
                />
                Archive older reports in a series, including unread reports
              </label>
              <p className="ri-helper">Runs while Report Inbox is open. Manually unarchived reports stay.</p>
            </div>
          </section>
        </SettingsDialog>
      )}

      {!showSources && errorBanner}
      {failedSources.length > 0 && !showSources && (
        <div className="ri-banner warning">
          <span>
            {remoteErrors.length === 1
              ? <><strong>{remoteErrors[0].feed}:</strong> {friendlyError(remoteErrors[0].error, feedFor(remoteErrors[0]))} Its reports may be out of date.</>
              : <>{failedSources.length} remote sources couldn't sync ({failedSources.join(', ')}). Their reports may be out of date.</>}
          </span>
          <button className="ri-link" onClick={openSettings}>View sources</button>
        </div>
      )}

      {filter === 'hidden' && (
        <section className="ri-panel" aria-labelledby="ri-hidden-title">
          <div className="ri-panel-head">
            <strong id="ri-hidden-title">What's hidden</strong>
            <span className="ri-muted">
              {hiddenCount} {hiddenCount === 1 ? 'report' : 'reports'} hidden
            </span>
          </div>
          {prefs.rules.length === 0 ? (
            <p className="ri-muted">No hide rules yet. Use the ⋯ menu on a report to hide similar ones.</p>
          ) : (
            <ul className="ri-rules">
              {prefs.rules.map((rule) => {
                const count = reports.filter((report) => hiddenBy([{ ...rule, enabled: true }], report)).length
                return (
                  <li key={rule.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(event) => void changePrefs({ action: 'toggle_rule', id: rule.id, enabled: event.target.checked })}
                      />
                      <span className="ri-rule-type">{RULE_LABELS[rule.type]}</span>
                      {capitalize(describeRule(rule))}
                    </label>
                    <span className="ri-muted">{count} {count === 1 ? 'report' : 'reports'}</span>
                    <button className="ri-link-button" onClick={() => void changePrefs({ action: 'remove_rule', id: rule.id })}>Delete rule</button>
                  </li>
                )
              })}
            </ul>
          )}
          <fieldset className="ri-kinds">
            <legend>Show these artifact types</legend>
            {KIND_OPTIONS.map((option) => (
              <label key={option.kind}>
                <input
                  type="checkbox"
                  checked={prefs.kinds.includes(option.kind)}
                  onChange={(event) => {
                    const kinds = event.target.checked
                      ? [...prefs.kinds, option.kind]
                      : prefs.kinds.filter((kind) => kind !== option.kind)
                    void changePrefs({ action: 'set_kinds', kinds }).then(() => load())
                  }}
                />
                {option.label}
              </label>
            ))}
            <p className="ri-muted">Reports tagged {INBOX_TAG} always show, whatever their type.</p>
          </fieldset>
        </section>
      )}

      {!loading && suggestions.length > 0 && (filter === 'inbox' || filter === 'unread') && (
        <section className="ri-suggestions" aria-label="Suggestions">
          {suggestions.map((suggestion) => (
            <div className="ri-suggestion" key={suggestion.id}>
              <span>{suggestion.text}</span>
              <span className="ri-suggestion-actions">
                {suggestion.actions.map((action, index) => (
                  <button key={action.label} className={index === 0 ? 'ri-button primary' : 'ri-button'} onClick={action.run}>
                    {action.label}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </section>
      )}

      {loading ? (
        <div className="ri-empty">Loading reports…</div>
      ) : visible.length === 0 ? (
        filter === 'hidden' && !query.trim() && agent === 'all' ? (
          <div className="ri-empty">
            <strong>Nothing hidden</strong>
            <p>Reports you hide with a rule show up here.</p>
          </div>
        ) : filter === 'removed' && !query.trim() && agent === 'all' ? (
          <div className="ri-empty">
            <strong>Nothing removed</strong>
            <p>Remote reports you remove show up here, so you can restore them.</p>
          </div>
        ) : !hasAnyReports ? (
          <div className="ri-empty">
            <strong>No reports yet</strong>
            <p>Any HTML an agent saves to Artifacts shows up here.</p>
          </div>
        ) : filtersActive ? (
          <div className="ri-empty">
            <strong>No reports match</strong>
            <p>Nothing matches {filterSummary}.</p>
            <button className="ri-button" onClick={clearFilters}>Clear filters</button>
          </div>
        ) : (
          <div className="ri-empty">
            <strong>You're all caught up</strong>
            <p>Every report is archived. Find them under Archived.</p>
          </div>
        )
      ) : view === 'cards' ? (
        <div className="ri-cards-layout">
          {groups.map((group) => (
            <section key={group.key} className="ri-group" aria-label={grouping === 'none' ? undefined : group.key}>
              {groupHead(group)}
              {group.cards.length > 0 && (
                <div className="ri-grid">
                  {group.cards.map((report, index) => {
                    const isRead = read.has(report.key)
                    const isUpdated = !isRead && updated.has(report.key)
                    const run = runLabel(report)
                    const summary = report.description || report.snippet
                    const key = seriesKey(report)
                    const lead = index === 0 || seriesKey(group.cards[index - 1]) !== key
                    const earlier = lead && filter !== 'hidden' && filter !== 'removed' ? (matchCount.get(key) || 1) - 1 : 0
                    const reason = hiddenReason.get(report.key)
                    return (
                      <article key={report.key} className={`ri-card${!lead && expanded.has(key) ? ' earlier' : ''}`}>
                        <span className="ri-card-top">
                          {chip(report)}
                          <span className="ri-card-agent">{[report.agent, run].filter(Boolean).join(' · ')}</span>
                          <span className="ri-card-when">{shortWhen(dateOf(report))}</span>
                          {!deleted.has(report.key) && reportMenu(report)}
                        </span>
                        <button
                          className={`ri-card-open${isRead ? '' : ' unread'}`}
                          data-report-key={report.key}
                          onFocus={() => setFocusKey(report.key)}
                          onClick={() => openReport(report)}
                        >
                          {!isRead && <><span className="ri-dot" aria-hidden="true" /><span className="ri-sr-only">Unread: </span></>}
                          {keepDatesTogether(report.name)}
                          {isUpdated && <span className="ri-updated">Updated</span>}
                        </button>
                        {reason ? <span className="ri-card-reason">{reason}</span> : summary && <span className="ri-card-summary">{summary}</span>}
                        {(earlier > 0 || (lead && prefs.series[key]?.pinned)) && (
                          <span className="ri-card-foot">
                            {earlier > 0 && (
                              <button className="ri-link-button" aria-expanded={expanded.has(key)} onClick={() => toggleExpanded(key)}>
                                {expanded.has(key) ? 'Hide earlier' : `${earlier} earlier`}
                              </button>
                            )}
                            {lead && prefs.series[key]?.pinned && <span className="ri-pinned">Pinned</span>}
                          </span>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
              {!group.collapsed && (group.limited || (showAll.has(group.key) && group.series > GROUP_PREVIEW)) && (
                <button className="ri-link-button ri-group-more" onClick={() => toggleShowAll(group.key)}>
                  {group.limited ? `Show all ${group.series}` : 'Show fewer'}
                </button>
              )}
            </section>
          ))}
        </div>
      ) : (
        <main className="ri-digest">
          {groups.map((group) => (
            <section key={group.key} className="ri-group" aria-label={grouping === 'none' ? undefined : group.key}>
              {groupHead(group)}
              {group.cards.map((report) => {
                const isOpen = openReportKey === report.key
                return (
                  <details
                    key={report.key}
                    className="ri-digest-item"
                    open={isOpen}
                    onToggle={(event) => {
                      if (event.currentTarget.open) {
                        setOpenReportKey(report.key)
                        if (!read.has(report.key)) void updateState('read', report.key)
                      } else if (isOpen) {
                        setOpenReportKey('')
                      }
                    }}
                  >
                    <summary data-report-key={report.key} onFocus={() => setFocusKey(report.key)}>
                      <span>
                        <span className="ri-digest-title">
                          {!read.has(report.key) && <><span className="ri-dot" aria-hidden="true" /><span className="ri-sr-only">Unread: </span></>}
                          {report.name}
                          {!read.has(report.key) && updated.has(report.key) && <span className="ri-updated">Updated</span>}
                        </span>
                        <span className="ri-muted ri-meta">{chip(report)} {[report.agent, runLabel(report), timeLabel(dateOf(report))].filter(Boolean).join(' · ')}</span>
                        {(report.description || report.snippet) && (
                          <span className="ri-digest-summary">{report.description || report.snippet}</span>
                        )}
                      </span>
                    </summary>
                    <div className="ri-digest-body">
                      {actions(report)}
                      {isOpen && <ReportBody report={report} onOpenInBrowser={() => void openInBrowser(report)} hiddenNote={hiddenNoteFor(report)} />}
                    </div>
                  </details>
                )
              })}
            </section>
          ))}
        </main>
      )}

      {!loading && (
        <p className="ri-hint">
          <button className="ri-link-button" aria-expanded={showShortcuts} onClick={() => setShowShortcuts((value) => !value)}>
            Keyboard shortcuts
          </button>
        </p>
      )}
      {showShortcuts && (
        <div className="ri-shortcuts" role="region" aria-label="Keyboard shortcuts">
          <strong>Keyboard shortcuts</strong>
          <dl>
            <dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>Next / previous report</dd>
            <dt><kbd>Enter</kbd></dt><dd>Open</dd>
            <dt><kbd>e</kbd></dt><dd>Archive</dd>
            <dt><kbd>u</kbd></dt><dd>Mark read / unread</dd>
            <dt><kbd>Esc</kbd></dt><dd>Back</dd>
            <dt><kbd>?</kbd></dt><dd>Show or hide this list</dd>
          </dl>
          <button className="ri-button" onClick={() => setShowShortcuts(false)}>Close</button>
        </div>
      )}
      {overlays}
    </div>
  )
}

const CSS = `
.ri-root { --ri-accent: var(--accent, #4f46e5); height:100%; min-height:0; overflow:auto; background:var(--bg); color:var(--text); font:14px/1.5 var(--font-body, system-ui, sans-serif); }
.ri-root :focus-visible { outline:2px solid var(--ri-accent); outline-offset:2px; }
.ri-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:22px 28px 16px; border-bottom:1px solid var(--border); }
.ri-header h1 { margin:0; font-size:23px; letter-spacing:-.02em; }
.ri-header p { margin:3px 0 0; color:var(--muted); font-size:12px; }
.ri-status { display:flex; flex-wrap:wrap; align-items:center; column-gap:4px; }
.ri-syncing { display:inline-flex; align-items:center; gap:6px; margin-left:6px; color:var(--ri-accent); }
.ri-spinner { display:inline-block; width:11px; height:11px; border:2px solid currentColor; border-right-color:transparent; border-radius:50%; animation:ri-spin .8s linear infinite; flex:none; }
@keyframes ri-spin { to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ri-spinner { animation-duration:2.4s; } .ri-toast { animation:none; } }
.ri-header-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.ri-switch { display:flex; padding:3px; border:1px solid var(--border); border-radius:9px; background:var(--card); }
.ri-switch button { border:0; background:transparent; color:var(--muted); padding:6px 13px; border-radius:6px; cursor:pointer; }
.ri-switch button.active { background:var(--bg); color:var(--text); box-shadow:0 1px 3px color-mix(in srgb, var(--text) 12%, transparent); }
.ri-button { display:inline-flex; align-items:center; justify-content:center; gap:7px; border:1px solid var(--border); background:var(--card); color:var(--text); border-radius:8px; padding:7px 11px; cursor:pointer; font:inherit; }
.ri-button:hover:not(:disabled) { border-color:var(--ri-accent); }
.ri-button:disabled { opacity:.6; cursor:not-allowed; }
.ri-button[aria-busy="true"] { cursor:progress; }
.ri-button.primary { background:var(--ri-accent); border-color:var(--ri-accent); color:var(--bg); }
.ri-button.danger { color:var(--danger); }
.ri-icon-button { width:40px; height:37px; padding:0; }
.ri-modal-layer { position:fixed; z-index:9; display:grid; place-items:center; background:rgb(0 0 0 / .35); }
.ri-modal { display:flex; flex-direction:column; width:min(760px, calc(100% - 32px)); max-height:85%; overflow:hidden; border:1px solid var(--border); border-radius:12px; background:var(--card); box-shadow:0 8px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-modal-head { display:flex; align-items:center; justify-content:space-between; gap:12px; flex:none; height:56px; padding:0 16px; border-bottom:1px solid var(--border); }
.ri-modal-head h2 { margin:0; font-size:18px; font-weight:600; }
.ri-root .ri-modal-head h2:focus { outline:none; }
.ri-modal-close { width:36px; height:36px; padding:0; }
.ri-modal .ri-banner { flex:none; margin:12px 16px 0; }
.ri-modal-body { flex:1 1 auto; min-height:0; overflow:auto; padding:16px; container-type:inline-size; }
.ri-modal .ri-sources { margin:0; padding:0; border:0; border-radius:0; background:none; }
@container (max-width:680px) { .ri-modal .ri-feed-form { grid-template-columns:1fr; } }
.ri-button[aria-disabled="true"] { opacity:.6; cursor:progress; }
.ri-button[aria-disabled="true"]:hover { border-color:var(--border); }
.ri-tip-anchor { position:relative; display:inline-flex; }
.ri-tip { position:absolute; top:calc(100% + 6px); right:0; z-index:5; white-space:nowrap; padding:4px 8px; border-radius:6px; background:var(--text); color:var(--bg); font-size:12px; line-height:1.4; pointer-events:none; }
.ri-badge { display:inline-grid; place-items:center; min-width:17px; height:17px; padding:0 5px; border-radius:99px; background:var(--danger); color:var(--bg); font-size:10px; font-weight:700; }
.ri-link { border:0; background:transparent; color:inherit; font:inherit; font-weight:600; text-decoration:underline; cursor:pointer; padding:2px 4px; white-space:nowrap; }
.ri-link-button { border:0; background:transparent; color:var(--ri-accent); font:inherit; font-size:12px; cursor:pointer; padding:4px 6px; border-radius:6px; }
.ri-link-button:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
.ri-bulk { display:flex; gap:2px; }
.ri-toolbar { display:flex; align-items:center; gap:12px; padding:14px 28px; border-bottom:1px solid var(--border); flex-wrap:wrap; }
.ri-search { flex:1; min-width:180px; max-width:360px; padding:8px 11px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); outline:none; }
.ri-search:focus { border-color:var(--ri-accent); }
.ri-filters { display:flex; gap:5px; }
.ri-filters button { border:0; background:transparent; color:var(--muted); padding:7px 10px; border-radius:7px; cursor:pointer; }
.ri-filters button.active { background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); }
.ri-select { margin-left:auto; padding:7px 10px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); }
.ri-sources { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-check { display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-top:6px; font-size:12px; }
.ri-check code { padding:1px 5px; border-radius:4px; background:var(--bg); font-size:11px; }
.ri-sources-heading { margin:16px 0 2px; color:var(--muted); font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.06em; }
.ri-sources-heading:first-child { margin-top:0; }
.ri-feed-form { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; align-items:start; margin-top:14px; }
.ri-feed-form-wide { grid-column:1 / -1; }
.ri-feed-form-submit { display:flex; justify-content:flex-end; }
.ri-field small { color:var(--muted); font-size:12px; }
.ri-check-row { display:flex; align-items:flex-start; gap:8px; }
.ri-check-row input { margin:4px 0 0; }
.ri-helper { margin:2px 0 0 21px; color:var(--muted); font-size:12px; }
.ri-feed-form-head { grid-column:1 / -1; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.ri-field { display:flex; flex-direction:column; gap:4px; min-width:0; font-size:12px; color:var(--muted); }
.ri-field input, .ri-field select { min-width:0; padding:8px 10px; border:1px solid var(--border); border-radius:8px; background:var(--bg); color:var(--text); font:inherit; font-size:14px; }
.ri-src-list ul { margin:0; padding:0; list-style:none; }
.ri-src-row { display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 3fr) 32px; align-items:center; gap:4px 16px; padding:8px 0; border-bottom:1px solid var(--border); }
.ri-src-head { padding:4px 0; color:var(--muted); font-size:12px; font-weight:500; }
.ri-src-cell { display:flex; flex-direction:column; min-width:0; }
.ri-src-main { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:500; }
.ri-src-sub { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--muted); font-size:12px; }
.ri-src-syncing { margin-left:8px; color:var(--ri-accent); font-size:12px; font-weight:400; }
.ri-icon-ghost { display:inline-grid; place-items:center; width:32px; height:32px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--muted); cursor:pointer; }
.ri-icon-ghost:hover:not(:disabled) { background:color-mix(in srgb, var(--danger) 10%, transparent); color:var(--danger); }
.ri-icon-ghost:disabled { opacity:.6; cursor:progress; }
.ri-src-error { grid-column:1 / -1; display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; color:var(--danger); font-size:12px; }
.ri-src-error-actions { display:flex; align-items:baseline; gap:8px; }
.ri-src-error .ri-link-button { padding:0; }
.ri-src-error details { color:var(--muted); }
.ri-src-error summary { cursor:pointer; }
.ri-src-error code { display:block; margin-top:4px; padding:6px 8px; border-radius:6px; background:var(--bg); white-space:pre-wrap; overflow-wrap:anywhere; }
.ri-src-empty { margin:8px 0 0; }
.ri-add-ghost { display:inline-flex; align-items:center; gap:8px; margin:8px 0 0 -12px; padding:8px 12px; border:0; border-radius:8px; background:transparent; color:var(--ri-accent); font:inherit; font-weight:500; cursor:pointer; }
.ri-add-ghost:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
@container (max-width:480px) {
  .ri-src-head { display:none; }
  .ri-src-row { grid-template-columns:minmax(0, 1fr) 32px; }
  .ri-src-row > .ri-src-cell { grid-column:1; }
  .ri-src-row > .ri-icon-ghost { grid-column:2; grid-row:1 / span 2; }
}
.ri-sources code { padding:1px 5px; border-radius:4px; background:var(--bg); font-size:11px; }
.ri-banner { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:14px 28px 0; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); }
.ri-banner.warning { border-color:color-mix(in srgb, var(--danger) 45%, var(--border)); background:color-mix(in srgb, var(--danger) 6%, transparent); color:var(--text); }
.ri-empty { display:grid; place-content:center; justify-items:center; gap:4px; min-height:300px; text-align:center; color:var(--muted); }
.ri-empty p { margin:2px 0 8px; }
.ri-cards-layout { padding:22px 28px 30px; }
.ri-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:14px; align-content:start; }
.ri-card { position:relative; display:flex; flex-direction:column; min-width:0; padding:17px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; }
.ri-card:hover { border-color:var(--ri-accent); }
.ri-card.earlier { border-style:dashed; background:color-mix(in srgb, var(--card) 70%, var(--bg)); }
.ri-card-top { display:flex; align-items:center; gap:8px; min-width:0; margin-bottom:12px; }
.ri-card-agent { flex:1; min-width:0; color:var(--muted); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ri-card-when { flex:none; color:var(--muted); font-size:11px; }
.ri-card-open { display:flex; align-items:baseline; gap:8px; padding:0; border:0; background:none; color:inherit; font:inherit; font-size:16px; font-weight:600; line-height:1.3; text-align:left; text-wrap:balance; cursor:pointer; }
.ri-card-open.unread { font-weight:700; }
.ri-card-open .ri-dot { position:relative; top:-2px; }
/* The title button's hit area covers the whole card; the menu and "earlier" buttons sit above it. */
.ri-card-open::after { content:""; position:absolute; inset:0; border-radius:13px; }
.ri-root .ri-card-open:focus-visible { outline:none; }
.ri-card-open:focus-visible::after { outline:2px solid var(--ri-accent); outline-offset:2px; }
.ri-card-summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; margin:6px 0 0; color:var(--muted); font-size:13px; }
.ri-card-reason { margin-top:6px; color:var(--muted); font-size:12px; font-style:italic; }
.ri-card-foot { position:relative; z-index:1; display:flex; align-items:center; gap:10px; margin-top:10px; }
.ri-card-foot .ri-link-button { margin-left:-6px; }
.ri-pinned { color:var(--muted); font-size:11px; }
.ri-menu-wrap { position:relative; z-index:2; flex:none; }
.ri-menu-button { width:26px; height:24px; padding:0; border:0; border-radius:6px; background:transparent; color:var(--muted); font-size:16px; line-height:1; cursor:pointer; }
.ri-menu-button:hover, .ri-menu-button[aria-expanded="true"] { background:color-mix(in srgb, var(--text) 8%, transparent); color:var(--text); }
.ri-menu { position:absolute; right:0; top:calc(100% + 4px); z-index:5; display:flex; flex-direction:column; min-width:240px; padding:6px; border:1px solid var(--border); border-radius:10px; background:var(--card); box-shadow:0 10px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-menu button { padding:7px 10px; border:0; border-radius:6px; background:transparent; color:var(--text); font:inherit; font-size:13px; text-align:left; cursor:pointer; white-space:nowrap; }
.ri-menu button:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
.ri-menu button.checked::before { content:"✓ "; color:var(--ri-accent); }
.ri-menu-label { margin:6px 10px 2px; padding-top:6px; border-top:1px solid var(--border); color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:.06em; }
.ri-detail-actions .ri-menu-wrap { align-self:center; }
.ri-detail-actions .ri-menu-button { width:34px; height:32px; border:1px solid var(--border); background:var(--card); }
.ri-panel { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-panel-head { display:flex; align-items:baseline; justify-content:space-between; gap:12px; margin-bottom:8px; }
.ri-rules { list-style:none; margin:0 0 12px; padding:0; }
.ri-rules li { display:flex; align-items:center; gap:12px; padding:8px 0; border-bottom:1px solid var(--border); }
.ri-rules label { flex:1; display:flex; align-items:center; gap:8px; min-width:0; overflow-wrap:anywhere; }
.ri-rule-type { flex:none; padding:1px 7px; border-radius:99px; background:color-mix(in srgb, var(--text) 8%, transparent); color:var(--muted); font-size:11px; }
.ri-kinds { display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; margin:0; padding:0; border:0; }
.ri-kinds legend { float:left; margin-right:8px; font-weight:600; }
.ri-kinds label { display:flex; align-items:center; gap:6px; }
.ri-kinds p { flex-basis:100%; margin:4px 0 0; }
.ri-suggestions { display:grid; gap:8px; margin:14px 28px 0; }
.ri-suggestion { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 12px; border:1px solid color-mix(in srgb, var(--ri-accent) 35%, var(--border)); border-radius:10px; background:color-mix(in srgb, var(--ri-accent) 6%, var(--card)); font-size:13px; }
.ri-suggestion-actions { display:flex; gap:8px; }
.ri-auto-archive { display:flex; flex-direction:column; align-items:flex-start; gap:8px; }
.ri-auto-archive > label:not(.ri-check-row) { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.ri-auto-archive .ri-helper { margin:4px 0 0; }
.ri-auto-archive .ri-select { margin-left:0; }
.ri-hidden-note { padding:16px; border:1px dashed var(--border); border-radius:10px; }
.ri-card-top .ri-crew { flex:none; }
.ri-crew { display:inline-block; max-width:160px; padding:2px 14px 2px 8px; border-radius:3px 0 0 3px; background:color-mix(in srgb, var(--muted) 20%, transparent); color:var(--text); font-size:11px; font-weight:600; line-height:16px; letter-spacing:.01em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; clip-path:polygon(0 0, 100% 0, calc(100% - 7px) 50%, 100% 100%, 0 100%); }
.ri-crew.remote { background:hsl(var(--ri-crew-hue) 55% 36%); color:#fff; }
.ri-meta { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.ri-muted { color:var(--muted); font-size:12px; }
.ri-error { color:var(--danger); }
.ri-detail-actions { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0; }
.ri-frame { display:block; width:100%; height:460px; margin-top:16px; border:1px solid var(--border); border-radius:10px; background:#fff; }
.ri-frame-loading { display:flex; align-items:center; justify-content:center; gap:8px; background:var(--card); color:var(--muted); font-size:13px; }
.ri-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-top:12px; padding:8px 12px; border:1px solid var(--border); border-radius:8px; background:color-mix(in srgb, var(--ri-accent) 6%, var(--card)); font-size:13px; }
.ri-reader-body .ri-notice { margin:0 0 12px; }
.ri-updated { flex:none; align-self:center; padding:1px 7px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; font-weight:600; }
.ri-pager { display:flex; align-items:center; gap:6px; }
.ri-pager .ri-button { min-width:34px; font-size:16px; line-height:1; }
.ri-shortcuts { position:fixed; right:20px; bottom:20px; z-index:11; width:260px; padding:14px 16px; border:1px solid var(--border); border-radius:12px; background:var(--card); box-shadow:0 8px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-shortcuts dl { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; margin:10px 0 12px; font-size:12px; }
.ri-shortcuts dt { white-space:nowrap; }
.ri-shortcuts dd { margin:0; color:var(--muted); }
.ri-shortcuts kbd { padding:1px 5px; border:1px solid var(--border); border-radius:4px; background:var(--bg); font:11px ui-monospace, monospace; }
.ri-digest { max-width:820px; margin:0 auto; padding:26px 24px 40px; }
.ri-group + .ri-group { margin-top:22px; }
.ri-group-head { position:sticky; top:0; z-index:3; display:flex; align-items:center; flex-wrap:wrap; gap:4px 12px; margin:0 0 12px; padding:8px 0; border-bottom:1px solid var(--border); background:var(--bg); }
.ri-group-title { margin:0; font-size:14px; font-weight:600; }
.ri-group-title button { display:inline-flex; align-items:center; gap:6px; margin-left:-6px; padding:4px 6px; border:0; border-radius:6px; background:transparent; color:var(--text); font:inherit; cursor:pointer; }
.ri-group-title button:hover { background:color-mix(in srgb, var(--text) 6%, transparent); }
.ri-group-chevron { flex:none; color:var(--muted); transition:transform .15s cubic-bezier(.2,0,0,1); }
.ri-group-title button[aria-expanded="false"] .ri-group-chevron { transform:rotate(-90deg); }
@media (prefers-reduced-motion: reduce) { .ri-group-chevron { transition:none; } }
.ri-group-actions { display:flex; gap:2px; margin-left:auto; }
.ri-group-more { margin:10px 0 0 -6px; }
.ri-group-by { display:flex; align-items:center; gap:8px; color:var(--muted); font-size:12px; }
.ri-group-by .ri-select { margin-left:0; font-size:14px; }
.ri-digest-item { margin-bottom:10px; padding:18px 20px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-digest-item summary { cursor:pointer; list-style:none; border-radius:6px; }
.ri-digest-item summary::-webkit-details-marker { display:none; }
.ri-digest-title { display:flex; align-items:center; gap:8px; font-size:17px; font-weight:600; }
.ri-dot { width:7px; height:7px; border-radius:50%; background:var(--ri-accent); flex:none; }
.ri-digest-summary { display:block; margin-top:6px; color:var(--muted); }
.ri-digest-body { margin-top:16px; padding-top:4px; border-top:1px solid var(--border); }
.ri-hint { margin:0; padding:0 28px 24px; text-align:center; }
.ri-toast-region { position:fixed; left:50%; bottom:20px; transform:translateX(-50%); z-index:10; pointer-events:none; }
.ri-toast { display:flex; align-items:center; gap:14px; max-width:min(520px, calc(100vw - 32px)); padding:10px 14px; border-radius:10px; background:var(--text); color:var(--bg); box-shadow:0 6px 24px color-mix(in srgb, var(--text) 25%, transparent); pointer-events:auto; animation:ri-toast-in .2s cubic-bezier(.2,0,0,1); }
@keyframes ri-toast-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
.ri-sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.ri-reader { display:flex; flex-direction:column; overflow:hidden; }
.ri-reader-header { display:flex; align-items:center; gap:16px; flex-wrap:wrap; padding:14px 28px; border-bottom:1px solid var(--border); }
.ri-reader-title { flex:1; min-width:200px; }
.ri-reader-title h1 { margin:0; font-size:19px; overflow-wrap:anywhere; }
.ri-reader-title p { margin:2px 0 0; }
.ri-reader-header .ri-detail-actions { margin:0; }
.ri-reader-body { flex:1; min-height:0; display:flex; flex-direction:column; padding:16px 28px 24px; }
.ri-reader-body .ri-frame { flex:1; height:auto; min-height:300px; margin-top:0; }
@media (max-width:680px) { .ri-header,.ri-toolbar { padding-left:16px; padding-right:16px; } .ri-grid { grid-template-columns:1fr; } .ri-select { margin-left:0; } .ri-digest { padding:18px 14px 30px; } .ri-sources,.ri-banner,.ri-panel,.ri-suggestions { margin-left:16px; margin-right:16px; } .ri-reader-header,.ri-reader-body { padding-left:16px; padding-right:16px; } .ri-hint { display:none; } }
`
