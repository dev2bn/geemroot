import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export default function Reveal({ as: Tag = 'div', delay = 0, y = 40, children, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y },
      { opacity: 1, y: 0, duration: 1.1, delay, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true } }
    )
    return () => { tween.scrollTrigger?.kill(); tween.kill() }
  }, [delay, y])
  return <Tag ref={ref} {...rest}>{children}</Tag>
}
