import { PRICE_LADDER } from '../../data/content.js'

const APP_ICON = (app) => `https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/microsoft-365/${app}.svg`
const FALLBACK_LOGOS = ['excel', 'word', 'powerpoint', 'teams'].map(APP_ICON)

/* The app icons of the Pricing cards stacked like a deck (tilted, overlapping), the first four
   and "+N" for the rest. Used by the hero's "Learn Copilot 365 Online" box and the One-time access cards;
   styled by .hero-more__app, and the parent fans them out on hover. */
export default function AppStack({ className = '' }) {
  const items = PRICE_LADDER.flatMap((g) => g.items).filter((p) => !p.hidden && p.key !== 'webinar')
  const logos = [...new Set(items.flatMap((p) => (p.apps ? p.logos : [])))]
  const shown = (logos.length ? logos : FALLBACK_LOGOS).slice(0, 4)
  const extra = items.length - shown.length

  return (
    <span className={`hero-more__stack ${className}`} aria-hidden="true">
      {shown.map((src, i) => (
        <span key={src} className="hero-more__app" style={{ '--i': i }}>
          <img src={src} alt="" width="22" height="22" loading="lazy" />
        </span>
      ))}
      {extra > 0 && <span className="hero-more__app hero-more__app--count" style={{ '--i': shown.length }}>+{extra}</span>}
    </span>
  )
}
