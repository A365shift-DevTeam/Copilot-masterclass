import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { coursesText } from '../frontend/scripts/staticText.js'
import pkg from './package.json' with { type: 'json' }

const here = import.meta.dirname
const FRONTEND = resolve(here, '../frontend')

const swap = (html, find, value) => {
  if (!html.includes(find)) throw new Error(`${find} not found in index.html`)
  return html.replace(find, () => value)
}

/* After the build: this site's own robots.txt, sitemap.xml and web.config over the website's (publicDir below),
   /thank-you/ as a real page (not for search results), and the page's text in the home HTML for search engines. */
function siteFiles() {
  let outDir
  return {
    name: 'site-files',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      for (const f of ['robots.txt', 'sitemap.xml', 'web.config']) copyFileSync(resolve(here, 'site', f), resolve(outDir, f))
      const file = resolve(outDir, 'index.html')
      const html = readFileSync(file, 'utf8')
      mkdirSync(resolve(outDir, 'thank-you'), { recursive: true })
      writeFileSync(resolve(outDir, 'thank-you/index.html'), swap(html, 'content="index, follow, max-image-preview:large"', 'content="noindex, nofollow"'))
      writeFileSync(file, swap(html, '<div id="root"></div>', `<div id="root">${coursesText()}</div>`))
    },
  }
}

/* course.ambot365.com. The components, styles, images, legal pages and .env files are the website's, in ../frontend. */
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production' && !loadEnv(mode, FRONTEND, 'VITE_').VITE_API_URL)
    throw new Error('Set VITE_API_URL (the admin API address) in frontend/.env.production or the build environment.')
  return {
    plugins: [react(), siteFiles()],
    envDir: FRONTEND,
    publicDir: resolve(FRONTEND, 'public'),
    define: { 'import.meta.env.VITE_SITE': JSON.stringify('courses') }, // read by frontend/src/utils/route.js
    // Files in ../frontend must use this project's packages: two copies of React break every hook.
    resolve: { dedupe: Object.keys(pkg.dependencies) },
    // Fixed ports: the local API only answers these (PublicSite:Origins in appsettings.Development.json).
    server: { port: 5174, strictPort: true, fs: { allow: ['..'] } },
    preview: { port: 4174, strictPort: true },
    build: { assetsDir: 'static' }, // apart from public/assets, so web.config can cache it for a year
  }
})
