import { AGENDA, ATTENDEES, COURSES_URL, FOOTER, HEADING, HERO_PRICES, HOME_URL, JOURNEY, LEARN, PRICE_LADDER, TRAINER } from '../src/data/content.js'

/* The page's main text as plain HTML, put inside #root at build time (vite.config.js) for search engines,
   AI crawlers and link previews that don't run JavaScript. React replaces it when it starts. Until then the
   preloader covers it, so visitors go straight from the loading screen to the page.
   Only copy the page itself shows. Never prices or dates: those come from the admin and would go stale here. */
const esc = (s) => s.replace(/\u200b/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
const h = (n, s) => `<h${n}>${esc(s)}</h${n}>`
const p = (s) => `<p>${esc(s)}</p>`
const ul = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
const link = (href, label) => `<li><a href="${href}">${esc(label)}</a></li>`

// Same markup as Preloader.jsx at 0%, so React taking over doesn't show.
const COVER = '<div class="preloader" aria-hidden="true"><div class="morph-loading morph-loading--lg"><div class="morph-loading__field"></div></div><div class="preloader__meter"></div><p class="preloader__pct">0%</p></div><noscript><style>.preloader{display:none}</style></noscript>'

const wrap = (body, links) => `${COVER}<main class="static-text">${body}<nav aria-label="Pages"><ul>${links}${FOOTER.legal.map((l) => link(l.href, l.label)).join('')}</ul></nav>${p(`${FOOTER.company}, ${FOOTER.location.replace(' | ', ', ')}. ${FOOTER.email}, ${FOOTER.phone}`)}</main>`

export const homeText = () => wrap([
  h(1, HEADING.join(' ')),
  p(HERO_PRICES[0].desc),
  ...HERO_PRICES[0].groups.flatMap((g) => [h(2, g.heading), ul(g.points)]),
  h(2, 'Your Copilot Learning Journey'), ul(JOURNEY.map((s) => `${s.t}: ${s.points.join(', ')}`)),
  ...AGENDA.flatMap((a) => [h(3, a.t), ul(a.points)]),
  h(2, 'Who Should Attend?'), ul(ATTENDEES.map((a) => a.t)),
  h(2, 'What You’ll Learn'), ul(LEARN.map((l) => `${l.t}: ${l.d}`)),
  h(2, TRAINER.name), p(TRAINER.role), ...TRAINER.bio.map(p),
].join(''), link(COURSES_URL, 'Copilot Courses'))

// The courses site's (courses/vite.config.js).
export const coursesText = () => wrap([
  h(1, 'Copilot Courses'),
  ...PRICE_LADDER.filter((g) => g.id !== 'once').flatMap((g) => [h(2, g.name), p(g.blurb)]),
].join(''), link(HOME_URL, HEADING.join(' ')))
