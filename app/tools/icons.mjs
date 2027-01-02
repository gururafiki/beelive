// Draws the icon files again after a change of the logo in src/brand.ts: npm run icons
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { LOGO } from '../src/brand.ts'

const MINT = '#E5F1EB', HANDLE = '<circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#0F4C43" stroke-width="3"/>'
const FILES = [
  ['public/icon-192', 192, '-6 -7 46 46', LOGO, MINT],
  ['public/icon-512', 512, '-6 -7 46 46', LOGO, MINT],
  ['assets/icon', 1024, '-6 -7 46 46', LOGO, MINT],
  ['assets/icon-android', 1024, '-17 -16.5 68 68', LOGO, 'none'], // Android cuts out a circle or another shape, and has its own background
  ['assets/handle', 96, '0 0 32 32', HANDLE, 'none'], // of the sliders on phones
]

mkdirSync('assets', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage()
for (const [name, size, view, drawing, background] of FILES) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body { margin: 0 }</style><svg width="${size}" height="${size}" viewBox="${view}" style="display: block; background: ${background}">${drawing}</svg>`)
  await page.screenshot({ path: `${name}.png`, omitBackground: true })
}
await browser.close()
