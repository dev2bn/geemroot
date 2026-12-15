import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GrShell from '../components/gr/GrShell'
import GrProductCard from '../components/gr/GrProductCard'
import { useCart } from '../cart.jsx'
import { productImg, fmt, toLines, splitBenefit } from '../lib/productImg.js'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { add } = useCart()
  const [p, setP] = useState(null)
  const [status, setStatus] = useState('loading')
  const [all, setAll] = useState([])
  const [comments, setComments] = useState([])
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [tab, setTab] = useState('benefits')

  useEffect(() => {
    setStatus('loading')
    setQty(1)
    setTab('benefits')
    window.scrollTo(0, 0)
    fetch(`/api/products/${id}`)
      .then((r) => { if (!r.ok) throw new Error('nf'); return r.json() })
      .then((d) => { setP(d); setStatus('ok') })
      .catch(() => setStatus('error'))
    fetch('/api/products')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAll(Array.isArray(d) ? d : []))
      .catch(() => {})
    fetch(`/api/comments/${id}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setComments(Array.isArray(d) ? d : []))
      .catch(() => {})
  }, [id])

  const similar = useMemo(() => {
    if (!p) return []
    const others = all.filter((x) => String(x.id) !== String(p.id))
    const same = others.filter((x) => x.category === p.category)
    const rest = others.filter((x) => x.category !== p.category)
    return [...same, ...rest].slice(0, 4)
  }, [all, p])

  if (status === 'loading') return <GrShell><p className="gr-empty">Chargement…</p></GrShell>
  if (status === 'error' || !p) {
    return (
      <GrShell>
        <div className="gr-empty">
          <h1 className="gr-title">Produit introuvable</h1>
          <p style={{ margin: '1rem 0 1.6rem' }}>Ce produit n'existe plus ou le lien est incorrect.</p>
          <Link to="/produits" className="gr-btn gr-btn--olive">Retour à la boutique</Link>
        </div>
      </GrShell>
    )
  }

  const out = p.stock < 1
  const low = !out && p.stock <= 3
  const benefits = toLines(p.benefits_text)
  let ingredients = toLines(p.ingredients_text)
  if (ingredients.length === 1) ingredients = ingredients[0].split(/[,;]/).map((s) => s.trim()).filter(Boolean)
  const usage = toLines(p.usage_text || p.how_to_use || p.usage || '')

  const panels = [
    benefits.length && ['benefits', 'Bienfaits'],
    ingredients.length && ['ingredients', 'Ingrédients'],
    usage.length && ['usage', 'Utilisation'],
  ].filter(Boolean)
  const active = panels.find((x) => x[0] === tab) ? tab : panels[0]?.[0]

  const addToCart = () => {
    add(p, qty)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }
  const orderNow = () => {
    add(p, qty)
    window.dispatchEvent(new Event('gr:open-cart'))
  }

  return (
    <GrShell>
      <div className="gr-crumbs">
        <Link to="/produits">Boutique</Link><i>/</i>
        {p.category && <><Link to={`/produits?rubrique=${encodeURIComponent(p.category)}`}>{p.category}</Link><i>/</i></>}
        <span>{p.name}</span>
      </div>

      <div className="gr-pd">
        <div className="gr-pd-media"><img src={productImg(p)} alt={p.name} /></div>

        <div className="gr-pd-info">
          <div>
            {p.category && <span className="gr-eyebrow">{p.category}</span>}
            <h1>{p.name}</h1>
          </div>
          <div className="gr-pd-price">{fmt(p.price)}</div>
          {p.description && <p className="gr-pd-desc">{p.description}</p>}

          <span className={`gr-stock ${out ? 'is-out' : low ? 'is-low' : ''}`}>
            {out ? 'Rupture de stock' : low ? `Plus que ${p.stock} en stock` : 'En stock'}
          </span>

          <div className="gr-buy">
            <div className="gr-qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Moins">−</button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(p.stock || 1, q + 1))} aria-label="Plus">+</button>
            </div>
            <button className="gr-btn gr-btn--olive" onClick={addToCart} disabled={out}>
              {added ? 'Ajouté ✓' : 'Ajouter au panier'}
            </button>
            <button className="gr-btn gr-btn--lime" onClick={orderNow} disabled={out}>Commander</button>
          </div>

          <div className="gr-trust">
            <div><b>Paiement</b>À la livraison</div>
            <div><b>Commande</b>Confirmée sur WhatsApp</div>
            <div><b>Formules</b>Ingrédients naturels</div>
          </div>

          {panels.length > 0 && (
            <div>
              <div className="gr-tabs" style={{ marginBottom: '.8rem' }}>
                {panels.map(([k, label]) => (
                  <button key={k} className={`gr-tab ${active === k ? 'is-on' : ''}`} onClick={() => setTab(k)}>{label}</button>
                ))}
              </div>
              <div className="gr-pd-panel">
                {active === 'benefits' && benefits.map((b, i) => {
                  const [t, d] = splitBenefit(b)
                  return <div className="gr-benefit" key={i}>{t ? <><b>{t}</b><span>{d}</span></> : <span>{d}</span>}</div>
                })}
                {active === 'ingredients' && (
                  <div className="gr-chips">{ingredients.map((x, i) => <span className="gr-chip" key={i}>{x}</span>)}</div>
                )}
                {active === 'usage' && usage.map((u, i) => <div className="gr-benefit" key={i}><span>{u}</span></div>)}
              </div>
            </div>
          )}
        </div>
      </div>

      {comments.length > 0 && (
        <section className="gr-reviews-block">
          <span className="gr-eyebrow">Avis clients</span><h2 className="gr-title" style={{ margin: '.2rem 0 0' }}>Ils en <em>parlent</em></h2>
          <div className="gr-reviews" style={{ marginTop: '.6rem' }}>
            {comments.slice(0, 6).map((c) => (
              <div className="gr-review" key={c.id}><p>{c.content}</p><div className="gr-review-by"><span className="gr-review-av">{(c.author_name || '?').trim().charAt(0).toUpperCase()}</span><small>{c.author_name}</small></div></div>
            ))}
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="gr-similar">
          <span className="gr-eyebrow">À découvrir aussi</span>
          <h2 className="gr-title" style={{ margin: '.2rem 0 1.4rem' }}>Complétez votre <em>rituel</em></h2>
          <div className="gr-grid" style={{ margin: 0 }}>
            {similar.map((x, i) => <GrProductCard key={x.id} p={x} i={i} />)}
          </div>
        </section>
      )}
    </GrShell>
  )
}


