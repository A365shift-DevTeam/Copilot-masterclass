import { useEffect, useRef } from 'react'
import { Check, ChevronRight, Mail } from 'lucide-react'
import { FOOTER, WHATSAPP_COMMUNITY_URL } from '../data/content.js'
import Confetti from '../components/ui/motion-confetti.tsx'
import WhatsAppIcon from '../components/ui/WhatsAppIcon.jsx'

// Matches Confetti's duration so the redirect starts when the burst ends.
const CONFETTI_MS = 2500

/* The payment page redirects here after a successful checkout. The page
 * cannot verify the payment itself, so anyone opening /thank-you directly
 * also fires the Purchase event. */
export default function ThankYou() {
  const confettiRef = useRef(null)
  const leaving = useRef(false)

  useEffect(() => {
    document.title = 'Payment Successful - Copilot AmBot365'

    // Post-payment page: keep it out of search results.
    const robots = document.querySelector('meta[name="robots"]')
    if (robots) robots.setAttribute('content', 'noindex, nofollow')
  }, [])

  function joinCommunity(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (leaving.current) return
    leaving.current = true

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced) confettiRef.current?.fire()
    window.setTimeout(() => {
      window.location.assign(WHATSAPP_COMMUNITY_URL)
    }, reduced ? 0 : CONFETTI_MS)
  }

  const email = FOOTER.email.toLowerCase()

  return (
    <main className="ty">
      <div className="ty__halo" aria-hidden="true" />
      <div className="ty__wave" aria-hidden="true" />
      <Confetti
        ref={confettiRef}
        showTrigger={false}
        fullscreen
        particleCount={400}
        spread={360}
        startVelocity={48}
        size={1.15}
        duration={CONFETTI_MS / 1000}
      />

      <div className="ty__inner">
        <div className="ty__seal" aria-hidden="true">
          <svg className="ty__rays" viewBox="0 0 160 160">
            <circle cx="80" cy="80" r="58" />
            <line x1="80.0" y1="14.0" x2="80.0" y2="2.0" />
            <line x1="111.5" y1="25.4" x2="116.0" y2="17.6" />
            <line x1="134.6" y1="48.5" x2="142.4" y2="44.0" />
            <line x1="146.0" y1="80.0" x2="158.0" y2="80.0" />
            <line x1="134.6" y1="111.5" x2="142.4" y2="116.0" />
            <line x1="111.5" y1="134.6" x2="116.0" y2="142.4" />
            <line x1="80.0" y1="146.0" x2="80.0" y2="158.0" />
            <line x1="48.5" y1="134.6" x2="44.0" y2="142.4" />
            <line x1="25.4" y1="111.5" x2="17.6" y2="116.0" />
            <line x1="14.0" y1="80.0" x2="2.0" y2="80.0" />
            <line x1="25.4" y1="48.5" x2="17.6" y2="44.0" />
            <line x1="48.5" y1="25.4" x2="44.0" y2="17.6" />
          </svg>
          <span className="ty__check">
            <Check strokeWidth={3} />
          </span>
        </div>

        <p className="ty__badge">Payment Successful</p>

        <h1 className="ty__title">
          Thank You!
          <br />
          <span className="ty__seat">
            Your Seat is <span className="ty__confirmed">Confirmed</span>
          </span>
        </h1>

        <p className="ty__lead">
          You're registered for the
          <br />
          <strong>Microsoft 365 Copilot Masterclass.</strong>
        </p>

        {/* The invite comes from the admin's Settings; without it there's nothing to join. */}
        {WHATSAPP_COMMUNITY_URL && (
          <>
            <p className="ty__desc">
              Join our WhatsApp Community to receive session updates, joining links, reminders, and important announcements.
            </p>

            <a
              className="ty__wa"
              href={WHATSAPP_COMMUNITY_URL}
              onClick={joinCommunity}
            >
              <span className="ty__wa-icon" aria-hidden="true">
                <WhatsAppIcon />
              </span>
              <span className="ty__wa-text">
                Join the
                <br />
                WhatsApp Community
                <ChevronRight aria-hidden="true" />
              </span>
            </a>
          </>
        )}

        <div className="ty__support">
          <span className="ty__mail" aria-hidden="true">
            <Mail strokeWidth={1.75} />
          </span>
          <p>
            For any support, email us at
            <br />
            <a href={`mailto:${email}`}>{email}</a>
          </p>
        </div>
      </div>
    </main>
  )
}
