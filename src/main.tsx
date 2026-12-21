import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bookmark,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleCheckBig,
  Clock3,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  SearchX,
} from 'lucide-react'
import { useCatalog } from './useCatalog'
import {
  type Job,
  type Tracking,
  type Page,
  type Filter,
  closing,
  defaults,
  getResults,
} from './model'
import { Card, type MarkFn } from './ui'
import { Detail } from './detail'
import { FilterPanel, JobForm } from './forms'
import './style.css'

type Store = { marks: Record<string, Tracking>; added: Job[] }
const storageKey = 'jobpick.v1'
const pages = [
  ['all', '채용 공고', BriefcaseBusiness],
  ['saved', '관심 공고', Bookmark],
  ['applied', '지원 내역', CircleCheckBig],
] as const
function read(): Store {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (data?.marks && Array.isArray(data?.added)) return data
  } catch {
    /* handled by the storage warning */
  }
  return { marks: {}, added: [] }
}
function App() {
  const [data, setData] = useState(read)
  const [warning, warn] = useState(false)
  const [page, setPage] = useState<Page>('all')
  const [panel, show] = useState<'detail' | 'filters' | 'form' | null>(null)
  const [selection, select] = useState<Job>()
  const [f, setF] = useState<Filter>(defaults)
  const [now, setTime] = useState(Date.now)
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const { marks, added } = data
  const { jobs, status, fetchedAt, refresh } = useCatalog(marks)
  const firstLoad = status === 'loading' && !fetchedAt
  const all = [...(firstLoad ? [] : jobs), ...added]
  const selected = all.find((j) => j.id === selection?.id) ?? selection
  const open = all.filter((j) => !closing(j, now).expired)
  const urgent = open.filter((j) => closing(j, now).urgent)
  const applied = all.filter((j) => marks[j.id]?.applied)
  const result = getResults(all, marks, now, page, f)
  const filters = [
    f.region,
    f.contract,
    f.urgent ? '3일 이내 마감' : '',
    f.closed ? '마감 포함' : '',
    f.hideApplied ? '미지원' : '',
  ].filter(Boolean)
  const anyFilter = filters.length > 0 || f.sector !== 'all' || f.text.trim()
  useEffect(() => {
    const refresh = () => setTime(Date.now())
    const id = window.setInterval(refresh, 15000)
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === storageKey) {
        setData(read())
        show(null)
      }
    }
    window.addEventListener('storage', sync)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  function notify(m: string) {
    setMessage(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 3200)
  }
  function commit(next: Store) {
    setData(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      warn(false)
    } catch {
      warn(true)
    }
  }
  const change: MarkFn = (j, values, msg) => {
    commit({
      ...data,
      marks: { ...marks, [j.id]: { ...marks[j.id], ...values } },
    })
    if (msg) notify(msg)
  }
  function go(to: Page, filter: Filter = defaults) {
    setPage(to)
    setF(filter)
    window.scrollTo({ top: 0 })
  }
  function saveForm(job: Job) {
    const old = marks[job.id] || {}
    const activeKeys = job.docs.map((d) => 'doc|' + d)
    commit({
      marks: {
        ...marks,
        [job.id]: {
          ...old,
          done: old.done?.filter((x) => activeKeys.includes(x)),
        },
      },
      added: added.filter((j) => j.id !== job.id).concat(job),
    })
    go('all', { ...defaults, closed: closing(job, now).expired })
    notify(selected ? '공고를 수정했어요.' : '공고를 추가했어요.')
    select(job)
    show('detail')
  }
  function remove() {
    if (!selected?.custom) return
    const next = { ...marks }
    delete next[selected.id]
    commit({ added: added.filter((j) => j.id !== selected.id), marks: next })
    show(null)
    notify('직접 추가한 공고를 삭제했어요.')
  }
  const close = () => show(null)
  return (
    <>
      <header>
        <div className="wrap header-in">
          <button
            className="brand"
            aria-label="잡픽 홈"
            onClick={() => go('all')}
          >
            <img src="/mark.svg" alt="" />
            <span>Jobpick</span>
          </button>
          <nav aria-label="메인 메뉴">
            {pages.map(([id, text, Icon]) => (
              <button
                key={id}
                aria-current={page === id ? 'page' : undefined}
                onClick={() => go(id)}
              >
                <Icon size={18} />
                {text}
              </button>
            ))}
          </nav>
          <button
            className="primary add"
            onClick={() => {
              select(undefined)
              show('form')
            }}
          >
            <Plus size={19} />
            공고 추가
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="banner">
          <div className="heroCopy">
            <h1>
              {page === 'all'
                ? '나의 채용 보드'
                : page === 'saved'
                  ? '관심 공고'
                  : '지원 내역'}
            </h1>
            <div className="stats">
              <button onClick={() => go('all')}>
                <span className="stat-icon">
                  <FolderOpen size={19} />
                </span>
                전체 공고 <b>{open.length}</b>
              </button>
              <button
                title="오늘부터 3일 뒤까지 마감"
                onClick={() => go('all', { ...defaults, urgent: true })}
              >
                <span className="stat-icon">
                  <Clock3 size={19} />
                </span>
                마감 임박 <b>{urgent.length}</b>
              </button>
              <button onClick={() => go('applied')}>
                <span className="stat-icon">
                  <CircleCheckBig size={19} />
                </span>
                지원 완료 <b>{applied.length}</b>
              </button>
            </div>
          </div>
          <img
            className="art"
            src="/calendar.png"
            fetchPriority="high"
            alt=""
          />
        </div>
        {status === 'failed' && (
          <div className="feed-warning" role="alert">
            <span>
              공고를 새로 불러오지 못했어요.{' '}
              {fetchedAt
                ? '마지막으로 받은 목록을 표시해요.'
                : '예시 공고를 표시해요.'}
            </span>
            <button onClick={refresh}>
              <RefreshCw size={15} /> 다시 시도
            </button>
          </div>
        )}
        {warning && (
          <p role="alert" className="warning">
            이 브라우저에서 저장할 수 없어요. 새로고침하면 변경 내용이 사라질 수
            있어요.
          </p>
        )}
        <div className="toolbar">
          <div className="sectors" role="group" aria-label="채용 분야">
            {(
              [
                ['all', '전체'],
                ['public', '공공기관'],
                ['private', '민간기업'],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                aria-pressed={f.sector === id}
                onClick={() => setF({ ...f, sector: id })}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="tools">
            <div className="search">
              <Search size={19} />
              <input
                type="search"
                aria-label="공고 검색"
                placeholder="기업, 직무, 기술 검색"
                value={f.text}
                onChange={(e) => setF({ ...f, text: e.target.value })}
              />
              {f.text && (
                <button
                  aria-label="검색어 지우기"
                  className="icon"
                  onClick={() => setF({ ...f, text: '' })}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              className={'tool' + (filters.length ? ' active' : '')}
              onClick={() => show('filters')}
            >
              <SlidersHorizontal size={17} />
              필터{filters.length > 0 && <b>{filters.length}</b>}
            </button>
            <div className="order">
              <select
                value={f.sort}
                aria-label="공고 정렬"
                onChange={(e) =>
                  setF({ ...f, sort: e.target.value as Filter['sort'] })
                }
              >
                <option value="soon">마감 임박순</option>
                <option value="late">마감 늦은순</option>
                <option value="company">기업명순</option>
              </select>
              <ChevronDown size={16} />
            </div>
          </div>
        </div>
        {!!anyFilter && (
          <div className="filterline">
            <b>공고 {result.length}건</b>
            {filters.map((name) => (
              <span key={name}>{name}</span>
            ))}
            <button onClick={() => setF(defaults)}>
              <X size={14} />
              조건 초기화
            </button>
          </div>
        )}
        {firstLoad && page === 'all' && !result.length ? (
          <div className="empty" role="status">
            공고를 불러오고 있어요.
          </div>
        ) : result.length ? (
          <div className="cards">
            {result.map((j) => (
              <Card
                key={j.id}
                job={j}
                mark={marks[j.id] || {}}
                now={now}
                change={change}
                open={() => {
                  select(j)
                  show('detail')
                }}
              />
            ))}
          </div>
        ) : (
          <div className="empty">
            <SearchX size={34} />
            <h2>
              {anyFilter
                ? '조건에 맞는 공고가 없어요'
                : page === 'saved'
                  ? '아직 관심 공고가 없어요'
                  : page === 'applied'
                    ? '아직 지원 기록이 없어요'
                    : '현재 모집 중인 공고가 없어요'}
            </h2>
            <p>
              {anyFilter
                ? '검색어나 필터를 바꿔 보세요.'
                : page === 'saved'
                  ? '공고의 북마크를 누르면 여기에 모여요.'
                  : page === 'applied'
                    ? '지원한 직무에 지원 완료를 체크하면 여기에 남아요.'
                    : '이전에 올라온 공고도 확인할 수 있어요.'}
            </p>
            <button
              className="secondary"
              onClick={() =>
                anyFilter
                  ? setF(defaults)
                  : go('all', { ...defaults, closed: page === 'all' })
              }
            >
              {anyFilter
                ? '조건 초기화'
                : page === 'all'
                  ? '마감 공고 포함하기'
                  : '채용 공고 보기'}
            </button>
          </div>
        )}
        <footer>
          <div className="feed-status" role="status">
            {status === 'loading'
              ? '공고 불러오는 중'
              : fetchedAt
                ? '목록을 불러온 시각 ' +
                  new Date(fetchedAt).toLocaleString('ko-KR', {
                    timeZone: 'Asia/Seoul',
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '예시 공고 · 2026.12.21 기준'}
            {status !== 'sample' && (
              <button onClick={refresh} disabled={status === 'loading'}>
                <RefreshCw size={15} /> 새로고침
              </button>
            )}
          </div>
          한국 시간 기준 <span>·</span> 관심·지원 기록은 이 브라우저에 저장돼요.
        </footer>
      </main>
      {panel === 'detail' && selected && (
        <Detail
          job={selected}
          mark={marks[selected.id] || {}}
          change={change}
          now={now}
          close={close}
          edit={() => show('form')}
          remove={remove}
        />
      )}
      {panel === 'filters' && (
        <FilterPanel
          all={all}
          main={page === 'all'}
          initial={f}
          apply={(next) => {
            setF(next)
            close()
          }}
          close={close}
        />
      )}
      {panel === 'form' && (
        <JobForm all={all} initial={selected} submit={saveForm} close={close} />
      )}
      {message && (
        <div role="status" className="toast">
          <Check size={18} />
          {message}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
