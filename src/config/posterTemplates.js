import { POSTER_DESCRIPTION_FONT, POSTER_PRICE_FONT } from './posterTypography.js'

export const LAYOUT_CONFIG_VERSION = 10

const baseTextStyles = {
  description: { fontFamily: POSTER_DESCRIPTION_FONT, fontMin: 3.4, fontMax: 36, fontWeight: 900, lineHeight: 0.92, letterSpacing: 0, scale: 1 },
  subdescription: { fontFamily: POSTER_DESCRIPTION_FONT, fontMin: 3.4, fontMax: 36, fontWeight: 900, lineHeight: 0.92, letterSpacing: 0, scale: 1 },
  complement: { fontFamily: POSTER_DESCRIPTION_FONT, fontMin: 3.2, fontMax: 32, fontWeight: 900, lineHeight: 0.92, letterSpacing: 0, scale: 1 },
  unit: { fontFamily: POSTER_DESCRIPTION_FONT, fontMin: 3, fontMax: 15, fontWeight: 900, lineHeight: 0.94, letterSpacing: 0, scale: 0.76 },
  price: { fontMin: 8, fontMax: 40, fontWeight: 900, lineHeight: 0.84, letterSpacing: 0, scale: 1, fontFamily: POSTER_PRICE_FONT },
}

function textStyles(textScale = 1, scales = {}) {
  return Object.fromEntries(Object.entries(baseTextStyles).map(([field, style]) => [field, {
    ...style,
    fontMin: Number((style.fontMin * textScale).toFixed(2)),
    fontMax: Number((style.fontMax * textScale).toFixed(2)),
    scale: scales[field] ?? style.scale,
  }]))
}

const centered = { alignX: 'center', alignY: 'center' }
const content = (x, y, width, height, gap = 2) => ({ x, y, width, height, gap, ...centered })
const price = (x, y, width, height) => ({ x, y, width, height, ...centered })

// Calibração visual inspirada nas placas físicas usadas como referência:
// descrição mais larga/alta e preço dominando o terço inferior, sem copiar a identidade visual da loja.
export const DEFAULT_POSTER_LAYOUTS = {
  A4X8: { contentBox: content(5, 21, 90, 34, 1), priceBox: price(6, 57, 88, 36), textScale: 0.48 },
  A4X4: { contentBox: content(6, 20, 88, 42), priceBox: price(8, 63, 84, 31), textScale: 0.78 },
  A5: { contentBox: content(7, 20, 86, 43), priceBox: price(7, 65, 86, 30), textScale: 1.05 },
  A4X2_CIMA_BAIXO: { contentBox: content(6, 19, 88, 44), priceBox: price(8, 64, 84, 31), textScale: 1.02 },
  A4X2_INVERTIDO: { contentBox: content(6, 19, 88, 44), priceBox: price(8, 64, 84, 31), textScale: 1.02 },
  A4X2_APP: { contentBox: content(8, 22, 84, 34, 1.5), priceBox: price(10, 58, 80, 17), textScale: 1 },
  A4: { contentBox: content(7, 20, 86, 43), priceBox: price(7, 65, 86, 30), textScale: 1.4 },
  A3: { contentBox: content(7, 20, 86, 43), priceBox: price(7, 65, 86, 30), textScale: 2.02 },
  SRA3: { contentBox: content(7, 20, 86, 43), priceBox: price(7, 65, 86, 30), textScale: 2.15 },
}

const appBox = (x, y, width, height) => ({ x, y, width, height, ...centered })
// O cartaz App ocupa metade de um A4 paisagem (148,5 x 210 mm).
// Reservar o centro para o preco principal e empilhar as informacoes
// secundarias evita reduzir tudo para caber em uma linha inferior.
const APP_LAYOUT = {
  appTitleBox: appBox(7, 17, 86, 32),
  appPriceBox: appBox(7, 49, 86, 29),
  appValidityBox: appBox(8, 79, 84, 5),
  // Rótulo (2 linhas) à esquerda e preço à direita, na mesma etiqueta branca.
  appRegularLabelBox: appBox(11, 85, 40, 10),
  appRegularPriceBox: appBox(51, 85, 38, 10),
}

function createTemplate({ id, name, format, specialLayout }) {
  const layout = DEFAULT_POSTER_LAYOUTS[format]
  const template = {
    id,
    name,
    format,
    brandTheme: 'ofertamatica',
    backgroundImage: null,
    backgroundFile: null,
    backgroundScope: 'none',
    backgroundVisible: false,
    backgroundOpacity: 1,
    backgroundRotation: 0,
    backgroundFit: 'fill',
    backgroundPositionX: 'center',
    backgroundPositionY: 'center',
    safeArea: 3,
    showCurrency: true,
    currencyFromBackground: false,
    contentBox: layout.contentBox,
    priceBox: layout.priceBox,
    textStyles: textStyles(layout.textScale, layout.textScales),
    configVersion: LAYOUT_CONFIG_VERSION,
  }

  if (specialLayout === 'app-offer') {
    template.specialLayout = specialLayout
    Object.assign(template, structuredClone(APP_LAYOUT))
    template.appValidityText = 'OFERTA VÁLIDA ATÉ 22/09/26'
    template.appRegularLabel = 'Preço fora do aplicativo'
    template.textStyles = {
      ...template.textStyles,
      appTitle: { ...baseTextStyles.description, fontMin: 3, fontMax: 19, scale: 1 },
      appPrice: { ...baseTextStyles.price, fontMin: 6, fontMax: 38, scale: 1 },
      appValidity: { ...baseTextStyles.unit, fontMin: 2.1, fontMax: 6.2, scale: 1 },
      appRegularLabel: { ...baseTextStyles.unit, fontMin: 2.3, fontMax: 6.5, scale: 1 },
      appRegularPrice: { ...baseTextStyles.price, fontMin: 4, fontMax: 16, scale: 1 },
    }
  }

  return template
}

export const POSTER_TEMPLATES = [
  createTemplate({ id: 'ofertamatica-a4x8', name: 'A4 8x1 · A7', format: 'A4X8' }),
  createTemplate({ id: 'ofertamatica-a4x4', name: 'A4 4x1', format: 'A4X4' }),
  createTemplate({ id: 'ofertamatica-a4x2', name: 'A4 2x1', format: 'A4X2_CIMA_BAIXO' }),
  createTemplate({ id: 'ofertamatica-a4x2-invertido', name: 'A4 2x1 Invertido', format: 'A4X2_INVERTIDO' }),
  createTemplate({ id: 'ofertamatica-app', name: 'A4 2x1 App', format: 'A4X2_APP', specialLayout: 'app-offer' }),
  createTemplate({ id: 'ofertamatica-a4', name: 'A4', format: 'A4' }),
  createTemplate({ id: 'ofertamatica-a5', name: 'A5', format: 'A5' }),
  createTemplate({ id: 'ofertamatica-a3', name: 'A3', format: 'A3' }),
  createTemplate({ id: 'ofertamatica-sra3', name: 'SRA3', format: 'SRA3' }),
]

export const DEFAULT_TEMPLATE_BY_FORMAT = Object.fromEntries(POSTER_TEMPLATES.map((template) => [template.format, template.id]))
export function getPosterTemplate(templateId) { return POSTER_TEMPLATES.find((template) => template.id === templateId) || POSTER_TEMPLATES[0] }
export function getPosterTemplatesForFormat(formatId) { return POSTER_TEMPLATES.filter((template) => template.format === formatId) }
export function getDefaultTemplateForFormat(formatId) { return getPosterTemplate(DEFAULT_TEMPLATE_BY_FORMAT[formatId]) }
