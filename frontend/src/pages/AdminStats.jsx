import { useEffect, useMemo, useState } from 'react'

const headers = () => ({ 'x-admin-key': localStorage.getItem('adminKey') || '' })
const RANGES = [[1, '24 h'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours']]
const dur = (s) => {
  s = Math.round(s || 0)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
}
const pretty = (p) => {
  if (!p || p === '/') return 'Accueil'
  try { return decodeURI(p) } catch (e) { return p }
}
const fmtDay = (d) => `${d.slice(8)}/${d.slice(5, 7)}`

function lastDays(n) {
  const out = []
  const base = Date.now() + 3600000 // Libreville = UTC+1
  for (let i = n - 1; i >= 0; i--) out.push(new Date(base - i * 86400000).toISOString().slice(0, 10))
  return out
}

function Bars({ title, rows, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <div className="st-card">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="st-empty">{empty}</p>}
      {rows.map((r) => (
        <div key={r.label} className="st-row">
          <span className="st-label" title={r.label}>{r.label}</span>
          <div className="st-track"><div style={{ width: `${(r.n / max) * 100}%` }} /></div>
          <span className="st-n">{r.n}</span>
        </div>
      ))}
    </div>
  )
}

export default function AdminStats() {
  const [days, setDays] = useState(7)
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [sel, setSel] = useState(null)
  const [detail, setDetail] = useState(null)

  useEffect(() => {
    setD(null); setError(''); setSel(null)
    fetch(`/api/admin/stats?days=${days}`, { headers: headers() })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => { if (!ok) throw new Error(j.error || 'Erreur'); setD(j) })
      .catch((e) => setError(e.message))
  }, [days])

  useEffect(() => {
    if (!sel) { setDetail(null); return }
    setDetail(null)
    const q = sel === 'all' ? `days=${days}` : `day=${sel}`
    fetch(`/api/admin/stats/pages?${q}`, { headers: headers() })
      .then((r) => r.json())
      .then((j) => setDetail(j.pages || []))
      .catch(() => setDetail([]))
  }, [sel, days])

  const series = useMemo(() => {
    if (!d) return []
    const map = Object.fromEntries(d.daily.map((x) => [x.day, x]))
    return lastDays(days === 1 ? 2 : days).map((day) => ({ day, visitors: map[day]?.visitors || 0, views: map[day]?.views || 0 }))
  }, [d, days])

  const maxDay = Math.max(1, ...series.map((x) => x.visitors))
  const [busy, setBusy] = useState('')
  const [openExp, setOpenExp] = useState(false)
  const [fmt, setFmt] = useState('xlsx')
  const [kind, setKind] = useState('summary')
  const canDetail = fmt === 'xlsx' || fmt === 'csv'
  const exportCsv = async (type, fmt = 'xlsx') => {
    setBusy(type)
    try {
      const r = await fetch(`/api/admin/stats/export?days=${days}&type=${type}&format=${fmt}`, { headers: headers() })
      if (!r.ok) throw new Error('Export impossible')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `statistiques-${type}-${days}j.${fmt}`
      document.body.appendChild(a); a.click(); a.remove()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }
  const press = (fn) => ({ role: 'button', tabIndex: 0, onClick: fn, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } } })

  return (
    <div className="st">
      <div className="adm-head"><h1>Statistiques</h1><div className="st-export"><button type="button" className="st-exp-btn" onClick={() => setOpenExp(!openExp)}>Exporter</button>{openExp && (<div className="st-exp-panel"><p className="st-exp-l">Format</p><div className="st-chips">{[['xlsx', 'Excel'], ['pdf', 'PDF'], ['docx', 'Word'], ['csv', 'CSV']].map(([v, l]) => (<button type="button" key={v} className={fmt === v ? 'on' : ''} onClick={() => setFmt(v)}>{l}</button>))}</div><p className="st-exp-l">Contenu</p><div className="st-chips"><button type="button" className={!canDetail || kind === 'summary' ? 'on' : ''} onClick={() => setKind('summary')}>Résumé</button><button type="button" disabled={!canDetail} className={canDetail && kind === 'events' ? 'on' : ''} onClick={() => setKind('events')}>Détail</button></div><p className="st-exp-note">Période : {RANGES.find(([v]) => v === days)[1]}{!canDetail ? ' · le détail existe en Excel et CSV' : ''}</p><button type="button" className="st-exp-go" disabled={!!busy} onClick={async () => { await exportCsv(canDetail ? kind : 'summary', fmt); setOpenExp(false) }}>{busy ? 'Export...' : 'Télécharger'}</button></div>)}</div></div>
      <div className="adm-filters">
        {RANGES.map(([v, l]) => (
          <button key={v} className={days === v ? 'active' : ''} onClick={() => setDays(v)}>{l}</button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="adm-empty">Chargement...</p>}

      {d && (
        <>
          <div className="st-kpis">
            <div><span>Visiteurs</span><strong>{d.kpi.visitors}</strong></div>
            <div className={`st-click ${sel === 'all' ? 'on' : ''}`} {...press(() => setSel(sel === 'all' ? null : 'all'))}>
              <span>Pages vues</span><strong>{d.kpi.views}</strong><em>Cliquer pour voir lesquelles</em>
            </div>
            <div><span>Temps moyen par visite</span><strong>{dur(d.kpi.avg_seconds)}</strong></div>
          </div>

          <div className="st-card">
            <h2>Visiteurs par jour</h2>
            <p className="st-hint">Chaque colonne = un jour. Hauteur = nombre de visiteurs ce jour-là. Cliquer sur un jour pour voir ses pages.</p>
            <div className="st-chart">
              {series.map((x) => (
                <div key={x.day} className={`st-col ${sel === x.day ? 'on' : ''}`} title={`${x.day} : ${x.visitors} visiteur(s), ${x.views} page(s) vue(s)`} {...press(() => setSel(sel === x.day ? null : x.day))}>
                  <span className="st-colv">{x.visitors || ''}</span>
                  <div className="st-wrap"><div className="st-bar" style={{ height: `${(x.visitors / maxDay) * 100}%` }} /></div>
                  <span className="st-cold">{fmtDay(x.day)}</span>
                </div>
              ))}
            </div>
          </div>

          {sel && (
            <div className="st-card">
              <h2>{sel === 'all' ? 'Pages vues sur la période' : `Pages vues le ${fmtDay(sel)}`}</h2>
              {!detail && <p className="st-empty">Chargement...</p>}
              {detail && detail.length === 0 && <p className="st-empty">Aucune page vue.</p>}
              {detail && detail.length > 0 && (
                <div className="st-table">
                  <div className="st-page st-head"><span>Page</span><span>Vues</span><span>Visiteurs</span><span>Temps moyen</span></div>
                  {detail.map((p) => (
                    <div key={p.path} className="st-page">
                      <span className="st-label" title={p.path}>{pretty(p.path)}</span>
                      <span>{p.views}</span>
                      <span>{p.visitors}</span>
                      <span className="st-dur">{dur(p.avg_seconds)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="st-grid">
            <Bars title="Appareils" rows={d.devices} empty="Pas encore de données." />
            <Bars title="Systèmes" rows={d.os} empty="Pas encore de données." />
            <Bars title="Navigateurs" rows={d.browsers} empty="Pas encore de données." />
          </div>

          <div className="st-grid st-grid2">
            <Bars title="Clics les plus fréquents" rows={d.clicks} empty="Aucun clic enregistré." />
            <Bars title="Recherches des visiteurs" rows={d.searches} empty="Aucune recherche enregistrée." />
          </div>
        </>
      )}
    </div>
  )
}


