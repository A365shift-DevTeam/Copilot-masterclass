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
