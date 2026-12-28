// Microsoft Copilot icon used by the pricing cards and the hero course popup.
export const COPILOT_ICON = 'https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/copilot/copilot-365.svg'

/* Names, prices, payment links, dates, Pricing cards and the WhatsApp link come only
   from the admin backend (applySiteData below). Nothing here is a fallback: the page
   isn't shown until the API answers (see siteData.js). */

/* Every "Reserve a seat" CTA on the page — nav, hero, the ticket and seat
   reveals, the repeating section pill and the footer link — goes to the webinar's
   payment link from the admin. */
export let PAYMENT_URL = null

/* Thank-you page: the WhatsApp Community invite, from the admin's Settings. */
export let WHATSAPP_COMMUNITY_URL = null

// The two sites' addresses. The courses site (../courses) is built from this folder's components.
export const HOME_URL = 'https://learnai.ambot365.com/'
export const COURSES_URL = 'https://course.ambot365.com/'

/* The courses site's Meta Pixel ID, from the admin's Settings; null = no tracking there (courses/src/pixel.js). */
export let COURSE_PIXEL_ID = null

// The home page's main heading, one entry per line. Also in the static text for search engines (scripts/staticText.js).
export const HEADING = ['Master Microsoft 365 Copilot', 'Live Training Webinar']

/* Every #entry must point at a section that is actually rendered in App.jsx.
   Agenda and FAQ were dropped because Agenda.jsx and Faq.jsx are commented
   out there — re-add them here if those sections come back. */
export const NAV_LINKS = [
  { href: '#overview', label: 'Overview' },
  { href: '#learn', label: "What You'll Learn" },
  { href: '#benefits', label: 'Benefits' },
  { href: '#speaker', label: 'Speaker' },
  { href: '#pricing', label: 'Pricing' },
  { href: COURSES_URL, label: 'Courses' },
]

/* Shown under "Join the Webinar" in the hero: the webinar's next date from the admin. */
export let WEBINAR_DATE = ''
/* The webinar's later dates from the admin (after the one in WEBINAR_DATE), written the same way. */
export let MORE_DATES = []
/* Every upcoming date, { id, text, url, full, button, price, mon, day, weekday, year, time, language }: what the hero's per-date Register chips read. */
export let DATES = []

/* The webinar the hero sells: its Register button and "View details" popup. `name`, `price`,
   `url` and the dates come from the admin. The popup shows `title`, the `meta` date line, `desc`
   and the `groups` of points. */
export const HERO_PRICES = [
  {
    key: 'webinar',
    hidden: true,
    title: 'Microsoft Copilot Live Webinar – Tamil',
    meta: '',
    desc: 'Explore Microsoft 365 apps, AI tips and tricks through live Copilot product demonstrations.',
    // Shown as side-by-side cards; `icon` is 'copilot' (the Copilot logo) or 'sparkles'.
    groups: [
      { heading: 'What You Will Learn', icon: 'copilot', points: ['Copilot Excel', 'Copilot PowerPoint', 'Copilot Word', 'Copilot Outlook', 'Copilot Notebook', 'Copilot Image Generation'] },
      { heading: 'Advanced Copilot AI Techniques', icon: 'sparkles', points: ['Top 3 Agents', 'Building Skills', 'Building Agents', 'Reverse Engineering Techniques', 'Practical Demonstration', 'Built-in Applications'] },
    ],
  },
]

/* The founder profile: the hero "know your trainer" chip, its popup, and the
   Speaker section's bio all read from here. Public LinkedIn shows only the
   location, current company, the 14 years at TCS and the services list. */
