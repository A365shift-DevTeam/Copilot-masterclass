import { WHATSAPP_CHAT } from '../../data/content.js'
import WhatsAppIcon from './WhatsAppIcon.jsx'

/* Bottom-right WhatsApp chat button: waves ripple out from it and the logo rings every few seconds. */
export default function WhatsAppFloat() {
  return (
    <a className="wa-float" href={WHATSAPP_CHAT} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp (opens in a new tab)">
      <span className="wa-float__wave" aria-hidden="true" />
      <span className="wa-float__wave" aria-hidden="true" />
      <WhatsAppIcon />
    </a>
  )
}
