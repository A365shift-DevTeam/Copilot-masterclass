import { PRICE_LADDER } from '../../data/content.js'

const APP_ICON = (app) => `https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/microsoft-365/${app}.svg`
const FALLBACK_LOGOS = ['excel', 'word', 'powerpoint', 'teams'].map(APP_ICON)

/* App icons stacked like a deck (tilted, overlapping). The hero's "Learn Copilot 365 Online" box shows the
   Pricing cards' apps, the first four and "+N" for the rest; a pricing card (`card`) shows Excel, Word and
   PowerPoint, as in the admin's preview. Styled by .hero-more__app, and the parent fans them out on hover. */
export default function AppStack({ className = '', card = false }) {
  const items = PRICE_LADDER.flatMap((g) => g.items).filter((p) => !p.hidden && p.key !== 'webinar')
  const logos = [...new Set(items.flatMap((p) => (p.apps ? p.logos : [])))]
  const shown = card ? FALLBACK_LOGOS.slice(0, 3) : (logos.length ? logos : FALLBACK_LOGOS).slice(0, 4)
  const extra = card ? 0 : items.length - shown.length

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
