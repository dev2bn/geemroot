import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/tokens.css'
import '../../styles/home.css'
import '../../styles/premium.css'
import { useCart } from '../../cart.jsx'
import { useSettings } from '../../settings.js'

export default function GrNav() {
  const { count } = useCart()
  const settings = useSettings()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 30)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const [first, ...rest] = (settings.logo_text || 'Gem Roots').split(' ')

  return (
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
        <Link to="/panier" className="gr-bar-cart">
          Panier{count > 0 && <span className="gr-bar-badge">{count}</span>}
        </Link>
      </div>
    </header>
  )
}
