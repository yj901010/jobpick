import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchJobs, replaceCatalog } from '../src/feed.ts'
import { publicJobs } from '../src/publicJobs.ts'
import { completedItems, closing, defaults, getResults } from '../src/model.ts'

const config = { url: 'https://example.org', key: 'sb_publishable_test' }
const signal = new AbortController().signal
const job = { ...publicJobs[0], checkedOn: '2026-12-21' }

test('공개 뷰에서 쿠키나 개인 기록 없이 여러 페이지를 읽는다', async (t) => {
  const offsets = []
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url.pathname, '/rest/v1/jobpick_jobs')
    assert.equal(opts.credentials, 'omit')
    assert.equal(opts.referrerPolicy, 'no-referrer')
    assert.deepEqual(opts.headers, { apikey: config.key })
    assert.equal(opts.body, undefined)
    assert.equal(opts.method ?? 'GET', 'GET')
    const offset = Number(url.searchParams.get('offset'))
    offsets.push(offset)
    return Response.json(
      Array.from({ length: offset === 0 ? 200 : 1 }, (_, i) => ({
        ...job,
        id: 'post-' + (offset + i),
      })),
    )
  })
  const jobs = await fetchJobs(config, signal)
  assert.equal(jobs.length, 201)
  assert.deepEqual(offsets, [0, 200])
})

test('조회 오류나 잘못된 응답은 빈 목록과 구분한다', async (t) => {
  const request = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 503 }),
  )
  await assert.rejects(fetchJobs(config, signal))
  request.mock.mockImplementation(async () => Response.json([{}]))
  await assert.rejects(fetchJobs(config, signal))
  request.mock.mockImplementation(async () => Response.json([]))
  assert.deepEqual(await fetchJobs(config, signal), [])
  await assert.rejects(fetchJobs({ ...config, key: 'wrong' }, signal))
})

test('게시 종료 후에도 관심·지원 내역을 보존하고 다시 게시되면 최신 항목만 남긴다', () => {
  const marks = { [job.id]: { applied: '2026-12-21', saved: true } }
  const now = Date.parse('2026-12-21T00:00:00+09:00')
  const history = replaceCatalog(
    { jobs: [job, publicJobs[1]], archived: [] },
    [],
    marks,
  )
  assert.deepEqual(history.archived, [job])
  const archived = [{ ...job, archived: true }]
  assert.equal(closing(archived[0], now).expired, true)
  assert.deepEqual(getResults(archived, marks, now, 'all', defaults), [])
  assert.deepEqual(
    getResults(archived, marks, now, 'applied', defaults),
    archived,
  )
  assert.deepEqual(
    getResults(archived, marks, now, 'saved', defaults),
    archived,
  )
  const updated = { ...job, title: '수정 공고' }
  assert.deepEqual(replaceCatalog(history, [updated], marks), {
    jobs: [updated],
    archived: [],
  })
})

test('서류가 변경되면 현재 공고에 남은 준비 항목만 집계한다', () => {
  const done = ['doc|이전 서류', 'tip|준비', 'doc|필수']
  assert.deepEqual(
    completedItems({ ...job, docs: ['필수'], steps: ['준비'] }, { done }),
    done.slice(1),
  )
})
