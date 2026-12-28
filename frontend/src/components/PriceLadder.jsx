import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AppWindow, ArrowRight, Bot, CalendarCheck, CircleCheck, CirclePlay, Clock, Crown, Gem, Image, Layers, Lock, MonitorPlay, Play, Ticket, X } from 'lucide-react'
import { pageTabs } from '../data/content.js'
import { COURSES_URL } from '../utils/route.js'
import { OfferCountdown, SalePrice } from './ui/SaleBanner.jsx'
import AppStack from './ui/AppStack.jsx'
import { startCheckout } from './CheckoutDialog.jsx'
import { embedUrl, posterUrl, videoOrigins } from '../utils/videoEmbed.js'

const ICONS = {
  'monitor-play': MonitorPlay, 'circle-play': CirclePlay, image: Image,
  'calendar-check': CalendarCheck, bot: Bot, layers: Layers, gem: Gem,
}
export const TAB_ICONS = { once: Ticket, single: AppWindow, bundle: Layers, master: Crown }
// Opens the connections to the video's hosts once, on hover/focus, so the player starts faster on click.
const warmed = new Set()
export function warmUp(link) {
  for (const href of videoOrigins(link)) {
    if (warmed.has(href)) continue
    warmed.add(href)
    document.head.append(Object.assign(document.createElement('link'), { rel: 'preconnect', href }))
  }
}

// Inside Dialog.Content, so it mounts fresh (spinner back on) each time the popup opens.
export function PreviewPlayer({ name, link }) {
  const [ready, setReady] = useState(false)
  const embed = embedUrl(link)
  const poster = posterUrl(link)
  return (
    <div className={`pl-preview__video${ready ? ' is-ready' : ''}`} style={poster ? { backgroundImage: `url(${poster})` } : undefined}>
      {!ready && <span className="pl-preview__spinner" role="status" aria-label="Loading video" />}
      {embed
        ? <iframe src={embed} title={`${name} preview video`} onLoad={() => setReady(true)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        : <video src={link} controls autoPlay playsInline preload="auto" onCanPlay={() => setReady(true)} onError={() => setReady(true)} />}
    </div>
  )
}

function PreviewDialog({ name, link, open, onOpenChange }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="legal-dialog__overlay" />
        <Dialog.Content className="legal-dialog pl-preview" aria-describedby={undefined}>
          <header className="legal-dialog__header">
            <Dialog.Title className="legal-dialog__title">{name}: preview</Dialog.Title>
            <Dialog.Close className="legal-dialog__close" aria-label="Close"><X size={16} aria-hidden /></Dialog.Close>
          </header>
          <PreviewPlayer name={name} link={link} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Offer({ ckey, name, includes, price, originalPrice, offer, url, duration, icon, logos, after, cta, featured, preview }) {
  const [playing, setPlaying] = useState(false)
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
        <span className="pl-card__corner">
          {(offer || featured) && <span className="pl-card__tag">{offer ? offer.badge : 'Most popular'}</span>}
          {preview && (
            <button type="button" className="pl-card__preview" onClick={() => setPlaying(true)}
              onPointerEnter={() => warmUp(preview)} onFocus={() => warmUp(preview)} onTouchStart={() => warmUp(preview)} aria-label={`Preview: ${name}`}>
              <span className="pl-card__preview-dot" aria-hidden="true"><Play /></span>Preview
            </button>
          )}
        </span>
      </div>
      {preview && <PreviewDialog name={name} link={preview} open={playing} onOpenChange={setPlaying} />}
      <h4 className="pl-card__name">{name}</h4>
      {/* One ticked point per line of the admin's "What's included". */}
      <ul className="pl-card__includes">
        {includes.split('\n').filter(Boolean).map((p) => <li key={p}><CircleCheck aria-hidden="true" />{p}</li>)}
      </ul>
      {stacked && <AppStack card className="pl-card__stack" />}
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

// `courses`: the /courses page's tabs and heading; otherwise the home page's Pricing section.
export default function PriceLadder({ courses = false }) {
  const [selected, setActive] = useState(0)
  const tabRefs = useRef([])
  const groups = pageTabs(courses)
  const tabbed = groups.length > 1 // a single group needs no tab bar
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
        {courses ? <h1 className="h2">Copilot Courses</h1> : <h2 className="h2">Pricing</h2>}
        <p>{courses ? 'Learn one app, build related skills, or cover every Microsoft 365 app.' : 'Start with one session, or browse all our courses.'}</p>
      </div>

      {tabbed && <div className="pl__tabs" role="tablist" aria-label="Pricing categories" onKeyDown={onTabKey}>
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
            {g.name}
            <span className="pl-tab__count">{g.items.length}</span>
          </button>
        ))}
      </div>}

      <div
        {...(tabbed && { role: 'tabpanel', 'aria-labelledby': `pl-tab-${group.id}` })}
        id={`pl-panel-${group.id}`}
        className={`pl-panel pl-panel--${group.id}`}
      >
        <p className="pl-panel__blurb">{group.blurb}</p>
        <ul className="pl-panel__cards">
          {group.items.map(({ key: k, ...it }) => <Offer key={k ?? it.name} ckey={k} {...it} />)}
        </ul>
      </div>

      {!courses && <a href={COURSES_URL} className="pl__all">View all courses <ArrowRight aria-hidden="true" /></a>}

      <p className="pl__note"><Lock aria-hidden="true" />Secure checkout through Razorpay. Enrol opens the store in a new tab.</p>
    </section>
  )
}
