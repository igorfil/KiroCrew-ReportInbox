export type Artifact = {
  slug: string
  name: string
  description?: string
  tags?: string[]
  kind?: string
  source?: string
  session_title?: string
  session_key?: string
  created_at?: string
  updated_at?: string
  snippet?: string
  content?: string
  content_token?: string
}

export type Report = {
  key: string
  slug?: string
  source: 'local' | 'remote'
  sourceName: string
  name: string
  agent: string
  run?: string
  kind: string
  tagged: boolean
  contentToken?: string
  description?: string
  tags?: string[]
  created_at?: string
  updated_at?: string
  snippet?: string
  remoteSource?: string
  remoteId?: string
  // A loose file from a workspace or folder on this computer: served by the backend but not remote.
  onThisCrew?: boolean
  folderKey?: string
}

export type InboxState = { read: string[]; archived: string[]; deleted: string[]; updated: string[] }

export type Feed = {
  id: string; name: string; url?: string; host?: string; path?: string; folder?: string; has_token?: boolean
  // SSH crews only: whether the crew's artifact library is one of the sources.
  artifacts?: boolean
  // SSH crews only: the Kiro Crew remote crew (GET /api/instances id) this source follows.
  instance?: string
}

export type RuleType = 'agent' | 'title' | 'crew' | 'kind'
export type Rule = { id: string; type: RuleType; value: string; enabled: boolean }

export type RemoteReportRow = {
  key: string
  id: string
  source_id: string
  name: string
  agent?: string
  run?: string
  kind?: string
  tagged?: boolean
  this_crew?: boolean
  folder_key?: string
  content_token?: string
  source_name?: string
  description?: string
  summary?: string
  created_at?: string
  updated_at?: string
}

export const INBOX_TAG = 'report-inbox'

// Must match _TITLE_NOISE in backend/server.py: both sides decide which reports a title rule hides.
// Python's \s under re.ASCII is only these characters; JS \s also matches Unicode spaces.
const SPACE = '[ \\t\\n\\r\\f\\v]'
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'
const ORD = '(?:st|nd|rd|th)?'
const TITLE_NOISE = [
  new RegExp(`\\b${MONTH}${SPACE}*\\d{1,2}${ORD}(?:${SPACE}*[-–—]${SPACE}*(?:${MONTH}${SPACE}*)?\\d{1,2}${ORD})?(?:,?${SPACE}*\\d{4})?`, 'gi'),
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g,
  /\d+/g,
]

export function seriesTitle(name: string): string {
  const title = TITLE_NOISE.reduce((text, pattern) => text.replace(pattern, ' '), name.toLowerCase())
  return title.replace(/[\W_]+/g, ' ').trim() || name.trim().toLowerCase()
}

export function seriesKey(report: Report): string {
  return `${report.sourceName}|${report.agent}|${seriesTitle(report.name)}`
}

export function ruleValueOf(report: Report, type: RuleType): string {
  if (type === 'agent') return report.agent
  if (type === 'crew') return report.sourceName
  if (type === 'kind') return report.kind
  return seriesTitle(report.name)
}

export function hiddenBy(rules: Rule[], report: Report): Rule | null {
  return rules.find((rule) => rule.enabled && ruleValueOf(report, rule.type) === rule.value) || null
}

