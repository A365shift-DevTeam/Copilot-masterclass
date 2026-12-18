import { useEffect, useRef, useState } from 'react'
import { ArrowDown, BookOpen, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { scrollToTarget } from '../hooks/useLenis.js'
import CopilotOrbit from './CopilotOrbit.jsx'
import TrainerProfile from './TrainerProfile.jsx'
import CourseDialog, { rippleClick } from './CourseDialog.jsx'
import { startCheckout } from './CheckoutDialog.jsx'
import { WEBINAR_DATE, HERO_PRICES, DATES, TESTIMONIALS, CHECKOUT } from '../data/content.js'
import SaleBanner, { SalePrice } from './ui/SaleBanner.jsx'
import AppStack from './ui/AppStack.jsx'

/* One date row. Every row beats in step: a row that appears later (once the admin dates load)
   starts part-way into the 2.4s cycle, fixed when it mounts, so all share the page's clock.
   Used only for the "New dates announced soon" line; real dates are DateLeaf cards. */
function DateRow({ text }) {
  const [delay] = useState(() => `-${Math.round(performance.now() % 2400)}ms`)
  return (
    <p className="hero__date" style={{ animationDelay: delay }}>
      <CalendarDays aria-hidden="true" />
      {text}
    </p>
  )
}

/* One webinar date as a wall-calendar leaf: month strip, big day, weekday and time, then Register.
   Register opens that date's registration (the site's form, else the date's own payment link, else
   the webinar's). A full date shows a greyed "Full" instead. */
function DateLeaf({ date }) {
  const url = date.url || HERO_PRICES[0].url
  // The site's form works without any link: a date with none still gets its button.
  const canRegister = url || CHECKOUT.webinar
  return (
    <li className={`leaf${date.full ? ' leaf--full' : ''}${date.featured ? ' leaf--featured' : ''}`}>
      <span className="leaf__mon">{date.mon} {date.year}</span>
      {/* The language decides which date people pick, so it gets the card's top-left corner. */}
      {date.language && <span className="leaf__lang">{date.language}</span>}
      <span className="leaf__day">{date.day}</span>
      <span className="leaf__wd">{date.weekday}</span>
      <span className="leaf__time">{date.time}</span>
      {date.price != null && <span className="leaf__price"><SalePrice price={date.price} /></span>}
      {date.full ? <span className="leaf__btn leaf__btn--full">Full</span>
        : canRegister && (
          <a href={url || '#'} target="_blank" rel="noopener noreferrer" className="leaf__btn"
            aria-label={`${date.button} for ${date.text}`} onClick={(e) => startCheckout(e, 'webinar', date.id)}>
            {date.button}
          </a>
        )}
    </li>
  )
}

/* "More programs": the app icons of the Pricing cards, stacked, with how many
   there are and where prices start. Pointing at it fans the icons out; it scrolls to Pricing. */
function MorePrograms({ onClick }) {
  const detail = 'Self-paced video courses · 9 programs from ₹1,999'

  return (
    <a href="#pricing" className="hero-more" onClick={onClick}>
      <AppStack />
      <span className="hero-more__text">
        <span className="hero-more__title">Learn Copilot 365 Online</span>
        <span className="hero-more__detail">{detail}</span>
      </span>
      <span className="hero-more__go" aria-hidden="true"><ArrowDown /></span>
    </a>
  )
}

/* One participant quote at a time from the admin's testimonials; the next fades in every 6s.
   The arrows step by hand and restart the 6s wait. A mouse resting on it holds the current one;
   reduced motion only changes on the arrows. */
function HeroTestimonial({ reducedMotion }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = TESTIMONIALS.length
  useEffect(() => {
    if (reducedMotion || paused || count < 2) return
    const id = setTimeout(() => setI((n) => (n + 1) % count), 6000)
    return () => clearTimeout(id)
  }, [reducedMotion, paused, count, i])
  const step = (d) => setI((n) => (n + d + count) % count)
  if (!count) return null // the admin saved an empty list
  const t = TESTIMONIALS[i % count]
  return (
    <figure className="hero-quote" onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)} onPointerLeave={() => setPaused(false)}>
      {/* The uploaded photo, else the male or female cartoon chosen in the admin (male when none was). */}
      <img className="hero-quote__photo" src={t.photo || `/assets/avatar-${t.avatar === 'female' ? 'female' : 'male'}.svg`} alt="" key={`p${i}`} width="48" height="48" />
      <div className="hero-quote__main">
        <div className="hero-quote__head">
          <div className="hero-quote__stars" aria-label={`Rated ${t.rating} out of 5`}>
            {Array.from({ length: 5 }, (_, n) => <span key={n} className={n < t.rating ? 'is-on' : undefined} aria-hidden="true">★</span>)}
          </div>
          {count > 1 && (
            <div className="hero-quote__nav">
              <button type="button" onClick={() => step(-1)} aria-label="Previous testimonial"><ChevronLeft /></button>
              <button type="button" onClick={() => step(1)} aria-label="Next testimonial"><ChevronRight /></button>
            </div>
          )}
        </div>
        <div className="hero-quote__body" key={i}>
          <blockquote>{t.quote}</blockquote>
          <figcaption><strong>{t.name}</strong>{t.role && <span> · {t.role}</span>}</figcaption>
        </div>
      </div>
    </figure>
  )
}

