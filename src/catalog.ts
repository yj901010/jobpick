import { httpUrl, type Job } from './model.ts'

function invalid(field: string): never {
  throw new TypeError('공고 데이터 형식 오류 (' + field + ')')
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) invalid(field)
  return value
}

function key(value: unknown, field: string) {
  const name = text(value, field)
  if (
    !/^[a-z][a-z0-9_-]{0,119}$/.test(name) ||
    name === 'prototype' ||
    name in Object.prototype
  )
    invalid(field)
  return name
}

function link(value: unknown) {
  const url = text(value, 'url')
  if (!/^https?:\/\/[^/]/i.test(url) || /[\\\s]/.test(url) || !httpUrl(url))
    invalid('url')
  return url
}

function date(value: unknown, field: string) {
  const day = text(value, field)
  const timestamp = Date.parse(day + 'T00:00:00Z')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    day.startsWith('0000') ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== day
  )
    invalid(field)
  return day
}

function list(value: unknown, field: string): unknown[] {
  if (value == null) return []
  if (!Array.isArray(value)) invalid(field)
  return value
}

function strings(value: unknown, field: string) {
  const items = Array.from(list(value, field), (item) => text(item, field))
  return [...new Set(items)]
}

function pairs(
  value: unknown,
  field: 'schedule' | 'evidence',
): [string, string][] {
  return Array.from(list(value, field), (item): [string, string] => {
    if (!Array.isArray(item) || item.length !== 2) invalid(field)
    return [
      text(item[0], field),
      field === 'evidence' ? link(item[1]) : text(item[1], field),
    ]
  })
}

function parseJob(value: unknown): Job {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    invalid('row')
  const row = value as Record<string, unknown>
  if ('custom' in row) invalid('custom')
  if (row.sector !== 'public' && row.sector !== 'private') invalid('sector')

  // Copy only catalog fields. User-owned tracking data never comes from the feed.
  const job: Job = {
    id: key(row.id, 'id'),
    sector: row.sector,
    company: text(row.company, 'company'),
    title: text(row.title, 'title'),
    region: text(row.region, 'region'),
    contract: text(row.contract, 'contract'),
    career: text(row.career, 'career'),
    url: link(row.url),
    checkedOn: date(row.checkedOn, 'checkedOn'),
    tags: strings(row.tags, 'tags'),
    docs: strings(row.docs, 'docs'),
    steps: strings(row.steps, 'steps'),
    schedule: pairs(row.schedule, 'schedule'),
  }
  if (row.evidence != null) job.evidence = pairs(row.evidence, 'evidence')
  if (row.logo != null) job.logo = key(row.logo, 'logo')
  for (const field of [
    'original',
    'work',
    'required',
    'preferred',
    'review',
    'exam',
  ] as const) {
    if (row[field] != null) job[field] = text(row[field], field)
  }
  if (row.rolling != null) {
    if (typeof row.rolling !== 'boolean') invalid('rolling')
    job.rolling = row.rolling
  }
  if (row.close != null) {
    if (job.rolling) invalid('close')
    job.close = date(row.close, 'close')
  }
  if (row.time != null) {
    const time = text(row.time, 'time')
    if (!job.close || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) invalid('time')
    job.time = time
  }
  if (row.start != null) {
    const start = text(row.start, 'start')
    if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(start))
      invalid('start')
    date(start.slice(0, 10), 'start')
    // Both values are local KST. A date-only close has no published cutoff time.
    if (
      job.close &&
      (start.slice(0, 10) > job.close ||
        (job.time && start >= job.close + 'T' + job.time + ':00'))
    )
      invalid('start')
    job.start = start
  }
  return job
}

export function parseCatalog(value: unknown): Job[] {
  if (!Array.isArray(value)) invalid('catalog')
  const ids = new Set<string>()
  return Array.from(value, (row) => {
    const job = parseJob(row)
    if (ids.has(job.id)) invalid('duplicate id')
    ids.add(job.id)
    return job
  })
}
