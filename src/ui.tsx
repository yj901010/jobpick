import { useEffect, useRef, type ReactNode } from 'react'
import {
  Bookmark,
  Check,
  CheckCircle2,
  Circle,
  GraduationCap,
  Landmark,
  Sprout,
  Waves,
  X,
  HeartPulse,
  Building2,
  Carrot,
} from 'lucide-react'
import {
  closing,
  completedItems,
  shortDate,
  type Job,
  type Tracking,
} from './model'

export function Logo({ job: j }: { job: Job }) {
  const icons: Record<string, ReactNode> = {
    knu: <GraduationCap size={29} />,
    post: (
      <svg
        width="32"
        height="26"
        viewBox="0 0 32 26"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 7H30L24 20H7L10 13M4 7l13 9L30 7M1 11h5M0 15h4"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    cnu: <Landmark size={25} />,
    bio: <Sprout size={26} />,
    ship: <Waves size={28} />,
    koda: <HeartPulse size={27} />,
    carrot: <Carrot size={28} strokeWidth={2.4} />,
    naver: <b>N</b>,
    krafton: <b>K</b>,
  }
  return (
    <span aria-hidden="true" className={'logo ' + (j.logo || 'custom')}>
      {icons[j.logo || ''] || <Building2 size={25} />}
    </span>
  )
}
export function SaveButton({
  saved,
  onClick,
  name,
}: {
  saved?: boolean
  onClick: () => void
  name: string
}) {
  return (
    <button
      className={'icon save' + (saved ? ' saved' : '')}
      aria-label={name + (saved ? ' 관심 해제' : ' 관심 등록')}
      title={saved ? '관심 해제' : '관심 공고에 저장'}
      aria-pressed={!!saved}
      onClick={onClick}
    >
      <Bookmark fill={saved ? 'currentColor' : 'none'} size={22} />
    </button>
  )
}
export function AppliedButton({
  applied,
  onClick,
  name,
  big = false,
}: {
  applied?: string
  onClick: () => void
  name: string
  big?: boolean
}) {
  return (
    <button
      className={'apply' + (applied ? ' is-applied' : '') + (big ? ' big' : '')}
      onClick={onClick}
      aria-pressed={!!applied}
      title={
        applied
          ? applied + ' 지원 기록 취소'
          : '이 브라우저에 지원 여부만 기록해요'
      }
      aria-label={name + (applied ? ' 지원 기록 취소' : ' 지원 완료로 표시')}
    >
      {applied ? (
        <CheckCircle2
          size={big ? 20 : 17}
          fill="currentColor"
          stroke="white"
          className="checked-icon"
        />
      ) : (
        <Circle size={big ? 20 : 17} />
      )}
      지원 완료
    </button>
  )
}
export function Deadline({
  j,
  now,
  large = false,
}: {
  j: Job
  now: number
  large?: boolean
}) {
  const stat = closing(j, now)
  return (
    <div className="closing">
      <span
        className={
          'due ' +
          (stat.expired
            ? 'closed'
            : stat.urgent
              ? 'urgent'
              : !j.close
                ? 'rolling'
                : '')
        }
      >
        {stat.label}
      </span>
      {j.close && (
        <time dateTime={j.close}>
          {large ? j.close.slice(0, 4) + '.' : ''}
          {shortDate(j.close)} {j.time ?? '시각 미기재'}
        </time>
      )}
    </div>
  )
}
export type MarkFn = (
  j: Job,
  values: Partial<Tracking>,
  message?: string,
) => void
export function actions(job: Job, mark: Tracking, change: MarkFn, now: number) {
  const saved = mark.saved,
    applied = mark.applied
  const name = job.company + ' ' + job.title
  const save = (
    <SaveButton
      name={name}
      saved={saved}
      onClick={() =>
        change(
          job,
          { saved: !saved },
          saved ? '관심 공고에서 뺐어요.' : '관심 공고에 담았어요.',
        )
      }
    />
  )
  const apply = (big = false) => (
    <AppliedButton
      name={name}
      big={big}
      applied={applied}
      onClick={() =>
        change(
          job,
          {
            applied: applied
              ? undefined
              : new Date(now + 32400000).toISOString().slice(0, 10),
          },
          applied
            ? '지원 기록을 취소했어요.'
            : '지원 완료로 표시했어요. 실제 지원은 공고 원문에서 해주세요.',
        )
      }
    />
  )
  return { save, apply }
}
export function Card({
  job: j,
  mark,
  change,
  open,
  now,
}: {
  job: Job
  mark: Tracking
  change: MarkFn
  open: () => void
  now: number
}) {
  const buttons = actions(j, mark, change, now)
  const completed = completedItems(j, mark).length
  const status = closing(j, now)
  return (
    <article className={'job-card' + (status.expired ? ' expired' : '')}>
      <div className="brandrow">
        <Logo job={j} />
        <div className="brandtext">
          <b>{j.company}</b>
          <span>
            {j.sector === 'public'
              ? j.contract === '공무원'
                ? '공공 · 국가공무원'
                : j.logo === 'knu'
                  ? '공공 · 국립대'
                  : '공공기관'
              : '민간기업'}
            {j.custom ? ' · 직접 추가' : ''}
          </span>
        </div>
        {buttons.save}
      </div>
      <h2>
        <button
          className="card-open"
          onClick={open}
          aria-label={j.company + ' ' + j.title + ' 상세 보기'}
        >
          {j.title}
        </button>
      </h2>
      <div className="meta">
        {[j.region, j.career, j.contract].filter(Boolean).map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </div>
      <div className="tags">
        {status.pending && <span className="soon">접수 예정</span>}
        {j.tags.slice(0, status.pending ? 2 : 3).map((t) => (
          <span key={t}>{t}</span>
        ))}
        {completed > 0 && (
          <span className="progressTag">
            <Check size={14} />
            준비 {completed}/{j.steps.length + j.docs.length}
          </span>
        )}
      </div>
      <div className="card-foot">
        <Deadline j={j} now={now} />
        {buttons.apply()}
      </div>
    </article>
  )
}
export function Modal({
  children,
  onClose,
  title,
  shape = '',
}: {
  children: ReactNode
  onClose: () => void
  title: string
  shape?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={shape}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose()
        }
      }}
    >
      <div className="modal-top">
        <strong>{title}</strong>
        <button
          type="button"
          className="icon"
          onClick={onClose}
          aria-label="닫기"
        >
          <X size={22} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
