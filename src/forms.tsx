import { useState, type FormEvent } from 'react'
import { Modal } from './ui'
import { httpUrl, shortDate, type Job, type Filter, type Sector } from './model'

export function FilterPanel({
  initial,
  all,
  apply,
  close,
  main,
}: {
  initial: Filter
  all: Job[]
  apply: (f: Filter) => void
  close: () => void
  main: boolean
}) {
  const [f, set] = useState(initial)
  function options(field: 'region' | 'contract', items: string[]) {
    return (
      <div className="choices">
        {['', ...new Set(items.filter(Boolean))].map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={f[field] === x}
            onClick={() => set({ ...f, [field]: x })}
          >
            {x || '전체'}
          </button>
        ))}
      </div>
    )
  }
  return (
    <Modal title="상세 필터" onClose={close}>
      <div className="detail-body">
        <section>
          <h3>근무 지역</h3>
          {options(
            'region',
            all.map((j) => j.region.split(' ')[0]),
          )}
        </section>
        <section>
          <h3>고용 형태</h3>
          {options(
            'contract',
            all.map((j) => j.contract),
          )}
        </section>
        <section className="switches">
          {(
            [
              ['urgent', '3일 이내 마감만 보기'],
              ['hideApplied', '지원 완료한 공고 숨기기'],
              ['closed', '마감된 공고 포함'],
            ] as const
          ).map(
            ([key, label]) =>
              (main || key === 'urgent') && (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={f[key]}
                    onChange={(e) => set({ ...f, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ),
          )}
        </section>
      </div>
      <div className="modal-actions">
        <button
          className="secondary"
          onClick={() =>
            set({
              ...f,
              urgent: false,
              region: '',
              contract: '',
              closed: false,
              hideApplied: false,
            })
          }
        >
          초기화
        </button>
        <button className="primary" onClick={() => apply(f)}>
          적용하기
        </button>
      </div>
    </Modal>
  )
}

export function JobForm({
  initial,
  close,
  submit,
  all,
}: {
  initial?: Job
  close: () => void
  submit: (j: Job) => void
  all: Job[]
}) {
  const [rolling, setRolling] = useState(!!initial?.rolling)
  const [err, error] = useState('')
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const get = (name: string) => String(data.get(name) || '').trim()
    const company = get('company'),
      title = get('title'),
      url = httpUrl(get('url')),
      date = get('date'),
      time = get('time')
    if (!company || !title) return error('회사·기관명과 직무를 입력해 주세요.')
    if (get('url') && !url)
      return error('링크는 https:// 또는 http://로 시작해야 해요.')
    if (
      all.some(
        (x) =>
          x.id !== initial?.id &&
          x.company === company &&
          title === x.title &&
          x.close === (date || undefined),
      )
    )
      return error('동일한 기관과 직무, 마감일로 등록된 공고가 있어요.')
    const job: Job = {
      id: initial?.id || crypto.randomUUID(),
      sector: get('sector') as Sector,
      company,
      title,
      region: get('region') || '지역 미정',
      contract: get('contract'),
      career: get('career'),
      url,
      custom: true,
      rolling,
      close: date || undefined,
      time: time || undefined,
      tags: [],
      schedule: date
        ? [[shortDate(date), '지원 마감' + (time ? ' ' + time : '')]]
        : [],
      docs: get('docs')
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i),
      steps: [],
    }
    submit(job)
  }
  return (
    <Modal title={initial ? '공고 수정' : '공고 추가'} onClose={close}>
      <form className="form" onSubmit={save}>
        <div className="detail-body">
          <label>
            회사·기관명 *
            <input
              name="company"
              maxLength={40}
              required
              defaultValue={initial?.company}
              placeholder="예) 한국전력공사"
            />
          </label>
          <label>
            모집 직무 *
            <input
              name="title"
              maxLength={80}
              required
              defaultValue={initial?.title}
              placeholder="예) 정보시스템 개발 및 운영"
            />
          </label>
          <div className="fields">
            <label>
              분야
              <select name="sector" defaultValue={initial?.sector}>
                <option value="public">공공기관</option>
                <option value="private">민간기업</option>
              </select>
            </label>
            <label>
              고용 형태
              <select name="contract" defaultValue={initial?.contract}>
                {['정규직', '계약직', '인턴', '공무원', '기타'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="fields">
            <label>
              근무지
              <input
                name="region"
                maxLength={20}
                placeholder="예) 전남 나주"
                defaultValue={initial?.region}
              />
            </label>
            <label>
              경력 조건
              <input
                name="career"
                maxLength={20}
                placeholder="예) 신입 가능"
                defaultValue={initial?.career}
              />
            </label>
          </div>
          <label className="inline">
            <input
              type="checkbox"
              checked={rolling}
              onChange={(e) => setRolling(e.target.checked)}
            />
            상시 채용
          </label>
          {!rolling && (
            <div className="fields">
              <label>
                마감일 *
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={initial?.close}
                />
              </label>
              <label>
                마감 시각 (선택)
                <input name="time" type="time" defaultValue={initial?.time} />
              </label>
            </div>
          )}
          <label>
            공고 원문 링크
            <input
              type="url"
              name="url"
              maxLength={2048}
              defaultValue={initial?.url}
              placeholder="https://"
            />
          </label>
          <label>
            제출 서류
            <textarea
              rows={3}
              name="docs"
              maxLength={800}
              defaultValue={initial?.docs.join('\n')}
              placeholder="한 줄에 한 항목씩 입력하세요."
            />
          </label>
          <p className="muted">직접 추가한 공고는 이 브라우저에 저장돼요.</p>
        </div>
        {err && (
          <p className="form-error" role="alert">
            {err}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={close}>
            취소
          </button>
          <button type="submit" className="primary">
            {initial ? '수정하기' : '추가하기'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
