import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { owlSvg } from '../src/art.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const iconDirectory = resolve(root, 'public/icons')
await mkdir(iconDirectory, { recursive: true })

const owl = owlSvg().replace('<svg ', '<svg x="10" y="10" width="340" height="340" ')
const maskableOwl = owlSvg().replace('<svg ', '<svg x="45" y="45" width="270" height="270" ')
const documentFor = (size, artwork, maskable = false) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#fff9ee"${maskable ? '' : ' rx="16"'} />
  <svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 360 360">${artwork}</svg>
</svg>`

let browser
for (const options of [{ channel: 'msedge' }, { channel: 'chrome' }, {}]) {
  try {
    browser = await chromium.launch({ ...options, headless: true })
    break
  } catch (error) {
    if (options === {}) throw error
  }
}
if (!browser) throw new Error('No browser found. Install Playwright Chromium with `npx playwright install chromium`.')
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  for (const [name, size, maskable] of [
    ['icon-192.png', 192, false],
    ['icon-512.png', 512, false],
    ['maskable-512.png', 512, true],
    ['apple-touch-icon.png', 180, false],
    ['favicon-32.png', 32, false],
  ]) {
    const svg = documentFor(size, maskable ? maskableOwl : owl, maskable)
    await page.setContent(`<img width="${size}" height="${size}" src="data:image/svg+xml,${encodeURIComponent(svg)}">`)
    await page.locator('img').screenshot({ path: resolve(iconDirectory, name), omitBackground: true })
  }
} finally {
  await browser.close()
}
