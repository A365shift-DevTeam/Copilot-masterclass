import { useRef, useState } from 'react'
import { AppWindow, Bot, CalendarCheck, CircleCheck, CirclePlay, Clock, Crown, Gem, Image, Layers, Lock, MonitorPlay, Ticket } from 'lucide-react'
import { PRICE_LADDER } from '../data/content.js'
import { OfferCountdown, SalePrice } from './ui/SaleBanner.jsx'
import AppStack from './ui/AppStack.jsx'
import { startCheckout } from './CheckoutDialog.jsx'

const ICONS = {
  'monitor-play': MonitorPlay, 'circle-play': CirclePlay, image: Image,
  'calendar-check': CalendarCheck, bot: Bot, layers: Layers, gem: Gem,
}
const TAB_ICONS = { once: Ticket, single: AppWindow, bundle: Layers, master: Crown }
function TabIcon({ id }) {
  const Icon = TAB_ICONS[id]
  return <Icon className="pl-tab__icon" aria-hidden="true" />
}

function Offer({ ckey, name, includes, price, originalPrice, offer, url, duration, icon, logos, after, cta, featured }) {
  const Icon = ICONS[icon]
  // "stack" (chosen in the admin): the hero's stacked app logos, under the card text instead of on top.
  const stacked = icon === 'stack'
  const second = after && <img src={after} alt="" width="24" height="24" loading="lazy" />
  return (
    <li className={`pl-card${featured ? ' is-featured' : ''}${stacked ? ' pl-card--stack' : ''}`}>
      <div className="pl-card__top">
        {/* Top left: the card's icon + the "after" logo (Copilot unless changed in the admin);
            a stacked card has its logos below, so the after logo stands alone. */}
        <span className="pl-card__icon" aria-hidden="true">
          {stacked ? second : (
            <>
              {logos
                ? logos.map((src) => <img key={src} src={src} alt="" width="24" height="24" loading="lazy" />)
                : Icon && <Icon />}
              {second && <><span className="pl-card__plus">+</span>{second}</>}
            </>
          )}
        </span>
        {(offer || featured) && <span className="pl-card__tag">{offer ? offer.badge : 'Most popular'}</span>}
      </div>
      <h4 className="pl-card__name">{name}</h4>
      {/* One ticked point per line of the admin's "What's included". */}
      <ul className="pl-card__includes">
        {includes.split('\n').filter(Boolean).map((p) => <li key={p}><CircleCheck aria-hidden="true" />{p}</li>)}
      </ul>
      {stacked && <AppStack className="pl-card__stack" />}
      <div className="pl-card__price">
        <span className="pl-card__amount"><SalePrice price={price} originalPrice={originalPrice} /></span>
        <span className="pl-card__duration">{duration && <Clock aria-hidden="true" />}{duration}</span>
        {offer && <OfferCountdown endsAt={offer.endsAt} className="pl-card__countdown" />}
      </div>
      <a
        href={url ?? undefined} // none: the card pays on the site, and startCheckout opens its form
        target="_blank"
        rel="noopener noreferrer"
        className="pl-card__cta"
        onClick={(e) => startCheckout(e, ckey)}
        aria-label={`${cta}: ${name} (opens Razorpay store in a new tab)`}
      >
        {cta}
      </a>
    </li>
  )
}

export default function PriceLadder() {
  const [selected, setActive] = useState(0)
  const tabRefs = useRef([])
  // Cards hidden in the admin drop out; a tab left with none drops out too.
  const groups = PRICE_LADDER.map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden) })).filter((g) => g.items.length)
  const active = Math.min(selected, groups.length - 1)
  const group = groups[active]

  // Arrow keys / Home / End move between tabs (WAI-ARIA tabs pattern).
  const onTabKey = (e) => {
    const n = groups.length
    const next = { ArrowRight: active + 1, ArrowLeft: active - 1 + n, Home: 0, End: n - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const i = next % n
    setActive(i)
    tabRefs.current[i]?.focus()
  }

  if (!group) return null // every card hidden in the admin

  return (
    <section id="pricing" className="section pl">
      <div className="section-head">
        <h2 className="h2">Pricing</h2>
        <p>Start with one session or cover every Microsoft 365 app.</p>
      </div>

      <div className="pl__tabs" role="tablist" aria-label="Pricing categories" onKeyDown={onTabKey}>
        {groups.map((g, i) => (
          <button
            key={g.id}
            ref={(el) => { tabRefs.current[i] = el }}
            type="button"
            role="tab"
            id={`pl-tab-${g.id}`}
            aria-controls={`pl-panel-${g.id}`}
            aria-selected={active === i}
            tabIndex={active === i ? 0 : -1}
            className="pl-tab"
            onClick={() => setActive(i)}
          >
            {TAB_ICONS[g.id] && <TabIcon id={g.id} />}
            {g.name}
            <span className="pl-tab__count">{g.items.length}</span>
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`pl-panel-${group.id}`}
        aria-labelledby={`pl-tab-${group.id}`}
        className={`pl-panel pl-panel--${group.id}`}
      >
        <p className="pl-panel__blurb">{group.blurb}</p>
        <ul className="pl-panel__cards">
          {group.items.map(({ key: k, ...it }) => <Offer key={k ?? it.name} ckey={k} {...it} />)}
        </ul>
      </div>

      <p className="pl__note"><Lock aria-hidden="true" />Secure checkout through Razorpay. Enrol opens the store in a new tab.</p>
    </section>
  )
}
