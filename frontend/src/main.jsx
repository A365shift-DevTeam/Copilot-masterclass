import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { onSiteData } from './data/siteData.js'
import './styles.css'

// The payment page redirects to /thank-you after a successful checkout.
// The courses are their own site (../courses); everything else is the landing page.
const isThankYou = /^\/thank-you\/?$/.test(window.location.pathname)
// /{slug}: a form built on the admin's Forms page, a random 10-character link (FormService.NewSlug; web.config rewrites it to index.html).
const formSlug = window.location.pathname.match(/^\/([a-z0-9]{10})\/?$/)?.[1]

const root = ReactDOM.createRoot(document.getElementById('root'))
const render = (Page) =>
  root.render(
    <React.StrictMode>
      <Page />
    </React.StrictMode>
  )

// The thank-you page is its own chunk, so the landing page never downloads its
// confetti and the motion library behind it (~140KB).
// Both pages re-render whenever the admin values (re)load: see data/siteData.js.
if (formSlug) {
  import('./pages/PublicForm.jsx').then((m) => render(() => <m.default slug={formSlug} />))
} else if (isThankYou) {
  import('./pages/ThankYou.jsx').then((m) => {
    onSiteData(() => render(m.default))
    render(m.default)
  })
} else {
  onSiteData(() => render(App))
  render(App)
}
