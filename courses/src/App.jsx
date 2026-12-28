import { memo, useEffect } from 'react'
import Navbar from '../../frontend/src/components/Navbar.jsx'
import PriceLadder from '../../frontend/src/components/PriceLadder.jsx'
import TabPreviews from '../../frontend/src/components/TabPreviews.jsx'
import Footer from '../../frontend/src/components/Footer.jsx'
import StickyRevealFooter from '../../frontend/src/components/ui/StickyRevealFooter.jsx'
import Preloader from '../../frontend/src/components/Preloader.jsx'
import SiteUnavailable from '../../frontend/src/components/SiteUnavailable.jsx'
import CheckoutDialog from '../../frontend/src/components/CheckoutDialog.jsx'
import { OfferPopup, PromoStrip } from '../../frontend/src/components/ui/OfferPromo.jsx'
import WhatsAppFloat from '../../frontend/src/components/ui/WhatsAppFloat.jsx'
import useLenis from '../../frontend/src/hooks/useLenis.js'
import useSitePreload from '../../frontend/src/hooks/useSitePreload.js'
import { version, failed } from '../../frontend/src/data/siteData.js'

// Memoised so the preloader's progress doesn't re-render it; `version` changes when the admin's values (re)load.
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
      <div className="page-stack page-stack--courses">
        <PriceLadder courses />
        <TabPreviews courses />
      </div>
      <StickyRevealFooter>
        <Footer />
      </StickyRevealFooter>
    </>
  )
})

export default function App() {
  // Order matters: useLenis creates the instance that useSitePreload stops while it holds the page.
  useLenis()
  const { progress, done } = useSitePreload()

  // Prices, links and cards only come from the admin API: no page without them.
  if (failed) return <SiteUnavailable />
  return (
    <div style={{ overflowX: 'clip', overflowY: 'visible' }}>
      <Preloader progress={progress} done={done} />
      {version > 0 && (
        <>
          <Page version={version} />
          <CheckoutDialog />
          <PromoStrip />
          <OfferPopup ready={done} />
          <WhatsAppFloat />
        </>
      )}
    </div>
  )
}
