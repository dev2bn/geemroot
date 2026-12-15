import { useEffect } from 'react'
import CartLegacy from '../../pages/CartLegacy.jsx'

export default function GrCartDrawer({ open, onClose }) {
  useEffect(() => {
    if (!open) return
    const key = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [open, onClose])

  return (
    <div className={`gr-drawer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="gr-drawer-back" onClick={onClose} />
      <aside className="gr-drawer-panel" role="dialog" aria-modal="true" aria-label="Panier">
        <div className="gr-drawer-head">
          <span>Votre panier</span>
          <button type="button" onClick={onClose} aria-label="Fermer">&times;</button>
        </div>
        <div className="gr-drawer-body gr-legacy" data-lenis-prevent>
          {open && <CartLegacy />}
        </div>
      </aside>
    </div>
  )
}
