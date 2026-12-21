export type Sector = 'public' | 'private'
export interface Job {
  id: string
  sector: Sector
  company: string
  logo?: string
  title: string
  original?: string
  checkedOn?: string
  region: string
  contract: string
  career: string
  start?: string
  close?: string
  time?: string
  rolling?: boolean
  tags: string[]
  url?: string
  evidence?: [string, string][]
  work?: string
  required?: string
  preferred?: string
  review?: string
  schedule: [string, string][]
  exam?: string
  docs: string[]
  steps: string[]
  custom?: boolean
  archived?: boolean
}
export type Tracking = {
  saved?: boolean
  applied?: string
  done?: string[]
  note?: string
}
export type Page = 'all' | 'saved' | 'applied'
export type Filter = {
  sector: Sector | 'all'
  text: string
  urgent: boolean
  region: string
  contract: string
  hideApplied: boolean
  closed: boolean
  sort: 'soon' | 'late' | 'company'
}
export const defaults: Filter = {
  sector: 'all',
  text: '',
  urgent: false,
  region: '',
  contract: '',
  hideApplied: false,
  closed: false,
  sort: 'soon',
}
export const kstDate = (now: number) =>
  new Date(now + 9 * 3600000).toISOString().slice(0, 10)
const day = (d: string) => Date.parse(d + 'T00:00:00+09:00')
export function closing(job: Job, now: number) {
  if (job.archived)
    return {
      diff: Infinity,
      expired: true,
      urgent: false,
      rank: Infinity,
      label: '게시 종료',
      pending: false,
    }
  const pending = !!job.start && now < Date.parse(job.start + '+09:00')
  if (!job.close)
    return {
      diff: Infinity,
      expired: false,
      urgent: false,
      rank: Infinity,
      label: job.rolling ? '상시채용' : '마감일 미정',
      pending,
    }
  const diff = (day(job.close) - day(kstDate(now))) / 86400000
  // Date-only listings keep their precision. Never display an assumed closing time.
  const rank = job.time
    ? Date.parse(job.close + 'T' + job.time + ':00+09:00')
    : day(job.close) + 86400000 - 1
  const expired = job.time ? now >= rank : diff < 0
  return {
    diff,
    expired,
    rank,
    pending,
    urgent: !expired && diff <= 3,
    label: expired ? '마감' : diff === 0 ? 'D-Day' : 'D-' + diff,
  }
}
export function shortDate(date: string) {
  return (
    date.slice(5).replace('-', '.') +
    ' (' +
    '일월화수목금토'[new Date(date + 'T00:00Z').getUTCDay()] +
    ')'
  )
}
export function getResults(
  all: Job[],
  marks: Record<string, Tracking>,
  now: number,
  page: Page,
  f: Filter,
) {
  const words = f.text.trim().toLowerCase().split(/\s+/)
  return all
    .filter((j) => {
      const mark = marks[j.id]
      const status = closing(j, now)
      if (
        (page === 'saved' && !mark?.saved) ||
        (page === 'applied' && !mark?.applied)
      )
        return false
      if (page === 'all' && status.expired && !f.closed) return false
      if (
        (f.sector !== 'all' && j.sector !== f.sector) ||
        (f.urgent && !status.urgent) ||
        (f.hideApplied && mark?.applied)
      )
        return false
      if (
        (f.region && j.region.split(' ')[0] !== f.region) ||
        (f.contract && j.contract !== f.contract)
      )
        return false
      const content = [
        j.company,
        j.title,
        j.original,
        j.region,
        j.career,
        j.contract,
        j.work,
        ...j.tags,
      ]
        .join(' ')
        .toLowerCase()
      return words.every((w) => content.includes(w))
    })
    .sort((a, b) => {
      const ca = closing(a, now),
        cb = closing(b, now)
      if (ca.expired !== cb.expired)
        return Number(ca.expired) - Number(cb.expired)
      if (f.sort === 'company') return a.company.localeCompare(b.company, 'ko')
      if (ca.rank === cb.rank) return 0
      if (!a.close || !b.close) return a.close ? -1 : 1
      return (f.sort === 'late' || ca.expired ? -1 : 1) * (ca.rank - cb.rank)
    })
}
export function httpUrl(value: string) {
  try {
    const u = new URL(value)
    return ['https:', 'http:'].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : ''
  } catch {
    return ''
  }
}
export function toggleItem(values: string[], item: string) {
  return values.includes(item)
    ? values.filter((v) => v !== item)
    : [...values, item]
}

export function completedItems(job: Job, mark: Tracking) {
  const keys = new Set([
    ...job.docs.map((doc) => 'doc|' + doc),
    ...job.steps.map((step) => 'tip|' + step),
  ])
  return (mark.done ?? []).filter((item) => keys.has(item))
}
