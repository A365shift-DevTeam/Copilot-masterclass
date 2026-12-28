import { COURSE_PIXEL_ID } from '../../frontend/src/data/content.js'

/* This site's Meta Pixel. The ID comes from the admin (Settings, Website links, Course site), so it starts once the
   admin's values are in; with no ID nothing loads. Two events: PageView on the courses page, Purchase on /thank-you. */
let started = false

export function startPixel() {
  if (started || !COURSE_PIXEL_ID) return
  started = true
  // Meta's own stub: calls queue up here until the library arrives.
  const n = window.fbq = function (...args) { n.callMethod ? n.callMethod(...args) : n.queue.push(args) }
  window._fbq = n
  Object.assign(n, { push: n, loaded: true, version: '2.0', queue: [] })
  window.loadLater('https://connect.facebook.net/en_US/fbevents.js') // index.html
  n('init', COURSE_PIXEL_ID)
  // Chrome prerenders pages while the URL is being typed: count the visit only once the page is shown.
  if (document.prerendering) document.addEventListener('prerenderingchange', track, { once: true })
  else track()
}

function track() {
  if (!/^\/thank-you\/?$/.test(location.pathname)) return window.fbq('track', 'PageView')
  // Not inside an iframe, and once per 30 minutes (refresh, second tab).
  let last = 0
  try { last = +localStorage.getItem('ty-purchase-at') || 0 } catch { /* storage unavailable */ }
  if (window.top !== window.self || Date.now() - last < 30 * 60 * 1000) return
  try { localStorage.setItem('ty-purchase-at', String(Date.now())) } catch { /* storage unavailable */ }
  // The site's checkout passes the amount paid; a payment link does only if its return address has ?value=.
  const paid = +new URLSearchParams(location.search).get('value')
  if (paid > 0) window.fbq('track', 'Purchase', { value: paid, currency: 'INR' })
  else window.fbq('track', 'Purchase')
}
