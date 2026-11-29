// Auditoria de legibilidade real de TODOS os modelos de placa (pixels impressos, não só cores do preset).
// Para cada modelo × formato e cada texto (preço, linhas do produto, cabeçalho) renderiza a folha em
// mídia de impressão três vezes: normal, texto transparente (o que está atrás) e texto marcador (onde o
// glifo está). Mede a fração do glifo cujo pixel impresso quase não difere do fundo (contraste < 1,6:1).
// Uso: CAPTURE_BASE_URL=http://127.0.0.1:5183 node scripts/qa-poster-legibility.mjs [--strict]
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'

const origin = process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:5183'
const strict = process.argv.includes('--strict')
const onlyModels = (process.env.MODELS || '').split(',').filter(Boolean)
const formats = (process.env.FORMATS || 'A4,A4X4').split(',')
// NO_BACKGROUND=1: mede a impressão com "Imprimir fundo da página" desmarcado (texto sobre papel branco).
const noBackground = process.env.NO_BACKGROUND === '1'
const outDir = path.resolve('artifacts/poster-legibility')
await fs.mkdir(outDir, { recursive: true })

const PRODUCTS = 'Cerveja Heineken Long Neck 330ml 5,99\nTelevisor Smart 50 polegadas 1.234,99\nArroz Ofertamatica Tradicional 5kg 27,90\nPão Francês kg 10,90'
// 8%: texto contornado conta o miolo (legível pela borda); vazamento real de preço mediu 10–14%.
const INVISIBLE_LIMIT = 0.08

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (error) => console.error('pageerror', error.message))

async function openEditor(formatId) {
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  await page.evaluate((off) => localStorage.setItem('ofertamatica:print-background:v1', off ? '0' : '1'), noBackground)
  await page.reload({ waitUntil: 'domcontentloaded' })
  const reject = page.getByRole('button', { name: 'Rejeitar opcionais' })
  await reject.first().click({ timeout: 6000 }).catch(() => {}) // aviso de cookies carrega depois
  await page.locator(`.format-choice[data-format-id="${formatId}"]`).click()
  await page.locator('textarea[aria-label="Lista de produtos, uma linha por produto"]').fill(PRODUCTS)
  await page.locator('.editor-actions .generate-button').click()
  await page.waitForSelector('.poster-print-root-complete .poster-card', { state: 'attached' })
  const all = page.getByRole('tab', { name: 'Todas' }).or(page.getByRole('button', { name: 'Todas', exact: true }))
  if (await all.count()) await all.first().click()
  for (let i = 0; i < 12; i += 1) {
    const more = page.getByRole('button', { name: /Mostrar mais/ })
    if (!(await more.count()) || !(await more.first().isVisible())) break
    await more.first().click()
  }
  return page.$$eval('button[data-model-art]', (buttons) => [...new Set(buttons.map((button) => button.dataset.modelArt))])
}

// Decodifica PNGs no próprio navegador (sem dependências) e mede o glifo.
async function measure(images) {
  return page.evaluate(async ({ normal, blank, marker }) => {
    const load = (b64) => new Promise((resolve) => { const img = new Image(); img.onload = () => resolve(img); img.src = 'data:image/png;base64,' + b64 })
    const [a, b, c] = await Promise.all([normal, blank, marker].map(load))
    const read = (img) => { const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height; const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, img.width, img.height).data }
    const [n, bl, m] = [a, b, c].map(read)
    const lum = (d, i) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]) }
    let glyph = 0; let invisible = 0
    for (let i = 0; i < m.length; i += 4) {
      // Marcador #ff00ff puro: G baixo e R/B altos e diferente do fundo.
      const isMarker = m[i] > 200 && m[i + 1] < 60 && m[i + 2] > 200 && !(bl[i] > 200 && bl[i + 1] < 60 && bl[i + 2] > 200)
      if (!isMarker) continue
      glyph += 1
      const l1 = lum(n, i); const l2 = lum(bl, i)
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
      if (ratio < 1.6) invisible += 1
    }
    return { glyph, invisible: glyph ? invisible / glyph : 0 }
  }, images)
}

const TARGETS = [
  // Cartaz comum (motor de layout) e cartão "2 ofertas de App" (AppPosterCard).
  { name: 'preço', selector: '.poster-field-price, .poster-app-appPrice > span, .poster-app-appPrice > span *' },
  { name: 'produto', selector: '.poster-planned-field, .poster-app-appTitle > span' },
  { name: 'chamada', selector: '.poster-app-appValidity > span, .poster-app-appRegularLabel > span, .poster-app-appRegularPrice > span, .poster-app-appRegularPrice > span *' },
  { name: 'cabeçalho', selector: '.ofertamatica-offer-ribbon, .ofertamatica-offer-ribbon *, .ofertamatica-app-ribbon, .ofertamatica-app-ribbon *' },
]