export default function Hero() {
  const scaleRef = useRef(null)
  const colRef = useRef(null)
  const orbitRef = useRef(null)
  // True when the hero shows two columns side by side. The grid stacks on
  // available width (auto-fit), not a fixed breakpoint, so measure it: the
  // trainer chip sits above the orbit when side by side, under the table when stacked.
  const [sideBySide, setSideBySide] = useState(false)

  useEffect(() => {
    const col = colRef.current
    const orbit = orbitRef.current
    if (!col || !orbit) return
    const check = () => setSideBySide(orbit.offsetLeft > col.offsetLeft + 40)
    const ro = new ResizeObserver(check)
    ro.observe(col.parentElement)
    check()
    return () => ro.disconnect()
  }, [])
  const [openRow, setOpenRow] = useState(null)
  const [reducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const onScroll = () => {
      const el = scaleRef.current
      if (!el) return
      // The shrink-on-scroll parallax only makes sense on desktop where the
      // orbit sits beside the text; on stacked mobile layouts it leaves the
      // animation small and offset while it is still in view.
      if (window.innerWidth < 820) {
        el.style.transform = 'none'
        el.style.opacity = '1'
        return
      }
      const y = window.scrollY
      const h = window.innerHeight
      const p = Math.min(1, Math.max(0, y / (h * 0.9)))
      el.style.transform = `scale(${1 - p * 0.16}) translateY(${-p * 40}px)`
      el.style.opacity = String(1 - p * 0.55)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // Opens the registration form when the webinar takes payment on the site; otherwise the link.
  const handleBtnClick = (e) => { rippleClick(e); startCheckout(e, 'webinar') }
  const goToPricing = (e) => {
    e.preventDefault()
    scrollToTarget('#pricing')
  }

  return (
    <section id="top" className="hero">
      <div className="hero__dots" />
      <div className="hero__glow" />

      <div className="hero__grid">
        <div className="hero__col" ref={colRef}>
          {/* Wrapped so the column's gap doesn't land between the heading and the date. */}
          <div className="hero__lead">
            <h1 className="hero__quote">
              <span className="hero__quote-line">Master Microsoft Copilot</span>
              <span className="hero__quote-line">
                <span className="hero__quote-gradient">Register Webinar Now</span>
              </span>
            </h1>
            <div className="hero__when">
              {DATES.length ? (
                <ul className="leaves" aria-label="Webinar dates">{DATES.map((d) => <DateLeaf key={d.id} date={d} />)}</ul>
              ) : <DateRow text={WEBINAR_DATE} />}
            </div>
            {/* The main offer (the one the Meta ads promote) sits up here, not in the table. */}
            <SaleBanner />
            {/* What the webinar adds, read just before the Register button. */}
            <div className="hero-perk hero-perk--coupon">
              {/* Kept out of the title: the title's clipped-text shine breaks animated children. */}
              <span className="hero-perk__free">FREE BONUS</span>
              <span className="hero-perk__icon" aria-hidden="true"><BookOpen /></span>
              <span>
                <strong className="hero-perk__title">Post-Training Prompt Guide</strong>
                <span className="hero-perk__text">A Copilot prompt guide will be provided free after the training.</span>
              </span>
            </div>
            <div className="hero__cta">
              <a href={HERO_PRICES[0].url} target="_blank" rel="noopener noreferrer" className="btn-primary" onClick={handleBtnClick}>
                Register Now – <span className="btn-price-highlight"><SalePrice price={HERO_PRICES[0].price} originalPrice={HERO_PRICES[0].originalPrice} /></span>
                <span className="btn-shine" aria-hidden="true" />
              </a>
              <button type="button" className="hero__details-btn" onClick={() => setOpenRow(0)}>
                View details
              </button>
            </div>
          </div>

          {/* The programs bar (takes the viewer to Pricing) with the testimonial under it, at its width. */}
          <div className="hero-dock">
            <MorePrograms onClick={goToPricing} />
            <HeroTestimonial reducedMotion={reducedMotion} />
          </div>

          {!sideBySide && <TrainerProfile />}

          <CourseDialog course={openRow !== null ? HERO_PRICES[openRow] : null} onClose={() => setOpenRow(null)} />
        </div>

        <div className="hero__orbit-wrap" ref={orbitRef}>
          {sideBySide && <TrainerProfile />}
          <div className="hero__orbit-scale" ref={scaleRef}>
            <CopilotOrbit />
          </div>
        </div>
      </div>
    </section>
  )
}
