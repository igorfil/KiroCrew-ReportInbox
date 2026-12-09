import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  Artifact, InboxState, Report, Rule,
  agentOf, applyAction, describeFeed, dropDuplicates, firstSeries, friendlyError, groupReports, hiddenBy, isCrew, keepDatesTogether, normalizeState,
  runLabel, seriesKey, seriesTitle, toLocalReport, toRemoteReport, usesScripts,
} from './reports'

// Shared with tests/test_parity.py, so the page and the backend hide and group the same reports.
function fixture<T>(name: string): T {
  return JSON.parse(readFileSync(fileURLToPath(new URL(`../../tests/fixtures/${name}`, import.meta.url)), 'utf8'))
}
const SERIES_TITLES = fixture<Array<[string, string]>>('series_titles.json')
const AGENTS = fixture<Array<{ case: string; artifact: Partial<Artifact>; agent: string }>>('agents.json')

const EMPTY: InboxState = { read: [], archived: [], deleted: [], updated: [] }

function report(overrides: Partial<Report> = {}): Report {
  return { key: 'r1', source: 'local', sourceName: 'This crew', name: 'Daily summary', agent: 'bot', kind: 'html', tagged: false, ...overrides }
}

function rule(overrides: Partial<Rule> = {}): Rule {
  return { id: 'rule1', type: 'agent', value: 'bot', enabled: true, ...overrides }
}

describe('seriesTitle', () => {
  it.each(SERIES_TITLES)('turns %j into %j', (name, expected) => {
    expect(seriesTitle(name)).toBe(expected)
  })

  it('is lowercase and trimmed for any name', () => {
    fc.assert(fc.property(fc.string(), (name) => {
      const title = seriesTitle(name)
      expect(title).toBe(title.toLowerCase().trim())
    }))
  })

  it('is stable when applied twice', () => {
    fc.assert(fc.property(fc.string(), (name) => {
      expect(seriesTitle(seriesTitle(name))).toBe(seriesTitle(name))
    }))
  })
})

describe('seriesKey', () => {
  it('groups reports from one crew and agent whose titles differ only by date', () => {
    expect(seriesKey(report({ name: 'Daily summary Dec 8' }))).toBe(seriesKey(report({ name: 'Daily summary Dec 9' })))
  })

  it('separates the same title from two crews', () => {
    expect(seriesKey(report({ sourceName: 'Lab' }))).not.toBe(seriesKey(report()))
  })
})

describe('agentOf', () => {
  it.each(AGENTS)('names the agent for $case', ({ artifact, agent }) => {
    expect(agentOf({ slug: 's', name: 'n', ...artifact })).toBe(agent)
  })
})

describe('hiddenBy', () => {
  it('returns the matching rule', () => {
    expect(hiddenBy([rule()], report())).toEqual(rule())
  })

  it('ignores a disabled rule', () => {
    expect(hiddenBy([rule({ enabled: false })], report())).toBeNull()
  })

  it('matches a title rule against the series title', () => {
    expect(hiddenBy([rule({ type: 'title', value: 'daily summary' })], report({ name: 'Daily summary Dec 9' }))).not.toBeNull()
  })

  it('matches a crew rule against the source name', () => {
    expect(hiddenBy([rule({ type: 'crew', value: 'Lab' })], report({ sourceName: 'Lab' }))).not.toBeNull()
  })

  it('matches a kind rule against the artifact kind', () => {
    expect(hiddenBy([rule({ type: 'kind', value: 'dashboard' })], report({ kind: 'dashboard' }))).not.toBeNull()
  })

  it('needs an exact match', () => {
    expect(hiddenBy([rule({ value: 'bo' })], report())).toBeNull()
  })

  it('returns null with no rules', () => {
    expect(hiddenBy([], report())).toBeNull()
  })
})

describe('dropDuplicates', () => {
  it('keeps the first report with each content token', () => {
    const reports = [report({ key: 'new', contentToken: 't' }), report({ key: 'old', contentToken: 't' })]

    expect(dropDuplicates(reports).map((r) => r.key)).toEqual(['new'])
  })

  it('keeps every report that has no content token', () => {
    const reports = [report({ key: 'a' }), report({ key: 'b' })]

    expect(dropDuplicates(reports).map((r) => r.key)).toEqual(['a', 'b'])
  })

  it('returns an empty list for no reports', () => {
    expect(dropDuplicates([])).toEqual([])
  })
})

