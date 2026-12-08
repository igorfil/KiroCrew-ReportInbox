import { useAppApi } from '@kirocrew/app-sdk'
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'

type Artifact = {
  slug: string
  name: string
  description?: string
  tags?: string[]
  kind?: string
  source?: string
  session_title?: string
  created_at?: string
  updated_at?: string
  snippet?: string
  content?: string
}

type Report = {
  key: string
  slug?: string
  source: 'local' | 'remote'
  sourceName: string
  name: string
  agent: string
  description?: string
  tags?: string[]
  created_at?: string
  updated_at?: string
  snippet?: string
  html?: string
}

type InboxState = { read: string[]; archived: string[]; deleted: string[] }
type View = 'cards' | 'digest'
type Filter = 'inbox' | 'unread' | 'archived'
type Feed = { id: string; name: string; url: string; has_token?: boolean }
type RemotePayload = {
  reports: Array<{
    key: string
    name: string
    agent?: string
    source_name?: string
    description?: string
    created_at?: string
    updated_at?: string
    html?: string
  }>
  errors: Array<{ feed: string; error: string }>
}

const API = '/apps/report-inbox/api'
const VIEW_KEY = 'report-inbox:view'
const SEEN_KEY = 'report-inbox:seen'
const EMPTY_STATE: InboxState = { read: [], archived: [], deleted: [] }

function agentOf(artifact: Artifact): string {
  const tag = (artifact.tags || []).find((t) => t.startsWith('agent:'))
  if (tag) return tag.slice('agent:'.length) || 'Unknown agent'
  return artifact.session_title || artifact.source || 'Unknown agent'
}

function toLocalReport(artifact: Artifact): Report {
  return {
    key: artifact.slug,
    slug: artifact.slug,
    source: 'local',
    sourceName: 'This crew',
    name: artifact.name,
    agent: agentOf(artifact),
    description: artifact.description,
    tags: artifact.tags,
    created_at: artifact.created_at,
    updated_at: artifact.updated_at,
    snippet: artifact.snippet,
  }
}

function toRemoteReport(report: RemotePayload['reports'][number]): Report {
  return {
    key: String(report.key),
    source: 'remote',
    sourceName: String(report.source_name || 'Remote feed'),
    name: String(report.name || 'Untitled report'),
    agent: String(report.agent || 'Remote agent'),
    description: report.description,
    created_at: report.created_at,
    updated_at: report.updated_at,
    html: report.html,
  }
}

function dateOf(report: Report): Date | null {
  const value = report.updated_at || report.created_at
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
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

function initialView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'digest' ? 'digest' : 'cards'
  } catch {
    return 'cards'
  }
}

function normalizeState(value: Partial<InboxState> | null | undefined): InboxState {
  return {
    read: Array.isArray(value?.read) ? value.read : [],
    archived: Array.isArray(value?.archived) ? value.archived : [],
    deleted: Array.isArray(value?.deleted) ? value.deleted : [],
  }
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

function LocalReportBody({ slug, title }: { slug: string; title: string }) {
  const api = useAppApi()
  const [html, setHtml] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    setHtml('')
    setError('')
    api.get<Artifact>(`/api/artifacts/${encodeURIComponent(slug)}`)
      .then((artifact) => {
        if (live) setHtml(artifact.content || '<p>This report is empty.</p>')
      })
      .catch(() => {
        if (live) setError('Could not load this report.')
      })
    return () => { live = false }
  }, [api, slug])

  if (error) return <p className="ri-error">{error}</p>
  if (!html) return <p className="ri-muted">Loading report…</p>
  return <ReportFrame title={title} html={html} />
}

function ReportBody({ report }: { report: Report }) {
  if (report.source === 'remote') {
    if (!report.html) return <p className="ri-muted">This report has no content.</p>
    return <ReportFrame title={report.name} html={report.html} />
  }
  return <LocalReportBody slug={report.slug || report.key} title={report.name} />
}