export const TRAINER = {
  name: 'Ambrose Denny',
  photo: '/assets/fonunder-200.webp',
  role: 'Founder & CEO, AmBot365',
  tags: 'AI • Automation • Microsoft 365 Solutions',
  location: 'Dubai, UAE · Coimbatore, India',
  linkedin: 'https://www.linkedin.com/in/ambrose-denny-39320692/',
  // Cycled by the typewriter beside the photo.
  typed: ['Know your trainer', 'Ambrose Denny', '18+ years in automation', 'Microsoft 365 & Copilot trainer'],
  bio: [
    'Ambrose brings extensive experience across Microsoft 365, Business Automation, Lean Transformation, AI and Digital Transformation. His journey spans corporate transformation, large-scale automation delivery, product development and building AmBot365 across India and the UAE, with experience presenting solutions to VPs, Directors, senior business leaders and Ministers.',
    'Today, he transforms this real-world experience into structured, visual and practical learning, helping professionals learn, apply and replicate Microsoft Copilot, AI and automation solutions in their workplace.',
  ],
  // In order: where he started, what he built, what he does now.
  path: [
    { org: 'Tata Consultancy Services', role: '14 years of global experience', note: 'Specialised automation skills, built on global delivery.' },
    { org: 'AmBot365', role: 'Founder & CEO', note: 'RPA, Microsoft 365, AI and analytics solutions across India and the UAE.' },
    { org: 'Copilot trainer', role: 'Today', note: 'Structured, visual, practical learning you can repeat at work.' },
  ],
  services: ['Data reporting', 'Application development', 'IT consulting', 'Custom software development', 'Business analytics', 'Business consulting'],
}

// The Overview deck. Six stages in order; `stage` is the one-word beat of
// the story (LEARN -> USE -> BUILD -> PROMPT -> EXPAND -> MASTER) and `icon`
// keys into the lucide set in Overview.jsx.
export const JOURNEY = [
  { n: '01', stage: 'Learn', icon: 'learn', t: 'Copilot Fundamentals', points: ['AI Basics', 'Copilot Essentials'] },
  { n: '02', stage: 'Use', icon: 'use', t: 'Microsoft 365 Copilot', points: ['Work Smarter', 'Across M365 Apps'] },
  { n: '03', stage: 'Build', icon: 'build', t: 'Build Copilot Agents', points: ['Add Knowledge', 'Automate Processes'] },
  { n: '04', stage: 'Prompt', icon: 'prompt', t: 'Smarter Prompting', points: ['Slash Prompts', 'Reusable Instructions'] },
  { n: '05', stage: 'Expand', icon: 'expand', t: 'Beyond Copilot', points: ['Multiple AI Tools', 'One Prompt Structure'] },
  { n: '06', stage: 'Master', icon: 'master', t: 'AI Professional', points: ['30-Day Accelerator', '90-Day Transformation'] },
]

// The Copilot Studio diagram. Step N lights row N of the circuit (one app
// chip on each side), so the apps walk down in time with the build steps.
export const AGENT_HEADER = { name: 'Copilot Agent', tagline: 'Your AI Work Assistant' }

export const AGENT_STEPS = [
  { n: '01', icon: 'create', short: 'Create', t: 'Create Your Agent', d: 'Build an agent for your business process.' },
  { n: '02', icon: 'knowledge', short: 'Knowledge', t: 'Add Knowledge', d: 'Connect your files, data and business knowledge.' },
  { n: '03', icon: 'instruct', short: 'Instruct', t: 'Set Instructions & Behavior', d: 'Define what your agent should do and how it should respond.' },
  { n: '04', icon: 'work', short: 'Work 24/7', t: 'Agent Ready — Works 24/7', d: 'Your trained agent is ready to answer, assist and support your process anytime.' },
]

// Left column = what the agent reads from. Right column = where it acts.
export const AGENT_APPS = [
  { id: 'excel', name: 'Excel', mono: 'X', file: 'microsoft-365/excel.svg', side: 'in' },
  { id: 'powerpoint', name: 'PowerPoint', mono: 'P', file: 'microsoft-365/powerpoint.svg', side: 'in' },
  { id: 'word', name: 'Word', mono: 'W', file: 'microsoft-365/word.svg', side: 'in' },
  { id: 'outlook', name: 'Outlook', mono: 'O', file: 'microsoft-365/outlook.svg', side: 'in' },
  { id: 'onedrive', name: 'OneDrive', mono: 'D', file: 'microsoft-365/onedrive.svg', side: 'out' },
  { id: 'teams', name: 'Teams', mono: 'T', file: 'microsoft-365/teams.svg', side: 'out' },
  { id: 'copilot-chat', name: 'Copilot Chat', mono: 'C', file: 'copilot/copilot-365.svg', side: 'out' },
  { id: 'sharepoint', name: 'SharePoint', mono: 'S', file: 'microsoft-365/sharepoint.svg', side: 'out' },
]

