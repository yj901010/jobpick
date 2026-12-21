import { useEffect, useRef, useState } from 'react'
import { parseCatalog } from './catalog'
import { type Catalog, fetchJobs, replaceCatalog } from './feed'
import { type Tracking } from './model'
import { publicJobs } from './publicJobs'
import { privateJobs } from './privateJobs'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const cacheKey = 'jobpick.catalog.v1:' + url
const samples = [...publicJobs, ...privateJobs].map((job) => ({
  ...job,
  checkedOn: '2026-12-21',
}))

type Snapshot = Catalog & { fetchedAt: number }
type Status = 'sample' | 'loading' | 'online' | 'failed'

function initialCatalog(): Snapshot {
  try {
    const raw = url && key && localStorage.getItem(cacheKey)
    if (raw) {
      const { jobs, archived, fetchedAt } = JSON.parse(raw)
      if (Number.isFinite(fetchedAt))
        return {
          jobs: parseCatalog(jobs),
          archived: parseCatalog(archived),
          fetchedAt,
        }
    }
  } catch {
    // A missing or corrupt public cache must not affect the user's separate store.
  }
  return { jobs: samples, archived: [], fetchedAt: 0 }
}

export function useCatalog(marks: Record<string, Tracking>) {
  const [snapshot, setSnapshot] = useState(initialCatalog)
  const [status, setStatus] = useState<Status>(
    url || key ? 'loading' : 'sample',
  )
  const [attempt, setAttempt] = useState(0)
  const current = useRef({ snapshot, marks })
  useEffect(() => {
    current.current = { snapshot, marks }
  }, [snapshot, marks])

  useEffect(() => {
    if (!url && !key) return
    if (!url || !key) {
      setStatus('failed')
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 12000)
    let cancelled = false
    setStatus('loading')
    fetchJobs({ url, key }, controller.signal)
      .then((jobs) => {
        if (cancelled) return
        const { snapshot, marks } = current.current
        const next = {
          ...replaceCatalog(snapshot, jobs, marks),
          fetchedAt: Date.now(),
        }
        setSnapshot(next)
        setStatus('online')
        try {
          localStorage.setItem(cacheKey, JSON.stringify(next))
        } catch {
          // The live list still works when cache storage is unavailable.
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('failed')
      })
      .finally(() => clearTimeout(timer))
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [attempt])

  const refresh = () => setAttempt((n) => n + 1)
  useEffect(() => {
    function resume() {
      if (
        status === 'failed' ||
        (status === 'online' && Date.now() - snapshot.fetchedAt > 5 * 60_000)
      )
        refresh()
    }
    window.addEventListener('online', resume)
    window.addEventListener('focus', resume)
    return () => {
      window.removeEventListener('online', resume)
      window.removeEventListener('focus', resume)
    }
  }, [status, snapshot.fetchedAt])

  return {
    status,
    refresh,
    fetchedAt: snapshot.fetchedAt,
    jobs: [
      ...snapshot.jobs,
      ...snapshot.archived.map((job) => ({ ...job, archived: true })),
    ],
  }
}
