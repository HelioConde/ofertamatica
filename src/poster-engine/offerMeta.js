import { inspectDePor } from './priceComparison.js'

// Chamada promocional (De/Por, Leve X, Atacado, Clube, 2ª unidade, validade, últimas unidades).
// Motor e cartaz usam esta mesma decisão: o motor reserva a faixa, o cartaz desenha nela.
// Retorna o "peso" de cada parte em caracteres (b vale 1,3×, small 0,8×) ou null quando não há chamada.
export function offerMetaWeights(product, template) {
  const mode = template.offerMode || 'standard'
  const parts = (() => {
    if (mode === 'de-por' && product.regularPrice) {
      const { valid, discountPercent } = inspectDePor(product.regularPrice, product.price)
      if (!valid) return null
      return [[`DE R$ ${product.regularPrice}`, 1], ['POR', 1.3], ...(discountPercent > 0 && discountPercent < 100 ? [[`${discountPercent}% OFF`, 0.8]] : [])]
    }
    if (mode === 'leve-por' && product.offerQuantity) return [[`LEVE ${product.offerQuantity} POR`, 1.3], ...(product.eachPrice ? [[`OU R$ ${product.eachPrice} CADA`, 0.8]] : [])]
    if (mode === 'atacado-varejo' && product.wholesalePrice) return [[`ATACADO${product.wholesaleQuantity ? ` · A PARTIR DE ${product.wholesaleQuantity} UN.` : ''}`, 1], [`R$ ${product.wholesalePrice}`, 1.3], ['VAREJO', 0.8]]
    if (mode === 'club-app' && product.regularPrice) return [['CLUBE / APP', 1], ['PREÇO EXCLUSIVO', 1.3], [`Normal R$ ${product.regularPrice}`, 0.8]]
    if (mode === 'second-unit' && product.secondUnitPrice) return [['2ª UNIDADE', 1], [`R$ ${product.secondUnitPrice}`, 1.3], ['1ª UNIDADE ABAIXO', 0.8]]
    if (mode === 'near-expiry') return [['PRÓXIMO À VALIDADE', 1.3], [String(template.validityText || '').trim() || 'APROVEITE E EVITE DESPERDÍCIO', 0.8]]
    if (mode === 'last-units') return [['ÚLTIMAS UNIDADES', 1.3], ['ENQUANTO DURAR O ESTOQUE', 0.8]]
    return null
  })()
  if (!parts) return null
  // +1,6 por parte: folga e espaçamento das etiquetas.
  return parts.map(([text, scale]) => (text.length + 1.6) * scale)
}

// Faixa reservada entre a descrição e o preço; fonte calculada pela altura e pela largura da faixa.
export function withOfferLayout(product, template, geometry) {
  const weights = offerMetaWeights(product, template)
  if (!weights) return { template, offer: null }
  const weight = weights.reduce((a, b) => a + b, 0)
  // Melhor divisão das partes em duas linhas (a quebra do flex segue a ordem das partes).
  const widestRow = Math.min(...weights.slice(1).map((_, i) => Math.max(
    weights.slice(0, i + 1).reduce((a, b) => a + b, 0),
    weights.slice(i + 1).reduce((a, b) => a + b, 0),
  )), weight)
  const content = template.contentBox
  // Cartaz deitado (A4x8: 105 × 74 mm) tem pouca altura: a faixa precisa de uma fração maior.
  const landscape = geometry.posterWidthMm > geometry.posterHeightMm
  const bandPct = landscape ? Math.min(15, Math.max(10, content.height * 0.32)) : Math.min(10, Math.max(7, content.height * 0.22))
  const box = { x: 6, y: content.y + content.height - bandPct, width: 88, height: bandPct }
  const widthMm = box.width / 100 * geometry.posterWidthMm
  const heightMm = box.height / 100 * geometry.posterHeightMm
  // Burbank/Inter em caixa alta: ~0,68 em por caractere com etiquetas; b (1,3em) precisa caber na altura.
  const oneRow = Math.min(heightMm * 0.5 / 1.3, widthMm / (weight * 0.68))
  // Texto longo (Atacado, Clube) fica pequeno numa linha: em duas linhas cabe quase o dobro.
  const twoRows = Math.min(heightMm / (2 * 1.3 * 1.2), widthMm / (widestRow * 0.68))
  const rows = twoRows > oneRow * 1.15 ? 2 : 1
  const fontMm = Math.max(1.4, rows === 2 ? twoRows : oneRow)
  return {
    template: { ...template, contentBox: { ...content, height: content.height - bandPct - 0.8 } },
    offer: { box, fontMm: Number(fontMm.toFixed(2)), rows },
  }
}