// The agenda deck: four cards in one 9 AM – 1 PM session, each one a title and the three
// things it covers.
export const AGENDA = [
  { n: '01', day: 'First half', t: 'Understand Copilot', points: ['How Copilot Works', 'Copilot Architecture', 'Security & Your Data'] },
  { n: '02', day: 'First half', t: 'Smart Prompting', points: ['How to Talk to Copilot', 'Build Better Prompts', 'Use the Same Prompting Skills Across Copilot'] },
  { n: '03', day: 'Second half', t: 'Copilot in Microsoft 365', points: ['Excel • Word • PowerPoint', 'Outlook • Teams', 'Work Faster with Copilot'] },
  { n: '04', day: 'Second half', t: 'Build with Copilot', points: ['Connect Your Daily Work', 'Create Smart Workflows', 'Build Practical Copilot Skills'] },
]

// The Benefits fork. Four checkpoints up the Copilot branch, four down the
// unchanged one; each pair sits at the same distance along its branch.
export const CAREER_STEPS = {
  up: ['Save Time with Copilot​', 'Work Smarter with Copilot', 'Build Future-Ready Skills', 'Career Growth'],
  down: ['More Manual Work', 'AI Skills Gap Widens', 'Lower Career Relevance', 'Risk of Falling Behind'],
}

// The founder's credentials as pills: `v` is the figure that leads, `l` says
// what it counts.
export const EXPERTISE = [
  { v: '18+ Years', l: 'Professional Experience' },
  { v: '47+ Clients', l: 'Global Delivery Experience' },
  { v: 'Microsoft 365', l: 'Expertise' },
  { v: '1,200+', l: 'Automation Deliveries' },
  { v: '200+', l: 'Lean Projects' },
  { v: '10+', l: 'Products Built' },
  { v: 'India Patent', l: 'Innovation' },
]

/* ⚠️ MOCK DATA — NOT REAL PEOPLE, NOT REAL QUOTES.
   Written to design and test the feedback strip. Every name, role and quote
   below is invented. Swap the whole array for verified participant feedback
   before this page goes live: publishing invented reviews attributed to named
   people is a legal and trust problem, not just a content gap. */
export const TESTIMONIALS = [
  { rating: 5, quote: 'I automated my monthly sales report in Excel the same week. What took a full day now takes twenty minutes.', name: 'Priya Raghavan', role: 'Sales Manager', avatar: 'female' },
  { rating: 5, quote: 'Building an agent in Copilot Studio was the part I expected to lose. Ambrose walked it through without jargon.', name: 'Vinod Menon', role: 'Operations Head', avatar: 'male' },
  { rating: 5, quote: 'Our finance team drafts the month-end summary with Copilot now and reviews it, instead of retyping it.', name: 'Fatima Al-Harbi', role: 'Finance Lead', avatar: 'female' },
  { rating: 4, quote: 'Practical from the first minute. Every demonstration used a task I actually do on a Monday morning.', name: 'Sneha Kulkarni', role: 'HR Manager', avatar: 'female' },
  { rating: 5, quote: 'I came for the Excel tips and left with a prompt library I reuse across Word and Outlook every day.', name: 'Arjun Desai', role: 'Business Owner', avatar: 'male' },
  { rating: 5, quote: 'Straight answers in the Q&A, even on the awkward rollout and licensing questions.', name: 'Rahul Iyer', role: 'IT Administrator', avatar: 'male' },
]