// Lower-case start so it reads inside a sentence; capitalize() it when it stands alone.
export function describeRule(rule: Rule): string {
  if (rule.type === 'agent') return `reports from the agent ${rule.value}`
  if (rule.type === 'crew') return `everything from ${rule.value}`
  if (rule.type === 'kind') return `all ${rule.value} artifacts`
  return `reports titled like "${rule.value}"`
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Kiro Crew's label for a chat whose tab is closed. It names no agent, so never use it as one.
const DELETED_SESSION = '(deleted session)'
// Tags that describe a report's cadence or purpose rather than who wrote it.
const GENERIC_TAGS = new Set([INBOX_TAG, 'goal-report', 'report', 'reports', 'weekly', 'daily', 'monthly', 'dashboard', 'summary'])

// Mirrors _agent_of() in backend/server.py, so local and remote reports name agents the same way.
export function agentOf(artifact: Artifact): string {
  const tags = artifact.tags || []
  const tagged = tags.find((t) => t.startsWith('agent:') && t.length > 'agent:'.length)?.slice('agent:'.length)
  const member = /member-([a-z0-9][a-z0-9-]*[a-z0-9])/i.exec((artifact.session_key || '').trim().slice(0, 200))?.[1]
  const sessionTitle = (artifact.session_title || '').trim().slice(0, 120)
  const title = sessionTitle !== DELETED_SESSION ? sessionTitle : ''
  const topic = tags.find((t) => !GENERIC_TAGS.has(t) && !t.includes(':'))
  return (tagged || member || title || topic || 'Unknown agent').slice(0, 120)
}

export function toLocalReport(artifact: Artifact): Report {
  return {
    key: artifact.slug,
    slug: artifact.slug,
    source: 'local',
    sourceName: 'This crew',
    name: artifact.name,
    agent: agentOf(artifact),
    run: artifact.source,
    kind: artifact.kind || 'html',
    tagged: (artifact.tags || []).includes(INBOX_TAG),
    contentToken: artifact.content_token,
    description: artifact.description,
    tags: artifact.tags,
    created_at: artifact.created_at,
    updated_at: artifact.updated_at,
    snippet: artifact.snippet,
  }
}

export function toRemoteReport(report: RemoteReportRow): Report {
  return {
    key: String(report.key),
    source: 'remote',
    sourceName: String(report.source_name || 'Remote feed'),
    name: String(report.name || 'Untitled report'),
    agent: String(report.agent || 'Remote agent'),
    run: report.run,
    kind: String(report.kind || 'html'),
    tagged: report.tagged !== false,
    contentToken: report.content_token || undefined,
    description: report.description,
    snippet: report.summary,
    created_at: report.created_at,
    updated_at: report.updated_at,
    remoteSource: String(report.source_id || ''),
    remoteId: String(report.id || ''),
    onThisCrew: report.this_crew === true,
    folderKey: report.folder_key,
  }
}

// Saving the same content twice (or in two crews) shouldn't show two cards; keep the newest copy.
export function dropDuplicates(reports: Report[]): Report[] {
  const seen = new Set<string>()
  return reports.filter((report) => {
    if (!report.contentToken) return true
    if (seen.has(report.contentToken)) return false
    seen.add(report.contentToken)
    return true
  })
}

const RUN_LABELS: Record<string, string> = {
  cron: 'Scheduled',
  schedule: 'Scheduled',
  scheduled: 'Scheduled',
  chat: 'Chat',
  session: 'Chat',
}

export function runLabel(report: Report): string {
  const run = report.run?.trim()
  // Without an agent: tag the agent name falls back to the source, so showing it again adds nothing.
  if (!run || run === report.agent) return ''
  return RUN_LABELS[run.toLowerCase()] || run.charAt(0).toUpperCase() + run.slice(1)
}

export function dateOf(report: Report): Date | null {
  const value = report.updated_at || report.created_at
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// Non-breaking hyphens stop titles like "Report 2026-12-09" from wrapping mid-date.
export function keepDatesTogether(text: string): string {
  return text.replace(/(\d)-(?=\d)/g, '$1\u2011')
}

export type ReportGroup = { key: string; items: Report[] }

// Newest group first, with `first` ahead of all. With `bySeries`, a report joins the group of the first report
// in its series, so a card's earlier versions stay under it even when they fall on another day.
export function groupReports(
  reports: Report[],
  keyOf: (report: Report) => string,
  options: { first?: string; bySeries?: boolean } = {},
): ReportGroup[] {
  const anchors = new Map<string, string>()
  const groups = new Map<string, Report[]>()
  reports.forEach((report) => {
    const series = seriesKey(report)
    const anchor = options.bySeries ? anchors.get(series) : undefined
    const key = anchor ?? keyOf(report)
    if (!anchors.has(series)) anchors.set(series, key)
    groups.set(key, [...(groups.get(key) || []), report])
  })
  const newest = (items: Report[]) => items.reduce((latest, report) => Math.max(latest, dateOf(report)?.getTime() || 0), 0)
  return Array.from(groups, ([key, items]) => ({ key, items }))
    .sort((a, b) => Number(b.key === options.first) - Number(a.key === options.first) || newest(b.items) - newest(a.items))
}

// Reports from the first `count` series, keeping every expanded version of each. Expects a series' reports next to each other.
export function firstSeries(reports: Report[], count: number): Report[] {
  const seen = new Set<string>()
  return reports.filter((report) => {
    seen.add(seriesKey(report))
    return seen.size <= count
  })
}

export function normalizeState(value: Partial<InboxState> | null | undefined): InboxState {
  return {
    read: Array.isArray(value?.read) ? value.read : [],
    archived: Array.isArray(value?.archived) ? value.archived : [],
    deleted: Array.isArray(value?.deleted) ? value.deleted : [],
    updated: Array.isArray(value?.updated) ? value.updated : [],
  }
}

export function applyAction(state: InboxState, action: string, keys: string[]): InboxState {
  const drop = new Set(keys)
  const without = (list: string[]) => list.filter((k) => !drop.has(k))
  const including = (list: string[]) => [...without(list), ...keys]
  switch (action) {
    case 'read': return { ...state, read: including(state.read), updated: without(state.updated) }
    case 'unread': return { ...state, read: without(state.read) }
    case 'archive': return { ...state, archived: including(state.archived) }
    case 'unarchive': return { ...state, archived: without(state.archived) }
    case 'delete': return { ...state, deleted: including(state.deleted), read: without(state.read), archived: without(state.archived) }
    case 'restore': return { ...state, deleted: without(state.deleted) }
    case 'forget': return { read: without(state.read), archived: without(state.archived), deleted: without(state.deleted), updated: without(state.updated) }
    default: return state
  }
}

export function sourceLabel(feed: Feed | undefined): string {
  if (!feed) return 'the source'
  if (feed.host) return feed.host
  if (feed.folder) return feed.folder
  try { return new URL(feed.url || '').hostname } catch { return feed.name }
}

const ERROR_RULES: Array<[RegExp, (where: string) => string]> = [
  [/folder not found/i, (where) => `The folder ${where} doesn't exist anymore.`],
  [/host key verification failed|no .* host key is known/i, (where) => `This computer doesn't trust ${where} yet. Run "ssh ${where} true" once in a terminal, then sync again.`],
  [/permission denied \(publickey/i, (where) => `${where} didn't accept this computer's SSH key.`],
  [/could not resolve|name or service not known|nodename nor servname|no address associated/i, (where) => `Can't find ${where}. Check the host name.`],
  [/connection refused|no route to host|network is unreachable|errno 61|errno 111/i, (where) => `Can't reach ${where}. Check that it's online.`],
  [/timed out|timeout/i, (where) => `${where} didn't answer in time.`],
  [/rsync is not installed/i, () => 'rsync isn\'t installed on this computer.'],
  [/artifact folder|artifacts folder/i, (where) => `Couldn't find Kiro Crew's artifact folder on ${where}. Set the folder for this source.`],
  [/http error 40[13]/i, () => 'The feed refused access. Check the token.'],
  [/http error 404/i, () => 'The feed URL was not found.'],
  [/feed is too large/i, () => 'The feed is larger than 8 MB.'],
  [/feed has no reports list|expecting value|json/i, () => 'The feed isn\'t in the expected format.'],
]

export function friendlyError(raw: string, feed: Feed | undefined): string {
  const where = sourceLabel(feed)
  const rule = ERROR_RULES.find(([pattern]) => pattern.test(raw))
  return rule ? rule[1](where) : `Couldn't sync ${where}.`
}

export function usesScripts(html: string): boolean {
  return /<script\b/i.test(html)
}

// An SSH crew: its artifact library and workspace folders. A folder on an SSH host is a source on that crew, not a crew.
export function isCrew(feed: Feed): boolean {
  return Boolean(feed.host) && !feed.folder
}

export function describeFeed(feed: Feed): string {
  if (feed.folder) return feed.host ? `Folder on ${feed.host} · ${feed.folder}` : `Folder on this computer · ${feed.folder}`
  if (feed.host) return `SSH crew · ${feed.host} · ${feed.path || 'artifact folder found automatically'}`
  return `${feed.url} · ${feed.has_token ? 'token saved' : 'no token'}`
}

export function crewHue(name: string): number {
  return Array.from(name).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 7)
}
