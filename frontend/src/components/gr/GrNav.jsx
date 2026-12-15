import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/tokens.css'
import '../../styles/home.css'
import '../../styles/premium.css'
import { useCart } from '../../cart.jsx'
import { useSettings } from '../../settings.js'
import GrCartDrawer from './GrCartDrawer'

export default function GrNav() {
  const { count } = useCart()
  const settings = useSettings()
  const [scrolled, setScrolled] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  useEffect(() => {
    const o = () => setCartOpen(true)
    window.addEventListener('gr:open-cart', o)
    return () => window.removeEventListener('gr:open-cart', o)
  }, [])

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 30)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const [first, ...rest] = (settings.logo_text || 'Gem Roots').split(' ')
  const openCart = () => window.dispatchEvent(new Event('gr:open-cart'))

  return (
    <>
    <header className={`gr-bar ${scrolled ? 'is-scrolled' : ''}`}>
      <nav className="gr-bar-links">
        <Link to="/produits">Boutique</Link>
        <a href="#contact">Contact</a>
      </nav>
      <Link to="/" className="gr-bar-brand" aria-label="Accueil">
        <span className="gr-bar-dot" />
        {first}
        {rest.length > 0 && <em>{rest.join(' ')}</em>}
      </Link>
      <div className="gr-bar-right">
        <Link to="/produits" className="gr-bar-shop">Boutique</Link>
        <button type="button" className="gr-bar-cart" onClick={openCart}>
          Panier{count > 0 && <span className="gr-bar-badge">{count}</span>}
        </button>
      </div>
    </header>
      <GrCartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  )
}

