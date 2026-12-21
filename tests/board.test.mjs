import test from 'node:test'
import assert from 'node:assert/strict'
import {
  closing,
  getResults,
  defaults,
  httpUrl,
  kstDate,
} from '../src/model.ts'
import { publicJobs } from '../src/publicJobs.ts'
import { privateJobs } from '../src/privateJobs.ts'
const all = [...publicJobs, ...privateJobs]
const t = Date.parse('2026-12-21T09:15:00+09:00')
const filter = (opts = {}, flags = {}, page = 'all', now = t) =>
  getResults(all, flags, now, page, { ...defaults, ...opts })
test('한국 날짜와 분 단위 마감 경계', () => {
  const end = Date.parse('2026-12-23T18:00:00+09:00')
  assert.equal(closing(publicJobs[0], end - 1).label, 'D-Day')
  assert.equal(closing(publicJobs[0], end).expired, true)
  assert.equal(kstDate(Date.parse('2026-12-22T15:00Z')), '2026-12-23')
  assert.equal(closing({ close: '2026-12-23' }, end).expired, false)
  assert.equal(
    closing({ close: '2026-12-23' }, Date.parse('2026-12-23T15:00Z')).expired,
    true,
  )
  assert.equal(closing(publicJobs[2], t).pending, true)
  assert.equal(
    closing(publicJobs[2], Date.parse('2026-12-22T00:00Z')).pending,
    false,
  )
})
test('마감순, 지역과 분야별 검색 및 상시 채용', () => {
  assert.deepEqual(
    filter().map((j) => closing(j, t).diff),
    [2, 3, 3, 6, 6, 7, 7, 10, 13, Infinity],
  )
  assert.equal(filter({ sort: 'late' }).at(-1).rolling, true)
  assert.equal(filter({ sector: 'private' }).length, 4)
  assert.equal(filter({ sector: 'public' }).length, 6)
  assert.equal(filter({ text: '당근 react', region: '서울' })[0].logo, 'carrot')
  assert.equal(filter({ urgent: true }).length, 3)
})
test('마감해도 지원 내역과 관심 기록은 유지', () => {
  const job = publicJobs[0]
  const flags = { [job.id]: { saved: true, applied: '2026-12-21' } }
  const next = Date.parse('2027-01-10')
  assert.equal(filter({}, flags, 'applied', next)[0].id, job.id)
  assert.equal(filter({}, flags, 'saved', next)[0].id, job.id)
  assert.equal(filter({}, flags, 'all', next).length, 1)
  assert.equal(filter({ hideApplied: true }, flags).length, 9)
})
test('출처와 직무별 데이터 형식, 중복 확인', () => {
  assert.equal(new Set(all.map((x) => x.id)).size, all.length)
  for (const item of all) {
    assert.ok(
      item.schedule.length &&
        item.docs.length &&
        item.steps.length &&
        item.exam &&
        item.review,
    )
    assert.ok(httpUrl(item.url))
    for (const [, link] of item.evidence || []) assert.ok(httpUrl(link))
  }
  assert.equal(httpUrl('javascript:alert(1)'), '')
  assert.equal(httpUrl('https://foo:bar@example.com'), '')
})
