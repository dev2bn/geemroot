import { useEffect } from 'react'
import '../../styles/tokens.css'
import '../../styles/home.css'
import '../../styles/premium.css'
import SmoothScroll from '../../lib/SmoothScroll'
import GrNav from './GrNav'
import GrFooter from './GrFooter'

export default function GrShell({ children }) {
  useEffect(() => {
    document.body.classList.add('gr-body')
    return () => document.body.classList.remove('gr-body')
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
