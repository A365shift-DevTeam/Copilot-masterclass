import { useEffect, useState } from 'react'
import { CONTACT, NAV_FORM, NAV_LINKS } from '../data/content.js'
import { HOME, sectionHref } from '../utils/route.js'

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function initialTheme() {
  try {
    const saved = localStorage.getItem('theme-pref')
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* storage unavailable */ }
  // Light by default, matching the pre-paint script in index.html. Keep the two
  // in step: if they disagree, the page flips theme on mount.
  return 'light'
}

export default function Navbar() {
  const [solid, setSolid] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('theme-pref', theme) } catch { /* storage unavailable */ }
  }, [theme])

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onResize = () => {
      // Same widths as the burger in styles.css: the form button needs it sooner.
      if (window.innerWidth > (NAV_FORM ? 1320 : 1024)) setMenuOpen(false)
    }
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const close = () => setMenuOpen(false)
  // Web links open in a new tab; mailto:, tel: and #section stay in this one.
  const external = CONTACT.url.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {}

  return (
    <>
      <nav className={`nav${solid ? ' solid' : ''}${NAV_FORM ? ' nav--form' : ''}`}>
        <a href={sectionHref('#top')} aria-label="AmBot365 home" style={{ display: 'flex', alignItems: 'center' }}>
          <span className="nav__logo-plate">
            <img src="/assets/logo-horizontal.webp" alt="AmBot365 — RPA & Digital IT Solutions" width="124" height="30" fetchpriority="high" />
          </span>
        </a>
        <div className="nav__right">
          <div className="nav__links">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={sectionHref(l.href)}>{l.label}</a>
            ))}
          </div>
          <button
            className="theme-toggle"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            className={`nav__menu-btn${menuOpen ? ' open' : ''}`}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span className="nav__burger"><span /><span /><span /></span>
          </button>
          <a href={sectionHref(CONTACT.url)} {...external} className="nav__cta">{CONTACT.label}</a>
          {NAV_FORM && <a href={`${HOME}${NAV_FORM.slug}`} className="nav__cta nav__cta--form">{NAV_FORM.label}</a>}
        </div>
      </nav>

      <div className={`menu-panel${menuOpen ? ' open' : ''}`}>
        {NAV_LINKS.map((l) => (
          <a key={l.href} href={sectionHref(l.href)} onClick={close}>{l.label}</a>
        ))}
        <a href={sectionHref(CONTACT.url)} {...external} className="menu-panel__cta" onClick={close}>{CONTACT.label}</a>
        {NAV_FORM && <a href={`${HOME}${NAV_FORM.slug}`} className="menu-panel__cta" onClick={close}>{NAV_FORM.label}</a>}
      </div>
    </>
  )
}