async function shot(cardIndex) {
  const card = page.locator('.poster-print-root-complete .poster-card').nth(cardIndex)
  return (await card.screenshot({ animations: 'disabled' })).toString('base64')
}

async function withStyle(css, cardIndex) {
  const handle = await page.addStyleTag({ content: css })
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const image = await shot(cardIndex)
  await handle.evaluate((node) => node.remove())
  return image
}

const report = []
for (const formatId of formats) {
  const models = (await openEditor(formatId)).filter((id) => !onlyModels.length || onlyModels.includes(id))
  await page.emulateMedia({ media: 'print' })
  for (const modelId of models) {
    await page.emulateMedia({ media: 'screen' })
    await page.locator(`button[data-model-art="${modelId}"]`).first().click()
    await page.emulateMedia({ media: 'print' })
    await page.evaluate(() => document.body.classList.add('poster-printing'))
    await page.evaluate(() => document.activeElement?.blur())
    // Amostra do "preço fora do aplicativo" (campo preenchido na revisão, não pela lista).
    await page.evaluate(() => document.querySelectorAll('.poster-print-root-complete .poster-app-appRegularPrice > span').forEach((span) => { if (!span.textContent.trim()) span.textContent = 'R$ 7,49' }))
    for (const cardIndex of [0, 1]) {
      // Corte: o retângulo real do texto não pode sair do cartaz (ex.: "1.234,99" cortado).
      const clipped = await page.evaluate((index) => {
        const card = document.querySelectorAll('.poster-print-root-complete .poster-card')[index]
        const c = card.getBoundingClientRect()
        return [...card.querySelectorAll('.poster-planned-field, .ofertamatica-offer-ribbon b, .poster-app-box > span, .ofertamatica-app-ribbon b')].flatMap((element) => {
          const range = document.createRange(); range.selectNodeContents(element)
          const r = range.getBoundingClientRect()
          const out = Math.max(c.left - r.left, r.right - c.right) // vertical: caixa da fonte excede a tinta
          return r.width && out > 1 ? [`${element.className.split(' ').pop()} ${Math.round(out)}px`] : []
        })
      }, cardIndex)
      if (clipped.length) report.push({ formatId, modelId, card: cardIndex, target: 'corte', invisible: 1, detail: clipped.join('; ') })
      const normal = await shot(cardIndex)
      await fs.writeFile(path.join(outDir, `${noBackground ? 'sem-fundo-' : ''}${formatId}-${modelId}-${cardIndex}.png`), Buffer.from(normal, 'base64'))
      for (const target of TARGETS) {
        // Especificidade alta (:not(#id)): temas usam `color: … !important` com seletor de atributo.
        const sel = target.selector.split(',').map((s) => `html body .poster-print-root-complete article.poster-card:not(#qa-x) ${s.trim()}`).join(',')
        const blank = await withStyle(`${sel}{color:transparent!important;-webkit-text-fill-color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important;fill:transparent!important}`, cardIndex)
        const marker = await withStyle(`${sel}{color:#ff00ff!important;-webkit-text-fill-color:#ff00ff!important;-webkit-text-stroke:0!important;text-shadow:none!important;filter:none!important;opacity:1!important}`, cardIndex)
        const result = await measure({ normal, blank, marker })
        if (result.glyph < 30) continue
        report.push({ formatId, modelId, card: cardIndex, target: target.name, invisible: Number(result.invisible.toFixed(3)) })
      }
    }
    await page.evaluate(() => document.body.classList.remove('poster-printing'))
  }
  await page.emulateMedia({ media: 'screen' })
}

await fs.writeFile(path.join(outDir, noBackground ? 'report-sem-fundo.json' : 'report.json'), JSON.stringify(report, null, 2))
const bad = report.filter((row) => row.invisible > INVISIBLE_LIMIT)
for (const row of bad) console.log(`RUIM ${row.formatId} ${row.modelId} card${row.card} ${row.target}: ${row.detail || (row.invisible * 100).toFixed(0) + '% do texto sem contraste'}`)
console.log(`Legibilidade: ${report.length} medições, ${bad.length} abaixo do limite (${(INVISIBLE_LIMIT * 100).toFixed(0)}% do glifo sem contraste).`)
await browser.close()
if (strict && bad.length) process.exitCode = 1
