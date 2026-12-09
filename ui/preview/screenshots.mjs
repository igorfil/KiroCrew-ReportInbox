// Regenerates the README screenshots in assets/ from the preview, using headless Chrome over the DevTools protocol.
// Build and serve the preview first (see README), then: node ui/preview/screenshots.mjs [chrome-path]
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const CHROME = process.argv[2] || process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PAGE = 'http://127.0.0.1:5180/?demo'
const ASSETS = path.resolve(import.meta.dirname, '../../assets')
const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`
const clickText = (text) => `[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})).click()`
const groupBy = (value) => `(() => { const s = document.querySelector('.ri-group-by select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })) })()`

const SHOTS = [
  { file: 'screenshot-cards-light.png', scheme: 'light' },
  { file: 'screenshot-cards-dark.png', scheme: 'dark' },
  { file: 'screenshot-reader.png', scheme: 'dark', step: click('[data-report-key="weekly-cost-report"]') },
  { file: 'screenshot-digest.png', scheme: 'light', step: `${clickText('Digest')}; ${groupBy('day')}` },
  { file: 'screenshot-menu.png', scheme: 'light', step: click('[data-menu-for="weekly-cost-report"]') },
  { file: 'screenshot-settings.png', scheme: 'light', step: clickText('Settings') },
]

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function capture({ file, scheme, step }, port) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`,
    `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'report-inbox-shot-'))}`, 'about:blank',
  ], { stdio: 'ignore' })
  try {
    let page = null
    for (let i = 0; i < 80 && !page; i++) {
      await wait(250)
      const targets = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).catch(() => [])
      page = targets.find((t) => t.type === 'page')
    }
    if (!page) throw new Error('Chrome did not start')
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve)
      ws.addEventListener('error', () => reject(new Error('could not connect to Chrome')))
    })
    let id = 0
    const pending = new Map()
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data)
      pending.get(msg.id)?.(msg)
      pending.delete(msg.id)
    })
    const send = (method, params = {}) => new Promise((resolve) => {
      pending.set(++id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 2, mobile: false })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] })
    await send('Page.navigate', { url: PAGE })
    await wait(2500)
    if (step) {
      await send('Runtime.evaluate', { expression: step })
      await wait(1200)
    }
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(path.join(ASSETS, file), Buffer.from(shot.result.data, 'base64'))
    console.log('saved', file)
    ws.close()
  } finally {
    chrome.kill()
  }
}

for (const shot of SHOTS) await capture(shot, 9222 + Math.floor(Math.random() * 700))
process.exit(0)
