import { offers, stores } from '../src/assets/engine/offers.js'
import assert from 'node:assert/strict'

// Run on demand, outside the browser: the storefronts don't expose a CORS API.
async function load(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  assert.ok(response.ok, `HTTP ${response.status}: ${url}`)
  return response.text()
}

async function product(item) {
  const html = await load(item.url)
  const scripts = html.matchAll(/<script[^>]+ld\+json[^>]*>([\s\S]+?)<\/script>/gi)
  const products = [...scripts].flatMap(m => JSON.parse(m[1]))
  const data = products.find(p => p.offers || p['s:offers'])
  const offer = data?.offers ?? data?.['s:offers']?.[0]
  assert.ok(offer, `No Offer metadata for ${item.name}`)
  const field = name => offer[name] ?? offer[`s:${name}`]
  assert.match(field('availability'), /schema\.org\/InStock$/)
  assert.equal(field('priceCurrency'), 'PLN')
  assert.equal(
    Number(field('price')),
    item.price,
    `Check ${item.name}: ${field('price')} PLN, expected ${item.price}`,
  )
  const capacity = data.additionalProperty?.find(p => p.name === 'Pojemność')?.value
  if (capacity) assert.equal(parseFloat(capacity), item.litres)
  const country = offer.shippingDetails?.shippingDestination?.addressCountry
  if (country) assert.equal(country, 'PL')
  console.log(
    `InStock  ${item.store}  ${item.name}  ${item.litres} L  ${item.price.toFixed(2)} PLN`,
  )
}
console.log(`Storefront check: ${new Date().toISOString()}`)
const checks = await Promise.allSettled(
  Object.entries(stores).map(async ([name, store]) => {
    const terms = await load(store.terms)
    assert.match(terms, /Kurier\s+(DPD|InPost)/i)
    console.log(`Courier  ${name}  ${store.terms}`)
    for (const item of offers.filter(o => o.store === name)) await product(item)
  }),
)
for (const check of checks) {
  if (check.status === 'rejected') {
    console.error(check.reason)
    process.exitCode = 1
  }
}
