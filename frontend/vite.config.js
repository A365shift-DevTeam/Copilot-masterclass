import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { coursesText, homeText } from './scripts/staticText.js'

const ROOT = '<div id="root"></div>'
const swap = (html, find, value) => {
  if (!html.includes(find)) throw new Error(`${find} not found in index.html`)
  return html.replace(find, () => value)
}

/* /thank-you is rendered by the same bundle (see src/main.jsx). Copying the
   built index.html to thank-you/index.html lets any static host serve that
   URL directly, with no SPA rewrite rules needed. It isn't for search results. */
function thankYouRoute() {
  let outDir
  return {
    name: 'thank-you-route',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      mkdirSync(resolve(outDir, 'thank-you'), { recursive: true })
      const html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      writeFileSync(resolve(outDir, 'thank-you/index.html'), swap(html, 'content="index, follow, max-image-preview:large"', 'content="noindex, nofollow"'))
    },
  }
}

/* /courses, served the same way, with its own title, description and address for search engines
   and link previews, which don't run the page's JavaScript. */
function coursesRoute() {
  const url = 'https://learnai.ambot365.com/'
  const title = 'Microsoft 365 Copilot Courses | AmBot365'
  const desc = 'Self-paced Microsoft 365 Copilot video courses: individual app programs, skill bundles and complete packages. Watch previews and enrol online.'
  const swaps = [
    [/(<title>)[^<]*/, title],
    [/(<meta name="description"\s+content=")[^"]*/, desc],
    [/(<link rel="canonical" href=")[^"]*/, `${url}courses/`],
    [/(<meta property="og:url" content=")[^"]*/, `${url}courses/`],
    [/(<meta property="og:title" content=")[^"]*/, title],
    [/(<meta property="og:description"\s+content=")[^"]*/, desc],
    [/(<meta name="twitter:title" content=")[^"]*/, title],
    [/(<meta name="twitter:description"\s+content=")[^"]*/, desc],
    [/("@type": "WebPage",\s+"@id": ")[^"]*/, `${url}courses/#webpage`],
    [/("@id": "[^"]*courses\/#webpage",\s+"url": ")[^"]*/, `${url}courses/`],
    [/("url": "[^"]*courses\/",\s+"name": ")[^"]*/, title],
    [/("name": "Microsoft 365 Copilot Courses[^"]*",\s+"description": ")[^"]*/, desc],
  ]
  let outDir
  return {
    name: 'courses-route',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      let html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      for (const [find, value] of swaps) {
        if (!find.test(html)) throw new Error(`courses page: ${find} not found in index.html`)
        html = html.replace(find, (_, before) => before + value)
      }
      mkdirSync(resolve(outDir, 'courses'), { recursive: true })
      writeFileSync(resolve(outDir, 'courses/index.html'), swap(html, ROOT, `<div id="root">${coursesText()}</div>`))
    },
  }
}

/* The home page's text in its HTML (scripts/staticText.js). Runs last: the other pages are made from the empty one. */
function homeStaticText() {
  let file
  return {
    name: 'home-static-text',
    apply: 'build',
    configResolved(config) {
      file = resolve(config.root, config.build.outDir, 'index.html')
    },
    closeBundle: {
      order: 'post',
      sequential: true,
      handler() { writeFileSync(file, swap(readFileSync(file, 'utf8'), ROOT, `<div id="root">${homeText()}</div>`)) },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  // The admin backend is the source of prices, dates and offers; a live build without it would sell at stale prices.
  if (command === 'build' && mode === 'production' && !loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL)
    throw new Error('Set VITE_API_URL (the admin API address) in .env.production or the build environment.')
  return {
    plugins: [react(), thankYouRoute(), coursesRoute(), homeStaticText()],
    build: {
      // Hashed JS/CSS go to static/, apart from the fixed-name files in
      // public/assets, so web.config can cache them for a year.
      assetsDir: 'static',
    },
  }
})
