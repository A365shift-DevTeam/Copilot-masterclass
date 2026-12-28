// node --test src/data — checks the admin API payload reaches every place the site shows it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as content from './content.js'

test('nothing to sell is built in: it all waits for the API', () => {
  assert.equal(content.PAYMENT_URL, null)
  assert.equal(content.WHATSAPP_COMMUNITY_URL, null)
  assert.equal(content.WEBINAR_DATE, '')
  assert.ok(content.PRICE_LADDER.every((g) => g.items.length === 0))
  assert.ok(content.HERO_PRICES.every((p) => p.hidden && p.price == null && p.url == null))
})

test('applySiteData patches dates, prices, links and keeps indexes', () => {
  const keys = content.HERO_PRICES.map((p) => p.key)
  content.applySiteData({ courses: [
    { key: 'webinar', name: 'Webinar', price: 599, paymentUrl: 'https://pay.example/w', startsAt: '2026-12-05T04:30:00Z', endsAt: '2026-12-05T08:30:00Z', language: 'English', isVisible: false,
      upcoming: [{ startsAt: '2026-12-05T04:30:00Z' }, { startsAt: '2026-12-12T04:30:00Z', endsAt: '2026-12-12T08:30:00Z', language: 'Tamil' }, { startsAt: '2026-12-19T04:30:00Z' }] },
    { key: 'ladder-new', name: 'Copilot for Planner', price: 1299, paymentUrl: 'https://pay.example/p', isVisible: true, category: 'single', description: 'Plans', duration: '30 days access', cta: 'Enrol', icon: 'app:planner', isFeatured: true },
    { key: 'excel', name: 'Excel', price: 559, originalPrice: 799, paymentUrl: 'https://pay.example/sale', isVisible: true, category: 'bundle', offer: { badge: 'Black Friday sale', endsAt: '2026-12-01T18:29:00Z' } },
  ], pricingTabs: [{ id: 'single', name: 'Single apps', blurb: null }], whatsappUrl: 'https://chat.whatsapp.com/NEW' })
  assert.equal(content.WHATSAPP_COMMUNITY_URL, 'https://chat.whatsapp.com/NEW')
  assert.equal(content.WEBINAR_DATE, 'Sat 5 Dec 2026 · 10 AM – 2 PM IST in English')
  assert.deepEqual(content.MORE_DATES, ['Sat 12 Dec 2026 · 10 AM – 2 PM IST in Tamil', 'Sat 19 Dec 2026'])
  assert.equal(content.HERO_PRICES[0].meta, 'Saturday, 5 December 2026 · 10:00 AM – 2:00 PM IST · English')
  assert.equal(content.PAYMENT_URL, 'https://pay.example/w')
  assert.equal(content.FOOTER.webinar.find((l) => l.label === 'Reserve a seat').href, 'https://pay.example/w')
  assert.equal(content.HERO_PRICES[0].hidden, false) // the webinar can't be hidden
  assert.equal(content.HERO_PRICES[0].title, 'Microsoft Copilot Live Webinar – English') // the language from the date
  assert.deepEqual(content.HERO_PRICES.map((p) => p.key), keys)
  // The Pricing section now holds only the admin's cards: the new one, in the single tab.
  const single = content.PRICE_LADDER.find((g) => g.id === 'single').items
  assert.deepEqual(single.map((i) => [i.key, i.name, i.price, i.featured]), [['ladder-new', 'Copilot for Planner', 1299, true]])
  assert.match(single[0].logos[0], /planner.svg$/)
  assert.equal(content.PRICE_LADDER.find((g) => g.id === 'single').name, 'Single apps')
  const ex = () => content.PRICE_LADDER.find((g) => g.id === 'bundle').items[0]
  assert.deepEqual([ex().price, ex().originalPrice, ex().url], [559, 799, 'https://pay.example/sale'])
  assert.equal(content.SALE.badge, 'Black Friday sale') // the webinar has no offer here, so the first visible one
  // When the offer ends the API stops sending it and the normal price comes back.
  content.applySiteData({ courses: [{ key: 'excel', name: 'Excel', price: 799, paymentUrl: 'https://pay.example/x', isVisible: true, category: 'bundle' }] })
  assert.deepEqual([ex().price, ex().originalPrice, content.SALE], [799, null, null])
})

