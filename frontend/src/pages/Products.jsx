import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import GrShell from '../components/gr/GrShell'
import GrProductCard from '../components/gr/GrProductCard'

export default function Products() {
  const [params, setParams] = useSearchParams()
  const cat = params.get('rubrique') || 'all'
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('default')

  useEffect(() => {
    fetch('/api/products')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setProducts(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const cats = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))], [products])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    let l = products.filter(
      (p) =>
        (cat === 'all' || p.category === cat) &&
        (!term || `${p.name} ${p.category || ''}`.toLowerCase().includes(term))
    )
    if (sort === 'asc') l = [...l].sort((a, b) => a.price - b.price)
    if (sort === 'desc') l = [...l].sort((a, b) => b.price - a.price)
    return l
  }, [products, cat, q, sort])

  const setCat = (c) => (c === 'all' ? setParams({}) : setParams({ rubrique: c }))

  return (
    <GrShell>
      <div className="gr-page-head">
        <div>
          <span className="gr-eyebrow">La boutique</span>
          <h1 className="gr-title">{cat === 'all' ? <>Tous nos <em>soins</em></> : cat}</h1>
          <p>{list.length} produit{list.length > 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="gr-toolbar">
        <div className="gr-tabs">
          <button className={`gr-tab ${cat === 'all' ? 'is-on' : ''}`} onClick={() => setCat('all')}>Tous</button>
          {cats.map((c) => (
            <button key={c} className={`gr-tab ${cat === c ? 'is-on' : ''}`} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="gr-tools">
          <input className="gr-input" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="gr-input" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="default">Trier</option>
            <option value="asc">Prix croissant</option>
            <option value="desc">Prix décroissant</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p className="gr-empty">Chargement…</p>
      ) : list.length === 0 ? (
        <p className="gr-empty">Aucun produit ne correspond à votre recherche.</p>
      ) : (
        <div className="gr-grid">
          {list.map((p, i) => <GrProductCard key={`${cat}-${p.id}`} p={p} i={i} />)}
        </div>
      )}
    </GrShell>
  )
}
