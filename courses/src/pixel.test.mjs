import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { applySiteData } from '../../frontend/src/data/content.js'

let loaded, store
beforeEach(() => {
  loaded = []; store = {}
  globalThis.window = { loadLater: (src) => loaded.push(src) }
  window.top = window.self = window
  globalThis.document = {}
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
})
let n = 0
// A fresh copy each time: the module remembers that it started.
const open = async (path, id) => {
  globalThis.location = new URL(path, 'https://course.ambot365.com')
  applySiteData({ coursePixelId: id })
  const { startPixel } = await import(`./pixel.js?${n++}`)
  startPixel(); startPixel() // the admin's values load again when an offer ends
  return window.fbq?.queue
}

test('no pixel ID: nothing loads, and no purchase is marked as sent', async () => {
  assert.equal(await open('/thank-you?value=999', null), undefined)
  assert.deepEqual([loaded, store], [[], {}])
})

test('the courses page sends one PageView to the admin’s pixel', async () => {
  assert.deepEqual(await open('/', '1234567890123456'), [['init', '1234567890123456'], ['track', 'PageView']])
  assert.equal(loaded.length, 1)
})

test('thank-you sends one Purchase with the amount paid, and a refresh sends none', async () => {
  assert.deepEqual((await open('/thank-you/?value=1999', '1234567890123456'))[1], ['track', 'Purchase', { value: 1999, currency: 'INR' }])
  assert.equal((await open('/thank-you/?value=1999', '1234567890123456')).length, 1)
})

test('an unknown amount is left out, not guessed', async () => {
  assert.deepEqual((await open('/thank-you', '1234567890123456'))[1], ['track', 'Purchase'])
})
