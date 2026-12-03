type Artifact = {
  slug: string
  name: string
  description?: string
  tags?: string[]
  source?: string
  session_title?: string
  created_at?: string
  updated_at?: string
  content?: string
}

const localReports: Artifact[] = [
  {
    slug: 'daily-cr-summary',
    name: 'Daily CR summary',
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
    description: 'Three new findings across two packages.',
    tags: ['report-inbox', 'agent:Security-Agent'],
    source: 'cron',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    content: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Security findings</h1><p>Three new findings across two packages.</p></body></html>',
  },
  {
    slug: 'weekly-cost-report',
    name: 'Weekly cost report',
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
    description: 'All production pipelines passed overnight.',
    tags: ['report-inbox', 'agent:Pipeline-Agent'],
    source: 'cron',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    content: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Pipeline health</h1><p>All production pipelines passed overnight.</p></body></html>',
  },
]

const remoteReports = [
  {
    key: 'remote:devspace:nightly-research',
    name: 'Nightly research digest',
    agent: 'Research Agent',
    source_name: 'DevSpace',
    description: 'Five papers summarized from the overnight run.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    html: '<!doctype html><html><body style="font-family:system-ui;padding:24px"><h1>Nightly research digest</h1><p>Five papers summarized from the overnight run.</p></body></html>',
  },
]

let state = { read: ['security-findings'], archived: [] as string[], deleted: [] as string[] }
let feeds = [{ id: 'devspace', name: 'DevSpace', url: 'https://example.com/manifest.json', has_token: false }]

export function useAppApi() {
  return {
    async get(path: string) {
      if (path.startsWith('/api/artifacts?')) {
        return { artifacts: localReports.map(({ content, ...report }) => report) }
      }
      if (path.startsWith('/api/artifacts/')) {
        const slug = decodeURIComponent(path.split('/').pop() || '')
        return localReports.find((report) => report.slug === slug)
      }
      if (path === '/apps/report-inbox/api/state') return state
      if (path === '/apps/report-inbox/api/remote-reports') return { reports: remoteReports, errors: [] }
      if (path === '/apps/report-inbox/api/config') return { feeds }
      throw new Error(`Unhandled GET ${path}`)
    },
    async request(path: string, init?: RequestInit) {
      if (path.startsWith('/api/artifacts/') && init?.method === 'DELETE') {
        const slug = decodeURIComponent(path.split('/').pop() || '')
        const index = localReports.findIndex((report) => report.slug === slug)
        if (index >= 0) localReports.splice(index, 1)
        return { ok: true }
      }
      if (path === '/apps/report-inbox/api/state' && init?.body) {
        const body = JSON.parse(String(init.body))
        const key = body.key || body.slug
        const read = new Set(state.read)
        const archived = new Set(state.archived)
        const deleted = new Set(state.deleted)
        if (body.action === 'read') read.add(key)
        if (body.action === 'unread') read.delete(key)
        if (body.action === 'archive') archived.add(key)
        if (body.action === 'unarchive') archived.delete(key)
        if (body.action === 'delete') deleted.add(key)
        if (body.action === 'restore') deleted.delete(key)
        if (body.action === 'forget') {
          read.delete(key)
          archived.delete(key)
          deleted.delete(key)
        }
        state = { read: [...read], archived: [...archived], deleted: [...deleted] }
        return state
      }
      if (path === '/apps/report-inbox/api/config' && init?.body) {
        const body = JSON.parse(String(init.body))
        if (body.action === 'add_feed') {
          const id = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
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
}