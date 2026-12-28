import { useEffect, useState } from 'react'
import api from './api'

export type SystemTimeInfo = {
  current_time: string | null
  server_time: string
  is_override: boolean
  day_name: string
  is_work_day: boolean
}

export function useSystemTime() {
  const [info, setInfo] = useState<SystemTimeInfo | null>(null)
  const [baseMs, setBaseMs] = useState<number>(0)
  const [fetchedAt, setFetchedAt] = useState<number>(0)
  const [now, setNow] = useState<number>(Date.now())

  const load = async () => {
    try {
      const res = await api.get<SystemTimeInfo>('/system/time')
      const base = new Date(res.data.current_time || res.data.server_time).getTime()
      setInfo(res.data)
      setBaseMs(base)
      setFetchedAt(Date.now())
      setNow(Date.now())
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    load()
    const poll = setInterval(load, 5000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [])

  const timeMs = baseMs ? baseMs + (now - fetchedAt) : 0

  return {
    info,
    timeMs,
    reload: load,
  }
}