// Footer content. Contact details are AmBot365's own, taken from the site.
// The social hrefs come from the admin (Settings, Site links); applySiteData sets them.
// Terms and Privacy open the LegalDialog (key in `dialog`, copy in legal.js);
// the href is the matching static page under public/legal/ for direct links.
export const FOOTER = {
  company: 'Ambot365 RPA & IT Solutions OPC Pvt Ltd',
  tagline: 'AI • Automation • Microsoft 365 Solutions',
  regions: 'UAE | India',
  email: 'connect@ambot365.in',
  phone: '+91 88707 77365',
  location: 'Coimbatore | Tamil Nadu',
  // Real, working anchors on this page, plus the checkout link.
  webinar: [
    { href: '#overview', label: 'Overview' },
    { href: '#learn', label: "What You'll Learn" },
    { href: '#speaker', label: 'Speaker' },
    { href: COURSES_URL, label: 'Courses' },
    { href: null, label: 'Reserve a seat' }, // the webinar's payment link, set by applySiteData
  ],
  legal: [
    { href: '/legal/terms-and-conditions.html', label: 'Terms & Conditions', dialog: 'terms' },
    { href: '/legal/privacy-policy.html', label: 'Privacy Policy', dialog: 'privacy' },
    { href: '/legal/disclaimer.html', label: 'Disclaimer', dialog: 'disclaimer' },
  ],
  social: [
    { href: '#', label: 'LinkedIn', icon: 'linkedin' },
    { href: '#', label: 'WhatsApp', icon: 'whatsapp' },
    { href: '#', label: 'YouTube', icon: 'youtube' },
    { href: '#', label: 'Instagram', icon: 'instagram' },
    { href: '#', label: 'Facebook', icon: 'facebook' },
  ],
}
// A WhatsApp chat with the footer's phone number: Contact Us and the floating button.
export const WHATSAPP_CHAT = `https://wa.me/${FOOTER.phone.replace(/\D/g, '')}`
// The navbar's Contact button; applySiteData sets it from the admin.
export let CONTACT = { label: 'Contact Us', url: WHATSAPP_CHAT }
// The form button after it, { slug, label }, switched on in the admin's form editor; null = none.
export let NAV_FORM = null

// Who the masterclass is for. The first two are the core audience: the page is
// built around Microsoft 365 and Copilot, so they carry the product marks.
export const ATTENDEES = [
  { t: 'Microsoft 365 Users', mark: 'm365' },
  { t: 'Copilot Licensed Users', mark: 'copilot' },
  { t: 'Corporate Professionals' },
  { t: 'Managers & Team Leads' },
  { t: 'Business Owners' },
  { t: 'AI & Automation Learners' },
]

export const LICENSE_NOTE = 'For hands-on Premium Copilot and Agent features, an eligible Microsoft 365 Copilot license is recommended.'

// The five outcomes. `code` is the two-letter monogram shown on each tile.
// `icon` names the glyph drawn on the outcome's badge; `prompt` is the
// example typed for it.
export const LEARN = [
  { code: 'SP', icon: 'prompt', t: 'Smart Prompting', d: 'Learn how to communicate effectively with Copilot.', prompt: 'Summarise this report in five bullet points for my manager, in a confident tone.' },
  { code: 'CA', icon: 'apps', t: 'Copilot Across Apps', d: 'Apply the same prompting approach across Microsoft 365 applications.', prompt: 'Turn the figures in this Excel sheet into a three-slide update for Monday’s meeting.' },
  { code: 'AS', icon: 'shield', t: 'Architecture & Security', d: 'Understand how Copilot works and how your business data is protected.', prompt: 'Which files can you see, and does anything I share leave our tenant?' },
  { code: 'PK', icon: 'bulb', t: 'Practical Knowledge', d: 'Turn prompting knowledge into skills you can use in your everyday work.', prompt: 'Draft a reply to this thread with the agreed next steps and owners.' },
  { code: 'AG', icon: 'agent', t: 'Copilot Agents', d: 'Understand how Agents work and how they can support real business processes.', prompt: 'Create an agent that answers HR policy questions from our SharePoint handbook.' },
]

// The apps the prompt fans out to in the closing flow strip.
export const LEARN_FLOW_APPS = [
  { id: 'word', name: 'Word', mono: 'W', file: 'microsoft-365/word.svg' },
  { id: 'excel', name: 'Excel', mono: 'X', file: 'microsoft-365/excel.svg' },
  { id: 'powerpoint', name: 'PowerPoint', mono: 'P', file: 'microsoft-365/powerpoint.svg' },
  { id: 'outlook', name: 'Outlook', mono: 'O', file: 'microsoft-365/outlook.svg' },
  { id: 'teams', name: 'Teams', mono: 'T', file: 'microsoft-365/teams.svg' },
]

const MS_ICON = (app) => `https://cdn.jsdelivr.net/gh/DamoBird365/microsoft-cloud-icons@master/icons/microsoft-365/${app}.svg`

/* The Pricing section. The tabs are fixed here (the admin can rename them); every
   card comes from the admin: applySiteData fills each tab's items. */
