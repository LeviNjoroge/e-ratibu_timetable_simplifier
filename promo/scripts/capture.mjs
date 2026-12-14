import { chromium } from 'playwright-core'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const APP = 'http://localhost:4173/'
const OUT = new URL('../public/shots/', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1').replace(/%20/g, ' ')
const TTT = new URL('../../fixtures/kisii-teaching-jan25.pdf', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1').replace(/%20/g, ' ')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
const b = await chromium.launch({ executablePath: CHROME })
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light', locale: 'en-KE', timezoneId: 'Africa/Nairobi' }
const ctx = await b.newContext(phone)
const p = await ctx.newPage()
p.on('pageerror', (e) => errors.push(e.message))
const shot = (name, opts = {}) => p.screenshot({ path: OUT + name + '.png', ...opts })

if (process.argv[2] !== 'desk') {
await p.goto(APP); await wait(1400)
await shot('01-home')
await shot('01-home-full', { fullPage: true })
// file name without "TTT" so the app doesn't pre-select, and both choices show evenly
await p.setInputFiles('input[type=file]', { name: 'Kisii TTT Jan-Apr.pdf', mimeType: 'application/pdf', buffer: (await import('node:fs')).readFileSync(TTT) })
await p.waitForSelector('.kind'); await wait(700)
await shot('02-kind')
await p.locator('.kind').first().click()
await wait(260); await shot('03-reading')
await p.waitForSelector('.pick .search input', { timeout: 60000 }); await wait(500)
await shot('04-picker')
await p.locator('.pick .search input').click()
await p.keyboard.type('BSMA 443, BSMA 413, LINS 331, ENGL 222, AGED 435', { delay: 5 })
await wait(600); await shot('05-paste')
await p.click('.bulk .btn'); await wait(700)
await shot('06-choose')
await p.locator('.sitting').nth(0).click(); await wait(150)
await p.locator('.sitting').nth(1).click(); await wait(500)
await shot('07-chosen')
await p.click('.tray .btn'); await p.waitForSelector('.next'); await wait(1600)
await shot('08-plan')
await shot('08-plan-full', { fullPage: true })
await p.click('text=Add to calendar'); await wait(900)
await shot('09-remind')
await p.click('.sheet .x'); await wait(500)
// share it with the class
await p.locator('.share-card button').click(); await wait(1500)
await p.locator('.share-card, .notices').first().scrollIntoViewIfNeeded().catch(() => {})
await shot('10-shared')
// offline
await ctx.setOffline(true); await p.goto(APP); await wait(1200)
await shot('11-offline')
await ctx.setOffline(false)

// a classmate searches for it
const c2 = await b.newContext(phone); const q = await c2.newPage()
await q.goto(APP); await wait(900)
await q.locator('input[placeholder^="Search your school"]').scrollIntoViewIfNeeded()
await q.locator('input[placeholder^="Search your school"]').click()
await q.keyboard.type('kisii', { delay: 60 }); await wait(1300)
await q.screenshot({ path: OUT + '12-search.png' })

}
// table maker on a laptop
const d = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', timezoneId: 'Africa/Nairobi' })).newPage()
await d.goto(APP); await wait(600)
await d.setInputFiles('input[type=file]', TTT); await d.waitForSelector('.kind')
await d.locator('.kind', { hasText: 'Class' }).click()
await d.waitForSelector('.pick .search input', { timeout: 60000 })
await d.fill('.pick .search input', 'BSMA 443, BSMA 413, LINS 331, AGED 435, EPSC 123, DLAW 0222')
await wait(300); await d.click('.bulk .btn'); await wait(400)
const ss = d.locator('.sitting'); const n = await ss.count(); for (let i = 0; i < Math.min(n, 3); i++) await ss.nth(i).click()
await d.click('text=See my timetable'); await d.waitForSelector('.next'); await wait(800)
await d.screenshot({ path: OUT + '13-plan-desk.png' })
await d.click('text=Make a printable table'); await d.waitForSelector('.sheet-doc'); await wait(600)
await d.fill('#tm-h', 'Sem 2 classes')
for (const [lay, sw, name] of [['By time', 1, 'time-teal'], ['By time', 3, 'time-clay'], ['By time', 5, 'time-cobalt'], ['List', 4, 'list-forest'], ['By day', 2, 'day-ink']]) {
  await d.click(`.seg label:has-text("${lay}")`); await d.click(`.swatch:nth-child(${sw})`); await wait(500)
  await d.screenshot({ path: OUT + `14-maker-${name}.png` })
  await d.setViewportSize({ width: 2600, height: 1600 }); await wait(250)
  await d.evaluate(() => { const p = document.querySelector('.preview'); p.style.overflow = 'visible'; p.style.width = 'max-content'; p.style.maxWidth = 'none' })
  await d.locator('.sheet-doc').screenshot({ path: OUT + `15-sheet-${name}.png` })
  await d.setViewportSize({ width: 1440, height: 900 }); await d.evaluate(() => { const p = document.querySelector('.preview'); p.style.overflow = ''; p.style.width = ''; p.style.maxWidth = '' })
}
console.log('errors', errors)
await b.close()