describe('applyAction', () => {
  it.each([
    ['read', EMPTY, { ...EMPTY, read: ['r1'] }],
    ['unread', { ...EMPTY, read: ['r1'] }, EMPTY],
    ['archive', EMPTY, { ...EMPTY, archived: ['r1'] }],
    ['unarchive', { ...EMPTY, archived: ['r1'] }, EMPTY],
    ['delete', { ...EMPTY, read: ['r1'], archived: ['r1'] }, { ...EMPTY, deleted: ['r1'] }],
    ['restore', { ...EMPTY, deleted: ['r1'] }, EMPTY],
    ['forget', { read: ['r1'], archived: ['r1'], deleted: ['r1'], updated: ['r1'] }, EMPTY],
    ['read', { ...EMPTY, updated: ['r1'] }, { ...EMPTY, read: ['r1'] }],
  ] as Array<[string, InboxState, InboxState]>)('%s turns %j into %j', (action, before, after) => {
    expect(applyAction(before, action, ['r1'])).toEqual(after)
  })

  it('leaves state unchanged for an unknown action', () => {
    expect(applyAction({ ...EMPTY, read: ['r1'] }, 'explode', ['r1'])).toEqual({ ...EMPTY, read: ['r1'] })
  })

  it('replaces earlier copies of the keys it marks read', () => {
    fc.assert(fc.property(fc.array(fc.string()), fc.array(fc.string()), (read, keys) => {
      const next = applyAction({ ...EMPTY, read }, 'read', keys)
      expect(next.read.filter((k) => keys.includes(k))).toEqual(keys)
    }))
  })

  it('forget removes every key from every list', () => {
    fc.assert(fc.property(fc.array(fc.string()), fc.array(fc.string()), (existing, keys) => {
      const state = { read: existing, archived: existing, deleted: existing, updated: existing }
      const next = applyAction(state, 'forget', keys)
      expect(Object.values(next).flat().filter((k) => keys.includes(k))).toEqual([])
    }))
  })
})

describe('normalizeState', () => {
  it('fills missing lists', () => {
    expect(normalizeState({ read: ['r1'] })).toEqual({ ...EMPTY, read: ['r1'] })
  })

  it('treats null as empty state', () => {
    expect(normalizeState(null)).toEqual(EMPTY)
  })

  it('replaces a list that is not an array', () => {
    expect(normalizeState({ read: 'r1' } as unknown as InboxState)).toEqual(EMPTY)
  })
})

describe('toLocalReport', () => {
  it('maps an artifact to a local report', () => {
    const artifact: Artifact = {
      slug: 'abc', name: 'Digest', kind: 'dashboard', tags: ['report-inbox', 'agent:bot'], source: 'cron', content_token: 't1',
    }

    expect(toLocalReport(artifact)).toEqual({
      key: 'abc', slug: 'abc', source: 'local', sourceName: 'This crew', name: 'Digest', agent: 'bot', run: 'cron',
      kind: 'dashboard', tagged: true, contentToken: 't1', description: undefined, tags: ['report-inbox', 'agent:bot'],
      created_at: undefined, updated_at: undefined, snippet: undefined,
    })
  })

  it('treats an artifact without a kind as HTML', () => {
    expect(toLocalReport({ slug: 'abc', name: 'Digest' }).kind).toBe('html')
  })
})

describe('toRemoteReport', () => {
  it('fills defaults for a sparse row', () => {
    const remote = toRemoteReport({ key: 'remote:lab:x', id: 'x', source_id: 'lab', name: '' })

    expect([remote.sourceName, remote.name, remote.agent, remote.kind, remote.tagged, remote.onThisCrew])
      .toEqual(['Remote feed', 'Untitled report', 'Remote agent', 'html', true, false])
  })

  it('keeps an explicit untagged flag', () => {
    expect(toRemoteReport({ key: 'k', id: 'x', source_id: 'lab', name: 'n', tagged: false }).tagged).toBe(false)
  })
})

describe('runLabel', () => {
  it.each([['cron', 'Scheduled'], ['Chat', 'Chat'], ['webhook', 'Webhook'], ['', ''], ['  ', '']])(
    'labels run %j as %j',
    (run, label) => {
      expect(runLabel(report({ run }))).toBe(label)
    },
  )

  it('shows nothing when the run is the same as the agent name', () => {
    expect(runLabel(report({ run: 'bot' }))).toBe('')
  })
})

describe('friendlyError', () => {
  it.each([
    ['Host key verification failed.', 'This computer doesn\'t trust lab yet. Run "ssh lab true" once in a terminal, then sync again.'],
    ['Permission denied (publickey).', 'lab didn\'t accept this computer\'s SSH key.'],
    ['ssh: Could not resolve hostname lab', 'Can\'t find lab. Check the host name.'],
    ['rsync exited 255: Connection timed out', 'lab didn\'t answer in time.'],
    ['something odd', 'Couldn\'t sync lab.'],
  ])('explains %j', (raw, message) => {
    expect(friendlyError(raw, { id: 'lab', name: 'Lab', host: 'lab' })).toBe(message)
  })

  it('names a URL feed by its host name', () => {
    expect(friendlyError('timed out', { id: 'f', name: 'Feed', url: 'https://r.example.com/feed.json' }))
      .toBe('r.example.com didn\'t answer in time.')
  })

  it('falls back to "the source" when the source is unknown', () => {
    expect(friendlyError('something odd', undefined)).toBe('Couldn\'t sync the source.')
  })
})