export const PRICE_LADDER = [
  {
    id: 'once',
    name: 'One-time access',
    blurb: 'A single session. Pay once, no commitment.',
    items: [],
  },
  {
    id: 'single',
    name: 'Individual programs',
    blurb: 'Go deep on one app. 30 days of access each.',
    items: [],
  },
  {
    id: 'bundle',
    name: 'Skill bundles',
    blurb: 'Several related skills, taught together.',
    items: [],
  },
  {
    id: 'master',
    name: 'Complete packages',
    blurb: 'Microsoft 365 apps, end to end.',
    items: [],
  },
]

/* The tabs one page shows: One-time access on the home page, every other tab on the courses site.
   Cards that fail `shown` (hidden in the admin) drop out; a tab left with none drops out too. */
export const pageTabs = (courses, shown = (i) => !i.hidden) => PRICE_LADDER
  .filter((g) => (g.id !== 'once') === courses)
  .map((g) => ({ ...g, items: g.items.filter(shown) }))
  .filter((g) => g.items.length)

/* ── Live values from the admin API ──────────────────────────────────────────
   main.jsx fetches /api/public/site before the app loads and hands it here.
   Only names, prices, payment links, dates and visibility come from the API;
   everything else above stays the copy. Entries are matched by `key` and never
   removed or reordered, since the hero and Programs open dialogs by index:
   a hidden program gets `hidden: true` and the lists skip it. */

