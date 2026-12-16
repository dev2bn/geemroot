import { useEffect, useState } from 'react'

const headers = () => ({ 'x-admin-key': localStorage.getItem('adminKey') || '' })
const RANGES = [[1, '24 h'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours']]
const dur = (s) => {
  s = Math.round(s || 0)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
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

  useEffect(() => {
    setD(null); setError('')
    fetch(`/api/admin/stats?days=${days}`, { headers: headers() })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => { if (!ok) throw new Error(j.error || 'Erreur'); setD(j) })
      .catch((e) => setError(e.message))
  }, [days])

  const maxDay = d ? Math.max(1, ...d.daily.map((x) => x.visitors)) : 1

  return (
    <div className="st">
      <div className="adm-head"><h1>Statistiques</h1></div>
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
            <div><span>Pages vues</span><strong>{d.kpi.views}</strong></div>
            <div><span>Temps moyen par visite</span><strong>{dur(d.kpi.avg_seconds)}</strong></div>
          </div>

          <div className="st-card">
            <h2>Visiteurs par jour</h2>
            {d.daily.length === 0 && <p className="st-empty">Aucune visite sur cette période.</p>}
            <div className="st-chart">
              {d.daily.map((x) => (
                <div key={x.day} className="st-col" title={`${x.day} : ${x.visitors} visiteur(s), ${x.views} page(s)`}>
                  <span className="st-colv">{x.visitors}</span>
                  <div style={{ height: `${(x.visitors / maxDay) * 100}%` }} />
                  <span className="st-cold">{x.day.slice(8)}/{x.day.slice(5, 7)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="st-grid">
            <Bars title="Appareils" rows={d.devices} empty="Pas encore de données." />
            <Bars title="Systèmes" rows={d.os} empty="Pas encore de données." />
            <Bars title="Navigateurs" rows={d.browsers} empty="Pas encore de données." />
          </div>

          <div className="st-grid st-grid2">
            <div className="st-card">
              <h2>Pages les plus vues</h2>
              {d.pages.length === 0 && <p className="st-empty">Pas encore de données.</p>}
              {d.pages.map((p) => (
                <div key={p.path} className="st-page">
                  <span className="st-label" title={p.path}>{p.path}</span>
                  <span>{p.views} vue(s)</span>
                  <span className="st-dur">{dur(p.avg_seconds)}</span>
                </div>
              ))}
            </div>
            <Bars title="Clics les plus fréquents" rows={d.clicks} empty="Aucun clic enregistré." />
            <Bars title="Recherches des visiteurs" rows={d.searches} empty="Aucune recherche enregistrée." />
          </div>
        </>
      )}
    </div>
  )
}