export default function ReportInbox() {
  const api = useAppApi()
  const [localReports, setLocalReports] = useState<Report[]>([])
  const [remoteReports, setRemoteReports] = useState<Report[]>([])
  const [remoteErrors, setRemoteErrors] = useState<Array<{ feed: string; error: string }>>([])
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [state, setState] = useState<InboxState>(EMPTY_STATE)
  const [view, setView] = useState<View>(initialView)
  const [filter, setFilter] = useState<Filter>('inbox')
  const [agent, setAgent] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState('')
  const [openReportKey, setOpenReportKey] = useState('')
  const [showSources, setShowSources] = useState(false)
  const [feedName, setFeedName] = useState('')
  const [feedUrl, setFeedUrl] = useState('')
  const [feedToken, setFeedToken] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const remoteLoad = api.get<RemotePayload>(`${API}/remote-reports`).catch(() => null).then((remote) => {
      if (remote) {
        setRemoteReports((Array.isArray(remote.reports) ? remote.reports : []).map(toRemoteReport))
        setRemoteErrors(Array.isArray(remote.errors) ? remote.errors : [])
      } else {
        setRemoteErrors([{ feed: 'Remote feeds', error: 'Could not load remote reports.' }])
      }
    })
    const [list, saved, config] = await Promise.all([
      api.get<{ artifacts: Artifact[] }>('/api/artifacts?tag=report-inbox&kind=html&snippet=1').catch(() => null),
      api.get<InboxState>(`${API}/state`).catch(() => null),
      api.get<{ feeds: Feed[] }>(`${API}/config`).catch(() => null),
    ])
    if (list) {
      setLocalReports((Array.isArray(list.artifacts) ? list.artifacts : []).map(toLocalReport))
      setError('')
    } else {
      setError('Could not load local reports. Check that Report Inbox is enabled.')
    }
    if (saved) setState(normalizeState(saved))
    if (config) setFeeds(Array.isArray(config.feeds) ? config.feeds : [])
    setLoading(false)
    await remoteLoad
  }, [api])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const timer = window.setInterval(() => { void load() }, 30000)
    return () => window.clearInterval(timer)
  }, [load])
  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, view) } catch { /* browser storage is optional */ }
  }, [view])

  const reports = useMemo(() => {
    return [...localReports, ...remoteReports].sort(
      (a, b) => (dateOf(b)?.getTime() || 0) - (dateOf(a)?.getTime() || 0),
    )
  }, [localReports, remoteReports])

  const read = useMemo(() => new Set(state.read), [state.read])
  const archived = useMemo(() => new Set(state.archived), [state.archived])
  const deleted = useMemo(() => new Set(state.deleted), [state.deleted])
  const agents = useMemo(() => Array.from(new Set(reports.map((report) => report.agent))).sort(), [reports])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return reports.filter((report) => {
      if (deleted.has(report.key)) return false
      const isArchived = archived.has(report.key)
      if (filter === 'archived' ? !isArchived : isArchived) return false
      if (filter === 'unread' && read.has(report.key)) return false
      if (agent !== 'all' && report.agent !== agent) return false
      if (!q) return true
      return `${report.name} ${report.description || ''} ${report.snippet || ''} ${report.agent} ${report.sourceName}`
        .toLowerCase()
        .includes(q)
    })
  }, [reports, deleted, archived, read, filter, agent, query])

  const selected = reports.find((report) => report.key === selectedKey) || null
  const unreadCount = reports.filter(
    (report) => !deleted.has(report.key) && !archived.has(report.key) && !read.has(report.key),
  ).length

  const [notifyPermission, setNotifyPermission] = useState<string>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )

  // Unread count in the browser tab title.
  useEffect(() => {
    document.title = unreadCount > 0 ? `(${unreadCount}) Report Inbox` : 'Report Inbox'
  }, [unreadCount])

  // Desktop notification for unread reports that were not there on the last check.
  useEffect(() => {
    if (loading) return
    let seen: string[] | null = null
    try {
      const raw = localStorage.getItem(SEEN_KEY)
      seen = raw ? (JSON.parse(raw) as string[]) : null
    } catch { seen = null }
    const fresh = seen
      ? reports.filter(
          (r) => !seen!.includes(r.key) && !deleted.has(r.key) && !archived.has(r.key) && !read.has(r.key),
        )
      : []
    if (fresh.length > 0 && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(
        fresh.length === 1 ? `New report: ${fresh[0].name}` : `${fresh.length} new reports`,
        { body: fresh.slice(0, 3).map((r) => r.agent).join(', ') },
      )
    }
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(reports.map((r) => r.key))) } catch { /* optional */ }
  }, [reports, loading, deleted, archived, read])

  const enableNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') return
    setNotifyPermission(await Notification.requestPermission())
  }, [])

  const updateState = useCallback(async (action: string, key: string) => {
    try {
      const next = await api.request<InboxState>(`${API}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, key }),
      })
      setState(normalizeState(next))
    } catch {
      setError('Could not save that change.')
    }
  }, [api])

  const openReport = useCallback((report: Report) => {
    setSelectedKey(report.key)
    if (!read.has(report.key)) void updateState('read', report.key)
  }, [read, updateState])

  const toggleArchive = useCallback((report: Report) => {
    void updateState(archived.has(report.key) ? 'unarchive' : 'archive', report.key)
  }, [archived, updateState])

  const deleteReport = useCallback(async (report: Report) => {
    const message = report.source === 'local'
      ? `Delete "${report.name}" from Artifacts? This cannot be undone.`
      : `Remove "${report.name}" from this inbox? It stays in the remote feed.`
    if (!window.confirm(message)) return
    try {
      if (report.source === 'local') {
        await api.request(`/api/artifacts/${encodeURIComponent(report.slug || report.key)}`, { method: 'DELETE' })
        await updateState('forget', report.key)
      } else {
        await updateState('delete', report.key)
      }
      if (selectedKey === report.key) {
        setSelectedKey('')
        setOpenReportKey('')
      }
      await load()
    } catch {
      setError('Could not delete this report.')
    }
  }, [api, load, selectedKey, updateState])

  const addFeed = useCallback(async (event: FormEvent) => {
    event.preventDefault()
    try {
      const config = await api.request<{ feeds: Feed[] }>(`${API}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_feed', name: feedName, url: feedUrl, token: feedToken }),
      })
      setFeeds(config.feeds)
      setFeedName('')
      setFeedUrl('')
      setFeedToken('')
      setError('')
      await load()
    } catch {
      setError('Could not add that feed. Use HTTPS, or HTTP on localhost.')
    }
  }, [api, feedName, feedToken, feedUrl, load])

  const removeFeed = useCallback(async (id: string) => {
    try {
      const config = await api.request<{ feeds: Feed[] }>(`${API}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_feed', id }),
      })
      setFeeds(config.feeds)
      await load()
    } catch {
      setError('Could not remove that feed.')
    }
  }, [api, load])

  const grouped = useMemo(() => {
    const groups: Array<{ label: string; items: Report[] }> = []
    for (const report of visible) {
      const label = dayLabel(dateOf(report))
      const last = groups[groups.length - 1]
      if (last && last.label === label) last.items.push(report)
      else groups.push({ label, items: [report] })
    }
    return groups
  }, [visible])

  const openInBrowser = useCallback(async (report: Report) => {
    // The backend runs on this computer: it saves the report and opens it with the system browser.
    const parts = report.key.split(':')
    const body =
      report.source === 'remote'
        ? { source: 'remote', source_id: parts[1], id: parts.slice(2).join(':') }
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

  const actions = (report: Report) => (
    <div className="ri-detail-actions">
      <button className="ri-button" onClick={() => void openInBrowser(report)}>
        Open in browser
      </button>
      <button className="ri-button" onClick={() => void updateState(read.has(report.key) ? 'unread' : 'read', report.key)}>
        Mark {read.has(report.key) ? 'unread' : 'read'}
      </button>
      <button className="ri-button" onClick={() => toggleArchive(report)}>
        {archived.has(report.key) ? 'Unarchive' : 'Archive'}
      </button>
      <button className="ri-button danger" onClick={() => void deleteReport(report)}>
        {report.source === 'local' ? 'Delete' : 'Remove'}
      </button>
    </div>
  )

  if (view === 'cards' && selected) {
    return (
      <div className="ri-root ri-reader">
        <style>{CSS}</style>
        <header className="ri-reader-header">
          <button className="ri-button" onClick={() => setSelectedKey('')}>← Back to inbox</button>
          <div className="ri-reader-title">
            <h1>{selected.name}</h1>
            <p className="ri-muted">{selected.agent} · {selected.sourceName} · {dateOf(selected)?.toLocaleString()}</p>
          </div>
          {actions(selected)}
        </header>
        {error && <div className="ri-banner">{error}</div>}
        <div className="ri-reader-body">
          <ReportBody report={selected} />
        </div>
      </div>
    )
  }

  return (
    <div className="ri-root">
      <style>{CSS}</style>
      <header className="ri-header">
        <div>
          <h1>Report Inbox{unreadCount > 0 ? ` (${unreadCount})` : ''}</h1>
          <p>{reports.length} reports · {unreadCount} unread</p>
        </div>
        <div className="ri-header-actions">
          {notifyPermission === 'default' && (
            <button className="ri-button" onClick={() => void enableNotifications()}>Notify me</button>
          )}
          <div className="ri-switch" aria-label="Report layout">
            <button className={view === 'cards' ? 'active' : ''} onClick={() => setView('cards')}>Cards</button>
            <button className={view === 'digest' ? 'active' : ''} onClick={() => setView('digest')}>Digest</button>
          </div>
          <button className="ri-button" onClick={() => setShowSources((value) => !value)}>Sources</button>
          <button className="ri-button" onClick={() => void load()}>Refresh</button>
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
        <div className="ri-filters">
          {(['inbox', 'unread', 'archived'] as Filter[]).map((item) => (
            <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>
              {item === 'inbox' ? 'Inbox' : item === 'unread' ? `Unread (${unreadCount})` : 'Archived'}
            </button>
          ))}
        </div>
        <select className="ri-select" value={agent} onChange={(event) => setAgent(event.target.value)} aria-label="Filter by agent">
          <option value="all">All agents</option>
          {agents.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>

      {showSources && (
        <section className="ri-sources">
          <div className="ri-source-row">
            <div>
              <strong>This crew</strong>
              <p>Local artifacts tagged report-inbox.</p>
            </div>
            <span className="ri-tag">Local</span>
          </div>
          {feeds.map((feed) => (
            <div className="ri-source-row" key={feed.id}>
              <div>
                <strong>{feed.name}</strong>
                <p>{feed.url} · {feed.has_token ? 'token saved' : 'no token'}</p>
              </div>
              <button className="ri-button danger" onClick={() => void removeFeed(feed.id)}>Remove</button>
            </div>
          ))}
          {remoteErrors.length > 0 && (
            <div className="ri-source-errors">
              {remoteErrors.map((item, index) => (
                <p key={`${item.feed}-${index}`}><strong>{item.feed}:</strong> {item.error}</p>
              ))}
            </div>
          )}
          <form className="ri-feed-form" onSubmit={addFeed}>
            <strong>Add remote feed</strong>
            <input value={feedName} onChange={(event) => setFeedName(event.target.value)} placeholder="Name" required />
            <input value={feedUrl} onChange={(event) => setFeedUrl(event.target.value)} placeholder="https://example.com/manifest.json" required />
            <input value={feedToken} onChange={(event) => setFeedToken(event.target.value)} placeholder="Bearer token (optional)" type="password" />
            <button className="ri-button primary" type="submit">Add feed</button>
          </form>
          <p className="ri-muted">Remote feeds use HTTPS. HTTP is allowed on localhost for testing.</p>
        </section>
      )}

      {error && <div className="ri-banner">{error}</div>}

      {loading ? (
        <div className="ri-empty">Loading reports…</div>
      ) : visible.length === 0 ? (
        <div className="ri-empty">
          <strong>No reports here</strong>
          <p>Ask an agent to publish one with the publish-report skill.</p>
        </div>
      ) : view === 'cards' ? (
        <div className="ri-cards-layout">
          <section className="ri-grid">
            {visible.map((report) => {
              const isRead = read.has(report.key)
              return (
                <button
                  key={report.key}
                  className="ri-card"
                  onClick={() => openReport(report)}
                >
                  <span className="ri-card-top">
                    <span className="ri-avatar">{report.agent.slice(0, 2).toUpperCase()}</span>
                    {!isRead && <span className="ri-unread">Unread</span>}
                  </span>
                  <span className="ri-card-title">{report.name}</span>
                  <span className="ri-card-summary">{report.description || report.snippet || 'No summary provided.'}</span>
                  <span className="ri-card-foot">
                    <span>{report.agent} · {report.sourceName}</span>
                    <span>{timeLabel(dateOf(report))}</span>
                  </span>
                </button>
              )
            })}
          </section>
        </div>
      ) : (
        <main className="ri-digest">
          {grouped.map((group) => (
            <section key={group.label}>
              <h2 className="ri-day">{group.label}</h2>
              {group.items.map((report) => {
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
                    <summary>
                      <span>
                        <span className="ri-digest-title">
                          {!read.has(report.key) && <span className="ri-dot" />}
                          {report.name}
                        </span>
                        <span className="ri-muted">{report.agent} · {report.sourceName} · {timeLabel(dateOf(report))}</span>
                        <span className="ri-digest-summary">{report.description || report.snippet || 'No summary provided.'}</span>
                      </span>
                    </summary>
                    <div className="ri-digest-body">
                      {actions(report)}
                      {isOpen && <ReportBody report={report} />}
                    </div>
                  </details>
                )
              })}
            </section>
          ))}
        </main>
      )}
    </div>
  )
}

const CSS = `
.ri-root { --ri-accent: var(--accent, #4f46e5); height:100%; min-height:0; overflow:auto; background:var(--bg); color:var(--text); font:14px/1.5 var(--font-body, system-ui, sans-serif); }
.ri-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:22px 28px 16px; border-bottom:1px solid var(--border); }
.ri-header h1 { margin:0; font-size:23px; letter-spacing:-.02em; }
.ri-header p { margin:3px 0 0; color:var(--muted); font-size:12px; }
.ri-header-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.ri-switch { display:flex; padding:3px; border:1px solid var(--border); border-radius:9px; background:var(--card); }
.ri-switch button { border:0; background:transparent; color:var(--muted); padding:6px 13px; border-radius:6px; cursor:pointer; }
.ri-switch button.active { background:var(--bg); color:var(--text); box-shadow:0 1px 3px color-mix(in srgb, var(--text) 12%, transparent); }
.ri-button { border:1px solid var(--border); background:var(--card); color:var(--text); border-radius:8px; padding:7px 11px; cursor:pointer; }
.ri-button:hover { border-color:var(--ri-accent); }
.ri-button.primary { background:var(--ri-accent); border-color:var(--ri-accent); color:var(--bg); }
.ri-button.danger { color:var(--danger); }
.ri-toolbar { display:flex; align-items:center; gap:12px; padding:14px 28px; border-bottom:1px solid var(--border); flex-wrap:wrap; }
.ri-search { flex:1; min-width:180px; max-width:360px; padding:8px 11px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); outline:none; }
.ri-search:focus { border-color:var(--ri-accent); }
.ri-filters { display:flex; gap:5px; }
.ri-filters button { border:0; background:transparent; color:var(--muted); padding:7px 10px; border-radius:7px; cursor:pointer; }
.ri-filters button.active { background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); }
.ri-select { margin-left:auto; padding:7px 10px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); }
.ri-sources { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-source-row { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:10px 0; border-bottom:1px solid var(--border); }
.ri-source-row p { margin:3px 0 0; color:var(--muted); font-size:12px; overflow-wrap:anywhere; }
.ri-source-errors { margin-top:12px; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); font-size:12px; }
.ri-source-errors p { margin:3px 0; }
.ri-feed-form { display:grid; grid-template-columns:1fr 1.4fr 1fr auto; gap:8px; align-items:center; margin-top:14px; }
.ri-feed-form strong { grid-column:1 / -1; }
.ri-feed-form input { min-width:0; padding:8px 10px; border:1px solid var(--border); border-radius:8px; background:var(--bg); color:var(--text); }
.ri-banner { margin:14px 28px 0; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); }
.ri-empty { display:grid; place-content:center; min-height:300px; text-align:center; color:var(--muted); }
.ri-empty p { margin:6px 0 0; }
.ri-cards-layout { padding:22px 28px 30px; }
.ri-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:14px; align-content:start; }
.ri-card { display:flex; flex-direction:column; min-width:0; padding:17px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; cursor:pointer; }
.ri-card:hover { border-color:var(--ri-accent); }
.ri-card-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:13px; }
.ri-avatar { display:grid; place-items:center; width:34px; height:34px; border-radius:9px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; font-weight:750; }
.ri-unread { padding:2px 8px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; }
.ri-card-title { font-size:16px; font-weight:650; }
.ri-card-summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; min-height:42px; margin:6px 0 16px; color:var(--muted); font-size:12px; }
.ri-card-foot { display:flex; justify-content:space-between; gap:8px; margin-top:auto; padding-top:12px; border-top:1px solid var(--border); color:var(--muted); font-size:11px; }
.ri-tag { display:inline-block; padding:3px 9px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; }
.ri-muted { color:var(--muted); font-size:12px; }
.ri-error { color:var(--danger); }
.ri-detail-actions { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0; }
.ri-frame { display:block; width:100%; height:460px; margin-top:16px; border:1px solid var(--border); border-radius:10px; background:#fff; }
.ri-digest { max-width:820px; margin:0 auto; padding:26px 24px 40px; }
.ri-day { margin:24px 0 10px; color:var(--muted); font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.08em; }
.ri-digest-item { margin-bottom:10px; padding:18px 20px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-digest-item summary { cursor:pointer; list-style:none; }
.ri-digest-item summary::-webkit-details-marker { display:none; }
.ri-digest-title { display:flex; align-items:center; gap:8px; font-size:17px; font-weight:600; }
.ri-dot { width:7px; height:7px; border-radius:50%; background:var(--ri-accent); flex:none; }
.ri-digest-summary { display:block; margin-top:6px; color:var(--muted); }
.ri-digest-body { margin-top:16px; padding-top:4px; border-top:1px solid var(--border); }
.ri-reader { display:flex; flex-direction:column; overflow:hidden; }
.ri-reader-header { display:flex; align-items:center; gap:16px; flex-wrap:wrap; padding:14px 28px; border-bottom:1px solid var(--border); }
.ri-reader-title { flex:1; min-width:200px; }
.ri-reader-title h1 { margin:0; font-size:19px; overflow-wrap:anywhere; }
.ri-reader-title p { margin:2px 0 0; }
.ri-reader-header .ri-detail-actions { margin:0; }
.ri-reader-body { flex:1; min-height:0; display:flex; flex-direction:column; padding:16px 28px 24px; }
.ri-reader-body .ri-frame { flex:1; height:auto; min-height:300px; margin-top:0; }
@media (max-width:1000px) { .ri-feed-form { grid-template-columns:1fr; } }
@media (max-width:680px) { .ri-header,.ri-toolbar { padding-left:16px; padding-right:16px; } .ri-grid { grid-template-columns:1fr; } .ri-select { margin-left:0; } .ri-digest { padding:18px 14px 30px; } .ri-sources { margin-left:16px; margin-right:16px; } .ri-reader-header,.ri-reader-body { padding-left:16px; padding-right:16px; } }
`