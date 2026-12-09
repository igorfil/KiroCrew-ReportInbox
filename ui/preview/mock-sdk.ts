type Artifact = {
  slug: string
  name: string
  kind?: string
  description?: string
  tags?: string[]
  source?: string
  session_title?: string
  created_at?: string
  updated_at?: string
  snippet?: string
  content_token?: string
  content?: string
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString()
const page = (title: string, body: string) =>
  `<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>${title}</h1><p>${body}</p></body></html>`
const weekly = (days: number, label: string): Artifact => ({
  slug: `weekly-research-${days}`,
  name: `Weekly report — Technical Researcher — ${label}`,
  kind: 'html',
  tags: ['goal-report', 'weekly'],
  source: 'chat',
  session_title: 'Technical Researcher',
  created_at: daysAgo(days),
  updated_at: daysAgo(days),
  snippet: 'Four papers read, two worth a closer look.',
  content: page('Weekly report', 'Four papers read, two worth a closer look.'),
})

const localReports: Artifact[] = [
  {
    slug: 'daily-cr-summary',
    name: 'Daily CR summary',
    kind: 'html',
    description: '12 reviews checked. Two need your attention.',
    tags: ['report-inbox', 'agent:CR-Reviewer'],
    source: 'cron',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    content: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Daily CR summary</h1><p>12 reviews checked. Two need your attention.</p><h2>Needs you</h2><p>CR-1842: the retry path can drop a failed request.</p></body></html>',
  },
  {
    slug: 'security-findings',
    name: 'Security findings',
    kind: 'html',
    description: 'Three new findings across two packages.',
    tags: ['report-inbox', 'agent:Security-Agent'],
    source: 'chat',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    content: page('Security findings', 'Three new findings across two packages.'),
  },
  weekly(1, 'Dec 1–7, 2026'),
  weekly(8, 'Nov 24–30, 2026'),
  weekly(15, 'Nov 17–23, 2026'),
  {
    slug: 'repo-watcher-dashboard',
    name: 'repo-watcher dashboard',
    kind: 'dashboard',
    tags: [],
    source: 'chat',
    session_title: 'repo-watcher',
    created_at: daysAgo(2),
    updated_at: daysAgo(2),
    content_token: 'same-dashboard',
    snippet: '14 open pull requests, 3 waiting on you.',
    content: page('repo-watcher', '14 open pull requests, 3 waiting on you.'),
  },
  {
    slug: 'repo-watcher-dashboard-copy',
    name: 'repo-watcher dashboard',
    kind: 'dashboard',
    tags: [],
    source: 'chat',
    session_title: 'repo-watcher',
    created_at: daysAgo(3),
    updated_at: daysAgo(3),
    content_token: 'same-dashboard',
    content: page('repo-watcher', 'Duplicate copy, should not show.'),
  },
  {
    slug: 'mood-widget',
    name: 'Mood widget',
    kind: 'widget',
    tags: [],
    source: 'chat',
    created_at: daysAgo(1),
    updated_at: daysAgo(1),
    content: page('Mood', 'A tiny widget, hidden unless widgets are turned on.'),
  },
  {
    slug: 'weekly-cost-report',
    name: 'Weekly cost report',
    kind: 'html',
    description: 'Spend is down 8% from last week.',
    tags: ['report-inbox', 'agent:Cost-Agent'],
    source: 'cron',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    content: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Weekly cost report</h1><p>Spend is down 8% from last week.</p></body></html>',
  },
  {
    slug: 'pipeline-health',
    name: 'Pipeline health',
    kind: 'html',
    description: 'All production pipelines passed overnight.',
    tags: ['report-inbox', 'agent:Pipeline-Agent'],
    source: 'cron',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    content: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Pipeline health</h1><p>All production pipelines passed overnight.</p></body></html>',
  },
]

type Rule = { id: string; type: string; value: string; enabled: boolean }
let prefs = {
  kinds: ['html', 'dashboard'],
  rules: [] as Rule[],
  series: {} as Record<string, { keep: number; pinned: boolean }>,
  known_agents: [] as string[],
  dismissed: [] as string[],
  auto_archive_days: 0,
  archive_superseded: false,
  auto_folders: true,
  off_folders: [] as string[],
  local_artifacts: true,
  seeded: [] as string[],
}

function applyPrefs(body: Record<string, any>) {
  const next = structuredClone(prefs)
  if (body.action === 'add_rule' && !next.rules.some((rule) => rule.type === body.type && rule.value === body.value)) {
    next.rules.push({ id: Math.random().toString(36).slice(2, 10), type: body.type, value: body.value, enabled: true })
  }
  if (body.action === 'remove_rule') next.rules = next.rules.filter((rule) => rule.id !== body.id)
  if (body.action === 'toggle_rule') next.rules.forEach((rule) => { if (rule.id === body.id) rule.enabled = body.enabled !== false })
  if (body.action === 'set_kinds') next.kinds = body.kinds
  if (body.action === 'set_series') {
    const current = next.series[body.key] || { keep: 0, pinned: false }
    next.series[body.key] = {
      keep: [0, 1, 3].includes(body.keep) ? body.keep : current.keep,
      pinned: typeof body.pinned === 'boolean' ? body.pinned : current.pinned,
    }
  }
  if (body.action === 'keep_agent') next.known_agents = [...new Set([...next.known_agents, body.value])]
  if (body.action === 'dismiss') next.dismissed = [...new Set([...next.dismissed, body.value])]
  if (body.action === 'set_auto_folders') next.auto_folders = body.enabled !== false
  if (body.action === 'set_local_artifacts') next.local_artifacts = body.enabled !== false
  if (body.action === 'set_folder') {
    next.off_folders = body.enabled === false
      ? [...new Set([...next.off_folders, body.key])]
      : next.off_folders.filter((key: string) => key !== body.key)
  }
  if (body.action === 'set_auto_archive') {
    if (typeof body.days === 'number') next.auto_archive_days = body.days
    if (typeof body.superseded === 'boolean') next.archive_superseded = body.superseded
  }
  prefs = next
  return prefs
}

const workspaceReports = [
  {
    key: 'remote:workspaces:ws.workspace-member-meeting-prep.2026-12-08-1430-portal26-aws',
    id: 'ws.workspace-member-meeting-prep.2026-12-08-1430-portal26-aws',
    source_id: 'workspaces',
    name: 'Portal26/AWS - 2026-12-08 14:30',
    agent: 'meeting-prep',
    run: '',
    kind: 'html',
    tagged: false,
    this_crew: true,
    folder_key: '/Users/me/.kiro/crew/workspace-member-meeting-prep/reports',
    source_name: 'This crew',
    summary: 'Meeting brief: attendees, open opportunities, last three conversations.',
    created_at: daysAgo(0.1),
    updated_at: daysAgo(0.1),
    html: page('Portal26/AWS', 'Meeting brief from a workspace reports folder.'),
  },
]

const remoteReports = [
  {
    key: 'remote:lab:territory-dashboard',
    id: 'territory-dashboard',
    source_id: 'lab',
    name: 'SA Territory Dashboard 2026-12-09',
    agent: 'territory-publisher',
    run: 'chat',
    source_name: 'Remote crew',
    description: 'Territory dashboard by Territory Publisher',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    html: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>SA Territory Dashboard</h1><div id="chart"></div><script>document.getElementById("chart").textContent = "chart"</script></body></html>',
  },
  {
    key: 'remote:devspace:nightly-research',
    id: 'nightly-research',
    source_id: 'devspace',
    name: 'Nightly research digest',
    agent: 'Research Agent',
    run: 'cron',
    source_name: 'DevSpace',
    description: 'Five papers summarized from the overnight run.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    html: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Nightly research digest</h1><p>Five papers summarized from the overnight run.</p></body></html>',
  },
]

let state = {
  read: ['security-findings', 'remote:lab:territory-dashboard'],
  archived: [] as string[],
  deleted: [] as string[],
  updated: ['remote:lab:territory-dashboard'] as string[],
}
state.read = state.read.filter((key) => !state.updated.includes(key))
type Feed = { id: string; name: string; url?: string; host?: string; path?: string; folder?: string; has_token?: boolean; artifacts?: boolean; instance?: string }
let feeds: Feed[] = [
  { id: 'devspace', name: 'DevSpace', host: 'devspace', path: '', has_token: false, artifacts: true },
  { id: 'lab', name: 'Remote crew', host: 'labbox', path: '', has_token: false, artifacts: true },
]
const isCrew = (feed: Feed) => Boolean(feed.host) && !feed.folder
// Kiro Crew's Remote Crews list, as GET /api/instances returns it.
const instances = [
  { id: 'devspace', name: 'DevSpace', ssh_host: 'devspace', connection_method: 'ssh', disabled: false, via_instance_id: '' },
  { id: 'lab', name: 'Remote crew', ssh_host: 'labbox', connection_method: 'ssh', disabled: false, via_instance_id: '' },
  { id: 'build-box', name: 'Build box', ssh_host: 'build-box', connection_method: 'ssh', disabled: false, via_instance_id: '' },
]
const LAB_ERROR = 'Host key verification failed. | rsync: connection unexpectedly closed (0 bytes received so far) [Receiver]'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const SYNC_MS = 4000
let syncedAt = Date.now() - 120000
let syncUntil = 0

function remoteIndex() {
  const refreshing = Date.now() < syncUntil
  if (!refreshing && syncUntil) {
    syncedAt = syncUntil
    syncUntil = 0
  }
  const live = feeds.filter((feed) => feed.artifacts !== false).map((feed) => feed.id)
  const reports = [
    ...workspaceReports.filter((report) => !prefs.off_folders.includes(report.folder_key)),
    ...remoteReports.filter((report) => live.includes(report.source_id)),
  ]
  return {
    reports: reports.map(({ html, ...report }) => ({ kind: 'html', tagged: true, ...report })),
    errors: feeds.some((feed) => feed.id === 'lab') ? [{ id: 'lab', feed: 'Remote crew', error: LAB_ERROR }] : [],
    auto_folders: [
      {
        key: '/Users/me/.kiro/crew/workspace-member-meeting-prep/reports',
        source_id: 'workspaces',
        crew: 'This crew',
        agent: 'meeting-prep',
        path: '~/.kiro/crew/workspace-member-meeting-prep/reports',
        enabled: !prefs.off_folders.includes('/Users/me/.kiro/crew/workspace-member-meeting-prep/reports'),
      },
      ...(feeds.some((feed) => feed.id === 'devspace')
        ? [{ key: 'devspace:workspace-member-researcher', source_id: 'devspace', crew: 'DevSpace', agent: 'researcher', path: 'devspace: workspace-member-researcher/reports', enabled: !prefs.off_folders.includes('devspace:workspace-member-researcher') }]
        : []),
    ],
    sources: [{ id: 'workspaces', name: 'Workspace reports' }, ...feeds].map((feed) => ({
      id: feed.id,
      synced_at: feed.id === 'lab' ? syncedAt / 1000 - 3600 : syncedAt / 1000,
      error: feed.id === 'lab' ? LAB_ERROR : '',
      count: reports.filter((report) => report.source_id === feed.id).length,
      syncing: refreshing && feed.id === 'devspace',
    })),
    fetched_at: syncedAt / 1000,
    refreshing,
  }
}

const api = {
  async get(path: string) {
    if (path.startsWith('/api/artifacts?')) {
      await wait(300)
      const params = new URLSearchParams(path.split('?')[1])
      const kind = params.get('kind')
      const tag = params.get('tag')
      return {
        artifacts: localReports
          .filter((report) => (!kind || report.kind === kind) && (!tag || (report.tags || []).includes(tag)))
          .map(({ content, ...report }) => report),
      }
    }
    if (path.startsWith('/api/artifacts/')) {
      const slug = decodeURIComponent(path.split('/').pop() || '')
      return localReports.find((report) => report.slug === slug)
    }
    if (path === '/apps/report-inbox/api/prefs') return prefs
    if (path === '/apps/report-inbox/api/state') return state
    if (path === '/apps/report-inbox/api/remote-reports') return remoteIndex()
    if (path.startsWith('/apps/report-inbox/api/remote-reports/')) {
      const [sourceId, id] = path.split('/').slice(-2).map(decodeURIComponent)
      const report = [...workspaceReports, ...remoteReports].find((item) => item.source_id === sourceId && item.id === id)
      if (!report) throw new Error('report not synced yet')
      return { html: report.html }
    }
    if (path === '/apps/report-inbox/api/config') return { feeds }
    if (path === '/api/instances') return { active: true, instances }
    throw new Error(`Unhandled GET ${path}`)
  },
  async request(path: string, init?: RequestInit) {
    if (path === '/apps/report-inbox/api/prefs' && init?.body) return applyPrefs(JSON.parse(String(init.body)))
    if (path === '/apps/report-inbox/api/sync') {
      if (Date.now() >= syncUntil) syncUntil = Date.now() + SYNC_MS
      return { ...remoteIndex(), refreshing: true }
    }
    if (path.startsWith('/api/artifacts/') && init?.method === 'DELETE') {
      const slug = decodeURIComponent(path.split('/').pop() || '')
      const index = localReports.findIndex((report) => report.slug === slug)
      if (index >= 0) localReports.splice(index, 1)
      return { ok: true }
    }
    if (path === '/apps/report-inbox/api/state' && init?.body) {
      const body = JSON.parse(String(init.body))
      const action = String(body.action).replace(/_many$/, '')
      const keys: string[] = Array.isArray(body.keys) ? body.keys : [body.key || body.slug]
      const read = new Set(state.read)
      const archived = new Set(state.archived)
      const deleted = new Set(state.deleted)
      const updated = new Set(state.updated)
      for (const key of keys) {
        if (action === 'read') { read.add(key); updated.delete(key) }
        if (action === 'unread') read.delete(key)
        if (action === 'archive') archived.add(key)
        if (action === 'unarchive') archived.delete(key)
        if (action === 'delete') { deleted.add(key); read.delete(key); archived.delete(key) }
        if (action === 'restore') deleted.delete(key)
        if (action === 'forget') [read, archived, deleted, updated].forEach((set) => set.delete(key))
      }
      state = { read: [...read], archived: [...archived], deleted: [...deleted], updated: [...updated] }
      return state
    }
    if (path === '/apps/report-inbox/api/config' && init?.body) {
      const body = JSON.parse(String(init.body))
      const id = String(body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')
      if (body.action === 'add_ssh_feed') {
        feeds = [...feeds, { id, name: body.name, host: body.host, path: body.path || '', has_token: false, artifacts: body.artifacts !== false }]
      }
      if (body.action === 'sync_crews') {
        const crews: Array<{ id: string; name: string; host: string }> = body.crews
        feeds = feeds.filter((feed) => !feed.instance || crews.some((crew) => crew.id === feed.instance))
        for (const crew of crews) {
          const feed = feeds.find((item) => item.instance === crew.id) || feeds.find((item) => isCrew(item) && !item.instance && item.host === crew.host)
          if (feed) Object.assign(feed, { instance: crew.id, name: crew.name, host: crew.host })
          else feeds = [...feeds, { id: crew.id, name: crew.name, host: crew.host, path: '', has_token: false, artifacts: true, instance: crew.id }]
        }
      }
      if (body.action === 'set_feed_artifacts') {
        feeds = feeds.map((feed) => (feed.id === body.id && isCrew(feed) ? { ...feed, artifacts: body.enabled !== false } : feed))
      }
      if (body.action === 'remove_crew') {
        const crew = feeds.find((feed) => feed.id === body.id && isCrew(feed))
        feeds = feeds.filter((feed) => feed !== crew && !(crew && feed.folder && feed.host === crew.host))
      }
      if (body.action === 'add_folder') {
        feeds = [...feeds, { id, name: body.name, folder: body.folder, host: body.host || '', has_token: false }]
      }
      if (body.action === 'add_feed') {
        feeds = [...feeds, { id, name: body.name, url: body.url, has_token: Boolean(body.token) }]
      }
      if (body.action === 'remove_feed') {
        feeds = feeds.filter((feed) => feed.id !== body.id)
      }
      return { feeds }
    }
    throw new Error(`Unhandled request ${path}`)
  },
}

export function useAppApi() {
  return api
}
