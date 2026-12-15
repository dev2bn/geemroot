import { useEffect, useState } from 'react'
import '../../styles/tokens.css'
import '../../styles/home.css'
import '../../styles/premium.css'
import SmoothScroll from '../../lib/SmoothScroll'
import GrNav from './GrNav'
import GrFooter from './GrFooter'

export default function GrShell({ children }) {
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => {
    document.body.classList.add('gr-body')
    return () => document.body.classList.remove('gr-body')
  }, [])

  useEffect(() => {
    const o = () => setCartOpen(true)
    window.addEventListener('gr:open-cart', o)
    return () => window.removeEventListener('gr:open-cart', o)
  }, [])

  return (
    <div className="gr">
      <SmoothScroll />
      <GrNav />
      <main className="gr-page">{children}</main>
      <GrFooter />
    </div>
  )
}

