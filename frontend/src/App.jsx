import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import Overview from './components/Overview.jsx'
import CopilotStudio from './components/CopilotStudio.jsx'
import Benefits from './components/Benefits.jsx'
import Speaker from './components/Speaker.jsx'
import PriceLadder from './components/PriceLadder.jsx'
import TabPreviews from './components/TabPreviews.jsx'
import Footer from './components/Footer.jsx'
import StickyRevealFooter from './components/ui/StickyRevealFooter.jsx'
import SeatScrollExperience from './components/SeatScrollExperience.jsx'
import Preloader from './components/Preloader.jsx'
import LogoTraveller from './components/LogoTraveller.jsx'
import { memo, useEffect } from 'react'
import useLenis, { scrollToTarget } from './hooks/useLenis.js'
import useSitePreload from './hooks/useSitePreload.js'
import { IS_COURSES } from './utils/route.js'
import { version, failed } from './data/siteData.js'
import SiteUnavailable from './components/SiteUnavailable.jsx'
import CheckoutDialog from './components/CheckoutDialog.jsx'
import { OfferPopup, PromoStrip } from './components/ui/OfferPromo.jsx'
import WhatsAppFloat from './components/ui/WhatsAppFloat.jsx'

/* Everything except the preloader. useSitePreload updates `progress` on each
   loaded asset and flips `done` at release; without memo every one of those
   re-rendered the whole page, which showed up as a 1s main-thread task on
   mobile. Nothing in here reads that state. `version` changes only when the
   admin's prices, dates and offers (re)load, which must re-render every section. */
const Page = memo(function Page({ version }) {
  // Flags each section while it is well off screen, so styles.css pauses its looping animations.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.toggleAttribute('data-offscreen', !e.isIntersecting)),
      { rootMargin: '300px 0px' }
    )
    document.querySelectorAll('.page-stack > *').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [version])

  return (
    <>
      <Navbar />

      {/* Opaque and stacked above the footer, which is pinned behind it —
          without both, the footer would show through the whole page. */}
      {IS_COURSES ? (
      <div className="page-stack page-stack--courses">
        <PriceLadder courses />
        <TabPreviews courses />
      </div>
      ) : (
      <div className="page-stack">
        <Hero />
        <PriceLadder />
        <TabPreviews />
        <Overview />
        <CopilotStudio />
        <SeatScrollExperience />
        <Benefits />
        {/* Feedback is no longer its own section — it runs as a strip at the
            bottom of Speaker. */}
        <Speaker />
      
      </div>
      )}

      {/* Outside .page-stack and any transformed ancestor, so its document
          coordinates are the page's own. */}
      {!IS_COURSES && <LogoTraveller />}

      <StickyRevealFooter>
        <Footer />
      </StickyRevealFooter>
    </>
  )
})

export default function App() {
  // Order matters: useLenis creates the instance that useSitePreload stops
  // while it holds the page, and hooks in one component run in call order.
  useLenis()
  const { progress, done } = useSitePreload()

  // A link from /courses to a home section (/#speaker): the section exists only once the page is
  // released, too late for the browser's own jump.
  useEffect(() => {
    const el = done && document.getElementById(window.location.hash.slice(1))
    if (el) scrollToTarget(el)
  }, [done])

  // Prices, links and cards only come from the admin API: no page without them.
  if (failed) return <SiteUnavailable />
  return (
    <div style={{ overflowX: 'clip', overflowY: 'visible' }}>
      <Preloader progress={progress} done={done} />
      {version > 0 && (
        <>
          <Page version={version} />
          {/* Outside the memoised Page: it opens over whatever section the button was in. */}
          <CheckoutDialog />
          {/* A running offer: the strip above the navbar, and the popup once the page is ready. */}
          <PromoStrip />
          <OfferPopup ready={done} />
          <WhatsAppFloat />
        </>
      )}
    </div>
  )
}
