// Draws the icon files again after a change of the logo in src/brand.ts: npm run icons
import { chromium } from '@playwright/test'
import { LOGO } from '../src/brand.ts'

const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage()
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body { margin: 0 }</style><svg width="${size}" height="${size}" viewBox="-6 -7 46 46" style="display: block; background: #E5F1EB">${LOGO}</svg>`)
  await page.screenshot({ path: `public/icon-${size}.png` })
}
await browser.close()
