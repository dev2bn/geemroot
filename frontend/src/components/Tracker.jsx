import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

const sid = () => {
  try {
    let s = sessionStorage.getItem('sid')
    if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('sid', s) }
    return s
  } catch (e) { return 'na' }
}

function env() {
  const ua = navigator.userAgent
  const w = window.innerWidth
  return {
    device: w < 768 ? 'Mobile' : w < 1100 ? 'Tablette' : 'Ordinateur',
    os: /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Autre',
    browser: /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Autre',
  }
}

function send(ev) {
  try { if (localStorage.getItem('adminKey')) return } catch (e) {}
  const body = JSON.stringify({ sid: sid(), ...env(), ...ev })
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))) return
  } catch (e) {}
  fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
}

export default function Tracker() {
  const { pathname } = useLocation()
  const cur = useRef({ path: null, since: 0, acc: 0 })

  const flush = () => {
    const s = cur.current
    if (!s.path) return
    if (s.since) { s.acc += Date.now() - s.since; s.since = 0 }
    if (s.acc > 1000) send({ type: 'leave', path: s.path, ms: s.acc })
    s.acc = 0
  }

  useEffect(() => {
    flush()
    cur.current = { path: pathname, since: document.hidden ? 0 : Date.now(), acc: 0 }
    send({ type: 'view', path: pathname })
  }, [pathname])

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) flush()
      else cur.current.since = Date.now()
    }
    const onClick = (e) => {
      const el = e.target.closest && e.target.closest('a,button,[role=button]')
      if (!el) return
      const label = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('href') || '').trim().replace(/\s+/g, ' ').slice(0, 60)
      if (label) send({ type: 'click', path: window.location.pathname, label })
    }
    let timer
    const onInput = (e) => {
      const el = e.target
      if (!el || el.tagName !== 'INPUT') return
      const hint = `${el.type} ${el.placeholder || ''} ${el.name || ''} ${el.getAttribute('aria-label') || ''}`
      if (!/search|rech/i.test(hint)) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        const v = el.value.trim().toLowerCase()
        if (v.length >= 2) send({ type: 'search', path: window.location.pathname, label: v })
      }, 1200)
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', flush)
    document.addEventListener('click', onClick, true)
    document.addEventListener('input', onInput, true)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('input', onInput, true)
      clearTimeout(timer)
    }
  }, [])

  return null
}
