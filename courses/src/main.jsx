import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { startPixel } from './pixel.js'
import { onSiteData } from '../../frontend/src/data/siteData.js'
import '../../frontend/src/styles.css'

const root = ReactDOM.createRoot(document.getElementById('root'))
const render = (Page) => root.render(<React.StrictMode><Page /></React.StrictMode>)

// Runs on every (re)load of the admin values. Set before anything else loads, so the first one is never missed.
let Page = null
onSiteData(() => { startPixel(); if (Page) render(Page) })

const show = (P) => { Page = P; render(P) }
// The checkout sends buyers here. Its own chunk: the confetti stays out of the courses page.
if (/^\/thank-you\/?$/.test(window.location.pathname)) import('../../frontend/src/pages/ThankYou.jsx').then((m) => show(m.default))
else show(App)
