import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCatalog } from '../src/catalog.ts'
import { publicJobs } from '../src/publicJobs.ts'
import { privateJobs } from '../src/privateJobs.ts'

const seed = [...publicJobs, ...privateJobs].map((job) => ({
  ...job,
  checkedOn: '2026-12-21',
}))
const row = {
  id: 'example-1_it',
  sector: 'public',
  company: '기관',
  title: '전산직',
  region: '서울',
  contract: '정규직',
  career: '신입 가능',
  url: 'https://example.org',
  checkedOn: '2028-02-29',
}
const read = (changes) => parseCatalog([{ ...row, ...changes }])[0]

test('예시 공고, 원문 URL과 정상적인 빈 목록을 보존한다', () => {
  assert.deepEqual(parseCatalog(JSON.parse(JSON.stringify(seed))), seed)
  assert.equal(read({}).url, row.url)
  assert.deepEqual(parseCatalog([]), [])
})

test('선택 필드의 null은 비우고 사용자 기록은 가져오지 않는다', () => {
  const job = read({
    tags: null,
    docs: null,
    steps: null,
    schedule: null,
    evidence: null,
    rolling: null,
    start: null,
    close: null,
    time: null,
    work: null,
    saved: true,
    applied: '2026-12-21',
    note: '원격 메모',
  })
  assert.deepEqual(job, { ...row, tags: [], docs: [], steps: [], schedule: [] })
  assert.deepEqual(read({ docs: ['서류', '서류'] }).docs, ['서류'])
  assert.equal(read({ rolling: false }).rolling, false)
})

test('목록 일부가 손상되거나 ID가 중복되면 전체를 거부한다', () => {
  for (const value of [
    null,
    {},
    '[]',
    [null],
    [[]],
    [row, {}],
    [row, { ...row }],
  ]) {
    assert.throws(() => parseCatalog(value), TypeError)
  }
  for (const field of Object.keys(row)) {
    for (const value of [undefined, null, '   ', 7]) {
      assert.throws(() => read({ [field]: value }), TypeError, field)
    }
  }
})

test('ID와 로고 키를 검증하고 직접 추가한 공고는 허용하지 않는다', () => {
  assert.equal(read({ id: 'a'.repeat(120) }).id.length, 120)
  for (const id of [
    'a'.repeat(121),
    '1a',
    'X',
    'a b',
    'a.b',
    '__proto__',
    'constructor',
    'prototype',
  ]) {
    assert.throws(() => read({ id }), TypeError)
  }
  for (const changes of [
    { custom: true },
    { logo: 'constructor' },
    { sector: 'unknown' },
    { rolling: 'false' },
  ]) {
    assert.throws(() => read(changes), TypeError)
  }
})

test('원문과 보완 출처에 유효한 HTTP(S) 링크만 허용한다', () => {
  for (const url of [
    'javascript:alert(1)',
    '//example.org',
    'https:example.org',
    'https://u:p@example.org',
    'https://',
  ]) {
    assert.throws(() => read({ url }), TypeError)
    assert.throws(() => read({ evidence: [['출처', url]] }), TypeError)
  }
})

test('일정, 태그, 증빙 링크와 체크리스트의 자료형을 검증한다', () => {
  for (const changes of [
    { schedule: ['접수'] },
    { schedule: [['접수', '마감', '추가']] },
    { evidence: [[{}, row.url]] },
    { tags: 'IT' },
    { docs: [{}] },
    { steps: [null] },
    { exam: [] },
    { required: false },
  ])
    assert.throws(() => read(changes), TypeError)
})

test('실제 달력 날짜와 한국 시각을 검증하고 미기재 마감 시각은 추정하지 않는다', () => {
  const close = '2028-02-29'
  assert.equal(read({ close, start: close + 'T23:59:59' }).time, undefined)
  assert.equal(read({ close, time: '00:00' }).time, '00:00')
  for (const changes of [
    { checkedOn: '2026-02-29' },
    { close: '2026-04-31' },
    { close: '2026-2-01' },
    { close, rolling: true },
    { time: '08:00' },
    { close, time: '24:00' },
    { close, time: '12:60' },
    { close, start: '2028-02-30T00:00:00' },
    { close, start: close + 'T09:00:00Z' },
    { close, start: close + 'T09:00:00+09:00' },
    { close, start: close + 'T24:00:00' },
    { close, start: '2028-03-01T00:00:00' },
    { close, time: '09:00', start: close + 'T09:00:01' },
  ])
    assert.throws(() => read(changes), TypeError)
})
