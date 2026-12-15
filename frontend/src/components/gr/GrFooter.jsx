import { Link } from 'react-router-dom'

export default function GrFooter() {
  return (
    <footer className="gr-footer" id="contact">
      <div className="gr-footer-top">
        <div>
          <span className="gr-eyebrow">Prête à commencer ?</span>
          <h2 className="gr-title">Offrez à vos cheveux <em>le meilleur</em> de la terre.</h2>
        </div>
        <Link to="/produits" className="gr-btn gr-btn--lime">Voir la boutique →</Link>
      </div>

      <div className="gr-footer-grid">
        <div>
          <div className="gr-logo">Gem <em>Roots</em></div>
          <p style={{ marginTop: '0.8rem', maxWidth: '26rem' }}>
            Soins capillaires naturels, préparés avec des ingrédients simples pour nourrir, fortifier et faire pousser.
          </p>
        </div>
        <div>
          <h4>Boutique</h4>
          <Link to="/produits">Tous les produits</Link>
          <Link to="/panier">Mon panier</Link>
        </div>
        <div>
          <h4>Contact</h4>
          <a href="https://wa.me/24174873390" target="_blank" rel="noreferrer">WhatsApp +241 74 87 33 90</a>
          <p>Paiement à la livraison</p>
        </div>
      </div>

      <div className="gr-wordmark" aria-hidden="true">GEM ROOTS</div>
      <p className="gr-copy">© 2026 Gem Roots. Tous droits réservés.</p>
    </footer>
  )
}