describe('describeFeed', () => {
  it.each([
    [{ id: 'a', name: 'A', folder: '/r' }, 'Folder on this computer · /r'],
    [{ id: 'a', name: 'A', folder: '/r', host: 'lab' }, 'Folder on lab · /r'],
    [{ id: 'a', name: 'A', host: 'lab' }, 'SSH crew · lab · artifact folder found automatically'],
    [{ id: 'a', name: 'A', host: 'lab', path: '/x' }, 'SSH crew · lab · /x'],
    [{ id: 'a', name: 'A', url: 'https://r', has_token: true }, 'https://r · token saved'],
  ])('describes %j', (feed, text) => {
    expect(describeFeed(feed)).toBe(text)
  })
})

describe('isCrew', () => {
  it.each([
    [{ id: 'a', name: 'A', host: 'lab' }, true],
    [{ id: 'a', name: 'A', host: 'lab', folder: '/r' }, false],
    [{ id: 'a', name: 'A', folder: '/r' }, false],
    [{ id: 'a', name: 'A', url: 'https://r' }, false],
  ])('%j is a crew: %s', (feed, expected) => {
    expect(isCrew(feed)).toBe(expected)
  })
})

describe('usesScripts', () => {
  it.each([['<script>x()</script>', true], ['<SCRIPT src="a.js">', true], ['<p>scripts</p>', false], ['<scripted>', false]])(
    '%j uses scripts: %s',
    (html, expected) => {
      expect(usesScripts(html)).toBe(expected)
    },
  )
})

describe('keepDatesTogether', () => {
  it('joins the parts of a date with non-breaking hyphens', () => {
    expect(keepDatesTogether('Report 2026-12-09')).toBe('Report 2026\u201112\u201109')
  })

  it('keeps hyphens between words', () => {
    expect(keepDatesTogether('follow-up')).toBe('follow-up')
  })
})

describe('groupReports', () => {
  const byAgent = (r: Report) => r.agent
  const keysOf = (groups: Array<{ key: string; items: Report[] }>) => groups.map((group) => [group.key, group.items.map((r) => r.key)])

  it('puts reports with the same key in one group', () => {
    const reports = [report({ key: 'a', agent: 'x' }), report({ key: 'b', agent: 'y', name: 'Other' }), report({ key: 'c', agent: 'x', name: 'Third' })]

    expect(keysOf(groupReports(reports, byAgent))).toEqual([['x', ['a', 'c']], ['y', ['b']]])
  })

  it('orders groups by their newest report', () => {
    const reports = [
      report({ key: 'old', agent: 'x', updated_at: '2026-12-01T00:00:00Z' }),
      report({ key: 'new', agent: 'y', updated_at: '2026-12-09T00:00:00Z' }),
    ]

    expect(groupReports(reports, byAgent).map((group) => group.key)).toEqual(['y', 'x'])
  })

  it('puts the first group ahead of newer ones', () => {
    const reports = [
      report({ key: 'remote', sourceName: 'Lab', updated_at: '2026-12-09T00:00:00Z' }),
      report({ key: 'local', sourceName: 'This crew', updated_at: '2026-12-01T00:00:00Z' }),
    ]

    expect(groupReports(reports, (r) => r.sourceName, { first: 'This crew' }).map((group) => group.key)).toEqual(['This crew', 'Lab'])
  })

  it('keeps a series under its first report when grouping by series', () => {
    const reports = [report({ key: 'today', updated_at: '2026-12-09T10:00:00Z' }), report({ key: 'yesterday', updated_at: '2026-12-08T10:00:00Z' })]
    const byDay = (r: Report) => (r.updated_at || '').slice(0, 10)

    expect(keysOf(groupReports(reports, byDay, { bySeries: true }))).toEqual([['2026-12-09', ['today', 'yesterday']]])
  })

  it('splits a series across groups when not grouping by series', () => {
    const reports = [report({ key: 'today', updated_at: '2026-12-09T10:00:00Z' }), report({ key: 'yesterday', updated_at: '2026-12-08T10:00:00Z' })]
    const byDay = (r: Report) => (r.updated_at || '').slice(0, 10)

    expect(keysOf(groupReports(reports, byDay))).toEqual([['2026-12-09', ['today']], ['2026-12-08', ['yesterday']]])
  })

  it('returns no groups for no reports', () => {
    expect(groupReports([], byAgent)).toEqual([])
  })
})

describe('firstSeries', () => {
  it('keeps every version of the first series', () => {
    const reports = [report({ key: 'a1', name: 'A' }), report({ key: 'a2', name: 'A' }), report({ key: 'b1', name: 'B' })]

    expect(firstSeries(reports, 1).map((r) => r.key)).toEqual(['a1', 'a2'])
  })

  it('returns every report when there are fewer series than the count', () => {
    const reports = [report({ key: 'a', name: 'A' }), report({ key: 'b', name: 'B' })]

    expect(firstSeries(reports, 5).map((r) => r.key)).toEqual(['a', 'b'])
  })
})