test('an uploaded card icon is a link on the API host', () => {
  content.applySiteData({ courses: [{ key: 'up', name: 'Up', price: 1, isVisible: true, category: 'single',
    icon: '/api/public/card-icon/up/icon?v=AB', iconAfter: '/api/public/card-icon/up/after?v=CD' }] }, 'https://api.example')
  const card = content.PRICE_LADDER.find((g) => g.id === 'single').items[0]
  assert.deepEqual(card.logos, ['https://api.example/api/public/card-icon/up/icon?v=AB'])
  assert.equal(card.after, 'https://api.example/api/public/card-icon/up/after?v=CD')
})

test('footer social icons take the admin links, and clearing one resets it', () => {
  const href = (icon) => content.FOOTER.social.find((s) => s.icon === icon).href
  content.applySiteData({ socialLinks: { linkedin: 'https://www.linkedin.com/company/x', youtube: null } })
  assert.equal(href('linkedin'), 'https://www.linkedin.com/company/x')
  assert.equal(href('youtube'), '#')
  content.applySiteData({})
  assert.equal(href('linkedin'), '#')
})

test('the navbar form button shows while the admin sends one', () => {
  content.applySiteData({ navForm: { slug: 'bgs7fbik6n', label: 'Enquire now' } })
  assert.deepEqual(content.NAV_FORM, { slug: 'bgs7fbik6n', label: 'Enquire now' })
  content.applySiteData({})
  assert.equal(content.NAV_FORM, null)
})

test('a card preview link becomes a player URL, or plays as a file', async () => {
  const { embedUrl } = await import('../utils/videoEmbed.js')
  const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0'
  for (const l of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?t=3', 'https://youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ'])
    assert.equal(embedUrl(l), yt, l)
  assert.equal(embedUrl('https://vimeo.com/76979871'), 'https://player.vimeo.com/video/76979871?autoplay=1')
  assert.equal(embedUrl('https://cdn.example.com/intro.mp4'), null)
})

test('a preview link gives a loading still and the hosts to warm up', async () => {
  const { posterUrl, videoOrigins } = await import('../utils/videoEmbed.js')
  assert.equal(posterUrl('https://youtu.be/dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
  assert.equal(posterUrl('https://vimeo.com/76979871'), null)
  assert.ok(videoOrigins('https://youtu.be/dQw4w9WgXcQ').includes('https://www.youtube-nocookie.com'))
  assert.deepEqual(videoOrigins('https://cdn.example.com/a/intro.mp4'), ['https://cdn.example.com'])
  assert.deepEqual(videoOrigins('not a url'), [])
})

test('a card strike price shows only when switched on, and an offer takes its place', () => {
  content.applySiteData({ courses: [
    { key: 'on', name: 'On', price: 999, listPrice: 1999, showListPrice: true, isVisible: true, category: 'single' },
    { key: 'off', name: 'Off', price: 999, listPrice: 1999, showListPrice: false, isVisible: true, category: 'single' },
    { key: 'sale', name: 'Sale', price: 599, originalPrice: 999, listPrice: 1999, showListPrice: true, isVisible: true, category: 'single' },
  ] })
  const card = (k) => content.PRICE_LADDER.flatMap((g) => g.items).find((i) => i.key === k)
  assert.equal(card('on').originalPrice, 1999)
  assert.equal(card('off').originalPrice, null)
  assert.equal(card('sale').originalPrice, 999)
})

test('One-time access stays on the home page, the other tabs are on the courses site', () => {
  const c = (key, category, isVisible = true) => ({ key, name: key, price: 1, isVisible, category })
  content.applySiteData({ courses: [c('o', 'once'), c('s', 'single'), c('b', 'bundle', false), c('m', 'master')] })
  const keys = (courses) => content.pageTabs(courses).map((g) => [g.id, g.items.map((i) => i.key)])
  assert.deepEqual(keys(false), [['once', ['o']]])
  assert.deepEqual(keys(true), [['single', ['s']], ['master', ['m']]]) // the hidden card's tab drops out
})

test('the static text for search engines has one main heading, and no prices, dates or dead links', async () => {
  const { homeText, coursesText } = await import('../../scripts/staticText.js')
  for (const html of [homeText(), coursesText()]) {
    assert.equal(html.match(/<h1>/g).length, 1)
    assert.doesNotMatch(html, /₹|undefined|null|href="#"/)
  }
  assert.match(homeText(), /<h1>Master Microsoft 365 Copilot Live Training Webinar<\/h1>/)
  assert.ok([...content.FOOTER.webinar, ...content.FOOTER.legal].every((l) => l.href !== '#'))
})
