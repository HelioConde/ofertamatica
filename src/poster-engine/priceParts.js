// Divide "R$ 1.234,99" em prefixo, parte inteira (com ponto de milhar), separador e centavos.
// Usado pelo motor de layout e pelo desenho do preço, para que a medida seja igual ao que é impresso.
export function splitPriceText(value) {
  const raw = String(value || '').trim()
  const match = raw.match(/^(.*?)(\d{1,3}(?:\.\d{3})+|\d+)([,.])(\d{1,2})$/)
  if (!match) return { raw, prefix: '', major: '', separator: '', cents: '' }
  return { raw, prefix: match[1].trim(), major: match[2], separator: match[3], cents: match[4] }
}
