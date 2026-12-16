import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '../styles/tokens.css'
import '../styles/home.css'
import SmoothScroll from '../lib/SmoothScroll'
import Reveal from '../lib/Reveal'
import GrNav from '../components/gr/GrNav'
import GrFooter from '../components/gr/GrFooter'
import GrProductCard from '../components/gr/GrProductCard'
import heroFallback from '../assets/products/banner.png'
import { useSettings } from '../settings.js'
import { useCart } from '../cart.jsx'
import { productImg, isUrl, fmt } from '../lib/productImg.js'

gsap.registerPlugin(ScrollTrigger)

const INGREDIENTS = ['Miel', 'Avocat', 'Moringa', 'Coco', 'Karité', 'Citron', 'Banane', 'Œuf']

const VALUES = [
  { n: '01', t: 'Naturel', d: 'Miel, avocat, moringa, karité : des ingrédients simples et reconnaissables.' },
  { n: '02', t: 'Fait avec soin', d: 'Des formules préparées avec attention, pensées pour le cuir chevelu et les longueurs.' },
  { n: '03', t: 'Livré chez vous', d: 'Commande en quelques clics, confirmation sur WhatsApp, paiement à la livraison.' },
]

const RITUAL = [
  { n: '01', t: 'Purifier', d: 'Un shampooing doux qui nettoie le cuir chevelu sans décaper la fibre.', cat: 'Shampooing' },
  { n: '02', t: 'Nourrir', d: "Un masque à l'avocat posé 10 à 15 minutes pour assouplir et démêler.", cat: "Masque d'avocat" },
  { n: '03', t: 'Sceller', d: "Une huile ou un beurre pour garder l'hydratation et protéger vos longueurs.", cat: 'Huiles et Beurres Capillaires' },
]

const toLines = (t = '') => t.split('\n').map((s) => s.replace(/^\*\s*/, '').trim()).filter(Boolean)
const splitBenefit = (l) => {
  const i = l.indexOf(':')
  return i > 0 && i < 40 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l]
}

