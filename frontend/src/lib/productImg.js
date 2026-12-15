import { getProductImage } from '../productImages'
import { CURRENCY } from '../config'

export const isUrl = (u) => /^(https?:)?\/\/|^\/api\/uploads\//.test(u || '')
export const productImg = (p) => (isUrl(p.image_url) ? p.image_url : getProductImage(p))
export const fmt = (n) => `${Number(n).toLocaleString('fr-FR')} ${CURRENCY}`
export const toLines = (t = '') => String(t || '').split('\n').map((s) => s.replace(/^\*\s*/, '').trim()).filter(Boolean)
export const splitBenefit = (l) => {
  const i = l.indexOf(':')
  return i > 0 && i < 40 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l]
}
