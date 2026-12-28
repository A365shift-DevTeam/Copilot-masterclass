import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { homeText } from './scripts/staticText.js'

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

/* The home page's text in its HTML (scripts/staticText.js). Runs last: the thank-you page is made from the empty one. */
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
    plugins: [react(), thankYouRoute(), homeStaticText()],
    build: {
      // Hashed JS/CSS go to static/, apart from the fixed-name files in
      // public/assets, so web.config can cache them for a year.
      assetsDir: 'static',
    },
  }
})
