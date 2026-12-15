import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../../cart.jsx'
import { productImg, fmt } from '../../lib/productImg.js'

export default function GrProductCard({ p, i = 0 }) {
  const { add } = useCart()
  const [added, setAdded] = useState(false)
  const out = p.stock < 1
  const low = !out && p.stock <= 3

  const quickAdd = () => {
    add(p, 1)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  return (
    <article className="gr-card" style={{ '--i': i }}>
      <div className="gr-card-media">
        <Link to={`/produit/${p.id}`} aria-label={p.name}>
          <img src={productImg(p)} alt={p.name} loading="lazy" />
        </Link>
        {out && <span className="gr-tag gr-tag--out">Rupture</span>}
        {low && <span className="gr-tag">Plus que {p.stock}</span>}
        <button className="gr-quick" onClick={quickAdd} disabled={out}>
          {added ? 'Ajouté ✓' : out ? 'Indisponible' : 'Ajouter'}
        </button>
      </div>
      <div className="gr-card-info">
        {p.category && <span className="gr-card-cat">{p.category}</span>}
        <Link to={`/produit/${p.id}`} className="gr-card-name">{p.name}</Link>
        <span className="gr-card-price">{fmt(p.price)}</span>
      </div>
    </article>
  )
}
