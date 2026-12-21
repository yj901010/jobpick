import { parseCatalog } from './catalog.ts'
import type { Job, Tracking } from './model.ts'

export type Catalog = { jobs: Job[]; archived: Job[] }
export type Connection = { url: string; key: string }

// Only read the public view. No cookies, local records, searches or filters are sent.
export async function fetchJobs({ url, key }: Connection, signal: AbortSignal) {
  if (!key.startsWith('sb_publishable_'))
    throw new Error('Invalid publishable key')
  const endpoint = new URL('/rest/v1/jobpick_jobs', url)
  endpoint.searchParams.set('select', '*')
  endpoint.searchParams.set('order', 'id.asc')
  const rows: unknown[] = []
  const pageSize = 200
  while (true) {
    endpoint.searchParams.set('limit', String(pageSize))
    endpoint.searchParams.set('offset', String(rows.length))
    const response = await fetch(endpoint, {
      headers: { apikey: key },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      signal,
    })
    if (!response.ok) throw new Error('Catalog request failed')
    const page = await response.json()
    if (!Array.isArray(page)) throw new TypeError('Invalid catalog')
    rows.push(...page)
    if (page.length < pageSize) return parseCatalog(rows)
  }
}

// Keep marked, withdrawn jobs available as local history. Do not count them as open.
export function replaceCatalog(
  previous: Catalog,
  jobs: Job[],
  marks: Record<string, Tracking>,
): Catalog {
  const current = new Set(jobs.map((j) => j.id))
  const archived = [...previous.jobs, ...previous.archived].filter(({ id }) => {
    const mark = marks[id]
    return (
      !current.has(id) &&
      (mark?.applied || mark?.saved || mark?.note || mark?.done?.length)
    )
  })
  return { jobs, archived }
}
