import '../styles/admin.css'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'

const ICONS = {
  orders: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
  clients: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  reviews: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  products: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96 12 12.01l8.73-5.05M12 22.08V12',
  plus: 'M12 5v14M5 12h14',
  tag: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01',
  stock: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  form: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9z',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  menu: 'M4 7h16M4 12h16M4 17h16',
}

function Ico({ name }) {
  return (
    <svg className="adl-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

const GROUPS = [
  { label: 'Ventes', items: [['/admin', 'Commandes', 'orders', true], ['/admin/clients', 'Clients', 'clients'], ['/admin/avis', 'Avis', 'reviews']] },
  { label: 'Catalogue', items: [['/admin/produits', 'Produits', 'products', true], ['/admin/produits/nouveau', 'Nouveau produit', 'plus'], ['/admin/rubriques', 'Rubriques', 'tag'], ['/admin/stock', 'Stock', 'stock']] },
  { label: 'Gestion', items: [['/admin/statistiques', 'Statistiques', 'chart'], ['/admin/comptabilite', 'Comptabilité', 'chart'], ['/admin/formulaires', 'Formulaires', 'form'], ['/admin/apparence', 'Apparence', 'sliders']] },
]

const TITLES = [
  ['/admin/produits/nouveau', 'Nouveau produit'], ['/admin/produits', 'Produits'], ['/admin/clients', 'Clients'],
  ['/admin/client', 'Client'], ['/admin/avis', 'Avis'], ['/admin/rubriques', 'Rubriques'], ['/admin/stock', 'Stock'],
  ['/admin/statistiques', 'Statistiques'], ['/admin/comptabilite', 'Comptabilité'], ['/admin/formulaires', 'Formulaires'], ['/admin/apparence', 'Apparence'],
  ['/admin/commande', 'Commande'], ['/admin/facture', 'Facture'],
]

export default function AdminLayout() {
  const [key, setKey] = useState(localStorage.getItem('adminKey') || '')
  const [input, setInput] = useState('')
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => setOpen(false), [pathname])

  function submit(e) {
    e.preventDefault()
    localStorage.setItem('adminKey', input)
    setKey(input)
  }

  function logout() {
    localStorage.removeItem('adminKey')
    setKey('')
  }

  if (!key) {
    return (
      <form onSubmit={submit} className="adm-login">
        <h2>Accès vendeuse</h2>
        <input type="password" placeholder="Clé admin" aria-label="Clé admin" autoComplete="current-password" value={input} onChange={(e) => setInput(e.target.value)} />
        <button type="submit">Se connecter</button>
      </form>
    )
  }

  const title = (TITLES.find(([p]) => pathname.startsWith(p)) || [null, 'Commandes'])[1]

  return (
    <div className="adl">
      <header className="adl-top">
        <Link to="/admin" className="adl-top-logo">Gemroot</Link>
        <span className="adl-top-title">{title}</span>
      </header>

      {open && <div className="adl-overlay" onClick={() => setOpen(false)} />}

      <aside className={`adl-side ${open ? 'open' : ''}`}>
        <button className="adl-close" onClick={() => setOpen(false)} aria-label="Fermer le menu">✕</button>
        <Link to="/admin" className="adl-logo">Gemroot</Link>
        <nav aria-label="Administration">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="adl-sec">{g.label}</p>
              {g.items.map(([to, label, icon, end]) => (
                <NavLink key={to} to={to} end={!!end}><Ico name={icon} />{label}</NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="adl-foot">
          <Link to="/">Voir la boutique</Link>
          <button onClick={logout}>Se déconnecter</button>
        </div>
      </aside>

      <section className="adl-content">
        <Outlet />
      </section>

      <nav className="adl-tabs" aria-label="Raccourcis">
        <NavLink to="/admin" end><Ico name="orders" />Commandes</NavLink>
        <NavLink to="/admin/produits"><Ico name="products" />Produits</NavLink>
        <NavLink to="/admin/stock"><Ico name="stock" />Stock</NavLink>
        <button type="button" onClick={() => setOpen(true)}><Ico name="menu" />Menu</button>
      </nav>
    </div>
  )
}

