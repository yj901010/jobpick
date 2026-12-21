import { useState, useRef } from 'react'
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  FileText,
  ListChecks,
  Sparkles,
  SquarePen,
  Trash2,
} from 'lucide-react'
import { actions, Deadline, Logo, Modal, type MarkFn } from './ui'
import {
  closing,
  completedItems,
  httpUrl,
  toggleItem,
  type Job,
  type Tracking,
} from './model'

export function Detail({
  job: j,
  now,
  mark,
  change,
  close,
  edit,
  remove,
}: {
  job: Job
  now: number
  mark: Tracking
  change: MarkFn
  close: () => void
  edit: () => void
  remove: () => void
}) {
  const [tab, select] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const { save, apply } = actions(j, mark, change, now)
  const content = useRef<HTMLDivElement>(null)
  const done = completedItems(j, mark),
    total = j.docs.length + j.steps.length
  const nav = ['공고 요약', '전형 일정', '지원 준비']
  function list(items: string[], category: string) {
    return (
      <div className="check-list">
        {items.map((v) => {
          const key = category + '|' + v
          return (
            <label key={v}>
              <input
                type="checkbox"
                checked={done.includes(key)}
                onChange={() => change(j, { done: toggleItem(done, key) })}
              />
              <span className="checkmark">
                <Check size={14} strokeWidth={3} />
              </span>
              <span>{v}</span>
            </label>
          )
        })}
      </div>
    )
  }
  return (
    <Modal title="공고 상세" onClose={close} shape="detail">
      <div className="detail-head">
        <div className="brandrow">
          <Logo job={j} />
          <div className="brandtext">
            <b>{j.company}</b>
            <span>
              {j.sector === 'public' ? '공공기관' : '민간기업'} · {j.region}
            </span>
          </div>
          {save}
        </div>
        <h2>{j.title}</h2>
        <div className="detail-meta">
          <Deadline j={j} now={now} large />
          {closing(j, now).pending && (
            <span className="pending">접수 예정</span>
          )}
          {mark.applied && (
            <small>지원 기록 {mark.applied.replaceAll('-', '.')}</small>
          )}
        </div>
      </div>
      <div className="detail-tabs">
        {nav.map((v, i) => (
          <button
            key={i}
            aria-pressed={tab === i}
            onClick={() => {
              select(i)
              content.current?.scrollTo(0, 0)
            }}
          >
            {v}
            {i === 2 && total > 0 && (
              <span>
                {done.length}/{total}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="detail-body" ref={content}>
        {tab === 0 && (
          <>
            {j.review && (
              <section className="analysis">
                <h3>
                  <Sparkles size={18} />
                  지원 전 확인할 점
                </h3>
                <p>{j.review}</p>
              </section>
            )}
            {j.work && (
              <section>
                <h3>담당 업무</h3>
                <p>{j.work}</p>
              </section>
            )}
            <section>
              <h3>근무 조건</h3>
              <p>
                {[j.region, j.contract, j.career].filter(Boolean).join(' · ')}
              </p>
            </section>
            {j.required && (
              <section>
                <h3>필수 요건</h3>
                <p>{j.required}</p>
              </section>
            )}
            {j.preferred && (
              <section>
                <h3>우대 사항</h3>
                <p>{j.preferred}</p>
              </section>
            )}
            {j.original && (
              <section className="sources">
                <h3>공고 출처</h3>
                <p>{j.original}</p>
                {j.evidence?.map(([name, url]) => (
                  <a
                    key={url}
                    href={httpUrl(url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {name}
                  </a>
                ))}
                <p className="muted">
                  {j.checkedOn &&
                    '공고 확인일 ' + j.checkedOn.replaceAll('-', '.') + ' · '}
                  최종 지원 자격과 변경 사항은 원문에서 확인하세요.
                </p>
              </section>
            )}
            {j.custom && (
              <div className="manage">
                {confirm ? (
                  <>
                    <p>이 공고와 저장한 기록을 삭제할까요?</p>
                    <button onClick={() => setConfirm(false)}>취소</button>
                    <button className="danger" onClick={remove}>
                      삭제하기
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={edit}>
                      <SquarePen size={16} />
                      수정
                    </button>
                    <button onClick={() => setConfirm(true)} className="danger">
                      <Trash2 size={16} />
                      삭제
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <section>
              <h3>
                <CalendarDays size={19} />
                전형 일정
              </h3>
              {j.schedule.length > 0 ? (
                <ol className="schedule">
                  {j.schedule.map(([when, what], i) => (
                    <li key={i}>
                      <b>{when}</b>
                      <span>{what}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>등록된 일정이 없어요.</p>
              )}
            </section>
            <section className="test">
              <h3>
                <FileText size={18} />
                필기 과목 · 직무 시험
              </h3>
              <p>{j.exam || '시험 정보가 등록되지 않았어요.'}</p>
            </section>
            <p className="muted">
              일정은 한국 시간 기준이며 전형에 따라 달라질 수 있어요.
            </p>
          </>
        )}
        {tab === 2 && (
          <>
            {total > 0 && (
              <div className="prep">
                <div>
                  준비 현황{' '}
                  <b>
                    {done.length} / {total}
                  </b>
                </div>
                <progress
                  max={total}
                  value={done.length}
                  aria-label="준비 현황"
                />
              </div>
            )}
            <section>
              <h3>
                <ClipboardCheck size={19} />
                제출 서류
              </h3>
              {j.docs.length ? (
                list(j.docs, 'doc')
              ) : (
                <p>등록된 서류가 없어요. 공고 원문에서 확인하세요.</p>
              )}
            </section>
            {j.steps.length > 0 && (
              <section>
                <h3>
                  <ListChecks size={20} />
                  준비할 일 <small>AI 제안</small>
                </h3>
                {list(j.steps, 'tip')}
              </section>
            )}
            <section>
              <h3>
                <label htmlFor="note">내 메모</label>
              </h3>
              <textarea
                id="note"
                rows={3}
                maxLength={1500}
                placeholder="추가로 확인할 내용이나 준비할 일을 적어두세요."
                value={mark.note || ''}
                onChange={(e) => change(j, { note: e.target.value })}
              />
              <p className="muted">
                체크한 항목과 메모는 이 브라우저에 저장돼요.
              </p>
            </section>
          </>
        )}
      </div>
      <div className="modal-actions">
        {apply(true)}
        {j.url && (
          <a
            className="primary"
            target="_blank"
            rel="noreferrer"
            href={httpUrl(j.url)}
          >
            공고 원문 보기
          </a>
        )}
      </div>
    </Modal>
  )
}