export default function Home() {
  const settings = useSettings()
  const { add } = useCart()
  const navigate = useNavigate()
  const root = useRef(null)
  const [products, setProducts] = useState([])
  const [comments, setComments] = useState([])
  const [tab, setTab] = useState('all')
  const [openCat, setOpenCat] = useState(null)

  useEffect(() => {
    document.body.classList.add('gr-body')
    return () => document.body.classList.remove('gr-body')
  }, [])

  useEffect(() => {
    fetch('/api/products')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setProducts(Array.isArray(d) ? d : []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!products.length) return
    Promise.all(
      products.slice(0, 9).map((p) =>
        fetch(`/api/comments/${p.id}`).then((r) => (r.ok ? r.json() : [])).catch(() => [])
      )
    ).then((all) => setComments(all.flat().filter((c) => c && c.content).slice(0, 3)))
  }, [products])

  const families = useMemo(() => {
    const map = new Map()
    for (const p of products) {
      if (!p.category) continue
      if (!map.has(p.category)) map.set(p.category, [])
      map.get(p.category).push(p)
    }
    return [...map.entries()]
  }, [products])

  const star = useMemo(
    () => products.find((p) => /moringa/i.test(p.name) && p.stock > 0) || products[0],
    [products]
  )

  const heroCards = useMemo(
    () => [...products].filter((p) => p.stock > 0).sort((a, b) => b.id - a.id).slice(0, 3),
    [products]
  )

  const tabs = useMemo(
    () => [{ key: 'all', label: 'Tous' }, { key: 'new', label: 'Nouveautés' }, ...families.map(([n]) => ({ key: n, label: n }))],
    [families]
  )

  const shown = useMemo(() => {
    if (tab === 'all') return products
    if (tab === 'new') {
      return [...products].sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id).slice(0, 4)
    }
    return products.filter((p) => p.category === tab)
  }, [products, tab])

  const current = openCat === null ? families[0]?.[0] : openCat

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from('.gr-hero .gr-mask > span', { yPercent: 115, duration: 1.4, ease: 'power4.out', stagger: 0.14, delay: 0.2 })
      gsap.from('.gr-hero .gr-eyebrow, .gr-hero-text p, .gr-hero-text .gr-btn', { opacity: 0, y: 20, duration: 1.1, ease: 'power3.out', delay: 0.8, stagger: 0.1 })
    }, root)
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    if (!settings.hero_image) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from('.gr-hero-media img', { scale: 1.15, duration: 2.2, ease: 'power3.out' })
      gsap.to('.gr-hero-media img', {
        yPercent: 10, ease: 'none',
        scrollTrigger: { trigger: '.gr-hero', start: 'top top', end: 'bottom top', scrub: true },
      })
    }, root)
    return () => ctx.revert()
  }, [settings.hero_image])
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 500)
    return () => clearTimeout(t)
  }, [products, comments])

  const orderStar = () => {
    add(star, 1)
    navigate('/panier')
  }

  const heroImg = settings.hero_image || ''
  const benefits = star ? toLines(star.benefits_text).slice(0, 3) : []
  const ingredients = star ? toLines(star.ingredients_text) : []

  return (
    <div className="gr" ref={root}>
      <SmoothScroll />
      <GrNav />

      {/* HERO */}
      <section className="gr-hero">
        <div className="gr-hero-media" style={{ background: '#232b12' }}>{heroImg && <img src={heroImg} alt="" fetchPriority="high" decoding="async" />}</div>
        <div className="gr-hero-text">
          <span className="gr-eyebrow">Gem Roots · Soins capillaires naturels</span>
          <h1 className="gr-display">
            <span className="gr-mask"><span>Des cheveux forts,</span></span>
            <span className="gr-mask"><span><em>naturellement.</em></span></span>
          </h1>
          <p>Huiles, masques et beurres préparés avec des ingrédients simples. Livrés chez vous, payés à la livraison.</p>
          <Link to="/produits" className="gr-btn gr-btn--lime">Découvrir la boutique →</Link>
        </div>
        <div className="gr-hero-cards">
          {heroCards.map((p, i) => (
            <Link to={`/produit/${p.id}`} className="gr-mini" key={p.id} style={{ '--i': i }}>
              <div className="gr-mini-img">
                <img src={productImg(p)} alt="" />
                <span className="gr-mini-go">&#8599;</span>
              </div>
              <div className="gr-mini-body">
                {p.category && <small>{p.category}</small>}
                <b>{p.name}</b>
                <em>{fmt(p.price)}</em>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* INTRO */}
      <section className="gr-section">
        <div className="gr-wrap">
          <Reveal y={24}>
            <h2 className="gr-title gr-center-title">Des soins pensés pour l'éclat <em>de vos racines</em></h2>
          </Reveal>
          <div className="gr-intro">
            <Reveal y={24}>
              <p>Chez Gem Roots, le soin capillaire doit être simple, efficace et agréable. Nos recettes associent miel, avocat, moringa et karité pour nourrir le cuir chevelu et protéger vos longueurs.</p>
            </Reveal>
            <div className="gr-arch">{star && <img src={productImg(star)} alt={star.name} />}</div>
            <div className="gr-stats">
              <div className="gr-stat"><b>{products.length || '–'}</b><span>Soins naturels</span></div>
              <div className="gr-stat"><b>{families.length || '–'}</b><span>Rubriques</span></div>
              <div className="gr-stat"><b>100%</b><span>Ingrédients naturels</span></div>
            </div>
          </div>
          <div className="gr-values">
            {VALUES.map((v, i) => (
              <Reveal className="gr-value" key={v.n} delay={i * 0.08} y={24}>
                <small>{v.n}</small>
                <h3>{v.t}</h3>
                <p>{v.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ACCORDEON */}
      {families.length > 0 && (
        <section className="gr-section gr-band" id="essentiels">
          <div className="gr-wrap gr-acc-wrap">
            <div>
              <span className="gr-eyebrow">Les rubriques</span>
              <h2 className="gr-title">Trouvez votre soin <em>essentiel</em></h2>
              <p>Du shampooing purifiant au masque nourrissant, choisissez la rubrique qui correspond à votre routine.</p>
            </div>
            <div>
              {families.map(([name, list], i) => (
                <div className={`gr-acc ${current === name ? 'is-open' : ''}`} key={name}>
                  <button className="gr-acc-head" onClick={() => setOpenCat(current === name ? '' : name)} aria-expanded={current === name}>
                    <span className="gr-acc-n">{String(i + 1).padStart(2, '0')}</span>
                    <span className="gr-acc-name">{name}</span>
                    <span className="gr-acc-ico">+</span>
                  </button>
                  <div className="gr-acc-body">
                    <div className="gr-acc-inner">
                      <div className="gr-acc-thumbs">
                        {list.slice(0, 3).map((p) => (
                          <Link to={`/produit/${p.id}`} className="gr-thumb" key={p.id}>
                            <div className="gr-thumb-img">
                              <img src={productImg(p)} alt="" loading="lazy" />
                              <span className="gr-thumb-go">&#8599;</span>
                            </div>
                            <div className="gr-thumb-body">
                              <b>{p.name}</b>
                              <em>{fmt(p.price)}</em>
                            </div>
                          </Link>
                        ))}
                      </div>
                      <Link to={`/produits?rubrique=${encodeURIComponent(name)}`} className="gr-btn gr-btn--lime">Voir la rubrique →</Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PRODUITS */}
      <section className="gr-section">
        <div className="gr-wrap">
          <div className="gr-prod-head">
            <div>
              <span className="gr-eyebrow">La boutique</span>
              <h2 className="gr-title">Nos soins <em>essentiels</em></h2>
            </div>
            <div className="gr-tabs">
              {tabs.map((t) => (
                <button key={t.key} className={`gr-tab ${tab === t.key ? 'is-on' : ''}`} onClick={() => setTab(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="gr-grid">
            {shown.map((p, i) => <GrProductCard key={`${tab}-${p.id}`} p={p} i={i} />)}
          </div>
          <div className="gr-more">
            <Link to="/produits" className="gr-btn">Toute la boutique →</Link>
          </div>
        </div>
      </section>

      {/* PRODUIT PHARE */}
      {star && (
        <section className="gr-section gr-band">
          <div className="gr-wrap gr-star">
            <div className="gr-star-media"><img src={productImg(star)} alt={star.name} /></div>
            <div className="gr-star-body">
              <div>
                <span className="gr-eyebrow">Le produit phare</span>
                <h2 className="gr-title" style={{ margin: '.2rem 0 .6rem' }}>{star.name}</h2>
                <div className="gr-price">{fmt(star.price)}</div>
              </div>
              <p className="gr-lead">{star.description}</p>
              <div>
                {benefits.map((b, i) => {
                  const [t, d] = splitBenefit(b)
                  return (
                    <div className="gr-benefit" key={i}>
                      {t ? <><b>{t}</b><span>{d}</span></> : <b>{d}</b>}
                    </div>
                  )
                })}
              </div>
              {ingredients.length > 0 && (
                <div className="gr-chips">{ingredients.map((x, i) => <span className="gr-chip" key={i}>{x}</span>)}</div>
              )}
              <div className="gr-actions">
                <button className="gr-btn gr-btn--olive" onClick={orderStar} disabled={star.stock < 1}>
                  {star.stock < 1 ? 'Rupture' : 'Commander'}
                </button>
                <Link to={`/produit/${star.id}`} className="gr-btn">Voir la fiche</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* RITUEL */}
      <section className="gr-section">
        <div className="gr-wrap">
          <Reveal y={24} className="gr-prod-head">
            <div>
              <span className="gr-eyebrow">Le rituel</span>
              <h2 className="gr-title">Trois gestes, des cheveux <em>transformés</em></h2>
            </div>
          </Reveal>
          <div className="gr-ritual">
            {RITUAL.map((s, i) => (
              <Reveal className="gr-step" key={s.n} delay={i * 0.08} y={24}>
                <div className="gr-step-n">{s.n}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
                <Link to={`/produits?rubrique=${encodeURIComponent(s.cat)}`}>Voir les produits</Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <div className="gr-marquee" aria-hidden="true">
        <div className="gr-marquee-track">
          {[...INGREDIENTS, ...INGREDIENTS].map((x, i) => <span key={i}>{x}</span>)}
        </div>
      </div>

      {/* AVIS */}
      {comments.length > 0 && (
        <section className="gr-section">
          <div className="gr-wrap">
            <Reveal y={24} className="gr-prod-head">
              <div>
                <span className="gr-eyebrow">Avis clients</span>
                <h2 className="gr-title">Elles en parlent <em>mieux que nous</em></h2>
              </div>
            </Reveal>
            <div className="gr-reviews">
              {comments.map((c, i) => (
                <Reveal className="gr-review" key={c.id} delay={i * 0.08} y={24}>
                  <p>« {c.content} »</p>
                  <small>{c.author_name}</small>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <GrFooter />
    </div>
  )
}