function istParts(iso, opts) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', ...opts }).formatToParts(new Date(iso))
  return Object.fromEntries(parts.map((p) => [p.type, p.value]))
}
// '9:00 AM' in long form, '9 AM' in short form.
function istTime(iso, short) {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
  return short ? t.replace(':00', '') : t
}
// 'Saturday, 28 November 2026'
const longDay = (iso) => { const p = istParts(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return `${p.weekday}, ${p.day} ${p.month} ${p.year}` }

/* The offer the site-wide sale banner shows: the webinar's, else the first
   program's. { badge, endsAt } or null. */
export let SALE = null

/* Programs that take registrations and payment on the site, by key: { title, price,
   originalPrice, form }. A key missing here means its button opens the payment link. */
export const CHECKOUT = {}

// 'Sat 28 Nov 2026 · 9 AM – 1 PM IST in Tamil' for a { startsAt, endsAt, language } date.
function whenLine({ startsAt, endsAt, language }) {
  const s = istParts(startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const span = endsAt ? `${istTime(startsAt, true)} – ${istTime(endsAt, true)} IST` : ''
  return [`${s.weekday} ${s.day} ${s.month} ${s.year}`, span].filter(Boolean).join(' · ') + (language ? ` in ${language}` : '')
}

// api: the admin API's origin. An uploaded card icon comes as a link to it, '/api/public/card-icon/…'.
export function applySiteData({ courses = [], whatsappUrl, contactLabel, contactUrl, socialLinks, navForm, pricingTabs = [], testimonials, coursePixelId } = {}, api = '') {
  const upload = (v) => (v?.startsWith('/api/') ? api + v : v?.startsWith('data:image/') ? v : null)
  // Saved in the admin (Testimonials page); null means never saved, so the samples above stay.
  if (Array.isArray(testimonials)) TESTIMONIALS.splice(0, TESTIMONIALS.length, ...testimonials)
  // Tab names and their one-line intro, where renamed in the admin.
  for (const t of pricingTabs) {
    const g = PRICE_LADDER.find((x) => x.id === t.id)
    if (g && t.name) g.name = t.name
    if (g && t.blurb != null) g.blurb = t.blurb
  }
  if (whatsappUrl) WHATSAPP_COMMUNITY_URL = whatsappUrl
  // The navbar's Contact button, renamed or relinked in the admin (Settings, Site links).
  CONTACT = { label: contactLabel || 'Contact Us', url: contactUrl || WHATSAPP_CHAT }
  NAV_FORM = navForm ?? null
  COURSE_PIXEL_ID = coursePixelId || null
  for (const s of FOOTER.social) s.href = socialLinks?.[s.icon] || '#'
  // The offer the site promotes (strip, popup, hero badge): the webinar's, else the first program's,
  // with what it saves on that program.
  const promo = courses.find((c) => c.key === 'webinar' && c.offer) ?? courses.find((c) => c.offer && c.isVisible)
  SALE = promo ? { ...promo.offer, key: promo.key, title: promo.cardTitle || promo.name, price: Number(promo.price), originalPrice: Number(promo.originalPrice ?? promo.price), url: promo.paymentUrl } : null
  for (const k of Object.keys(CHECKOUT)) delete CHECKOUT[k]
  for (const c of courses) {
    if (c.checkout) CHECKOUT[c.key] = {
      title: c.cardTitle || c.name, price: Number(c.price), form: c.form ?? [], paysByLink: !!c.paysByLink,
      originalPrice: c.originalPrice != null ? Number(c.originalPrice) : null,
    }
    const hero = HERO_PRICES.find((p) => p.key === c.key)
    if (hero) {
      // originalPrice and offer are set only while an offer runs; the cards strike the original through.
      Object.assign(hero, {
        name: c.name, price: Number(c.price), url: c.paymentUrl, hidden: !c.isVisible,
        originalPrice: c.originalPrice != null ? Number(c.originalPrice) : null, offer: c.offer ?? null,
      })
      if (c.key === 'webinar') {
        // The API sends the next date; once every date has passed there is none to show.
        if (!c.startsAt && courses.some((x) => x.key === 'webinar')) WEBINAR_DATE = 'New dates announced soon'
        MORE_DATES = (c.upcoming ?? []).slice(1).map(whenLine)
        DATES = (c.upcoming ?? []).map((d) => {
          const p = istParts(d.startsAt, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
          return {
            id: d.id, text: whenLine(d), url: d.paymentUrl || null, full: !!d.isFull, featured: !!d.isFeatured,
            button: d.buttonText || 'Register', price: d.price ?? null,
            // The calendar leaf: month strip, big day, weekday, and the time line.
            mon: p.month, day: p.day, weekday: p.weekday, year: p.year,
            time: d.endsAt ? `${istTime(d.startsAt, true)} – ${istTime(d.endsAt, true)} IST` : 'All day', language: d.language || '',
          }
        })
      }
      if (c.key === 'webinar' && c.startsAt) {
        const longSpan = c.endsAt ? ` · ${istTime(c.startsAt)} – ${istTime(c.endsAt)} IST` : ''
        WEBINAR_DATE = whenLine(c)
        if (c.language) hero.title = hero.title.replace(/– [^–]+$/, `– ${c.language}`)
        hero.meta = `${longDay(c.startsAt)}${longSpan}${c.language ? ` · ${c.language}` : ''}`
      }
    }
  }
  // The Pricing section is built from the admin's cards: every program with a tab (category), in its order.
  for (const g of PRICE_LADDER) {
    g.items = courses.filter((c) => c.category === g.id).map((c) => ({
      key: c.key, name: c.cardTitle || c.name, includes: c.description ?? '', duration: c.duration ?? '',
      price: Number(c.price), offer: c.offer ?? null,
      // Struck through: the normal price during an offer, else the admin's strike price when switched on.
      originalPrice: c.originalPrice != null ? Number(c.originalPrice) : c.showListPrice && c.listPrice != null ? Number(c.listPrice) : null,
      url: c.paymentUrl, hidden: !c.isVisible, cta: c.cta || 'Enrol', featured: !!c.isFeatured, preview: c.previewUrl || null,
      // The logo after the "+" (set in the admin): Copilot unless another app, an upload or none was chosen.
      after: c.iconAfter === 'none' ? null
        : c.iconAfter?.startsWith('app:') ? MS_ICON(c.iconAfter.slice(4).split(',')[0])
        : upload(c.iconAfter) ?? COPILOT_ICON,
      // apps: Microsoft app logos (an uploaded image also comes through as logos, without apps)
      ...(c.icon?.startsWith('app:') ? { logos: c.icon.slice(4).split(',').map(MS_ICON), apps: true }
        : upload(c.icon) ? { logos: [upload(c.icon)] } // uploaded in the admin
        : { icon: c.icon || 'bot' }),
    }))
  }
  // Every "Reserve a seat" button sells the webinar.
  PAYMENT_URL = HERO_PRICES[0].url ?? null
  FOOTER.webinar.find((l) => l.label === 'Reserve a seat').href = PAYMENT_URL
  HERO_PRICES[0].hidden = false
}
