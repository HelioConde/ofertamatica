import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import PosterSheet from './posters/PosterSheet'
import { AdUnit } from './AdUnit'
import PaperGuide from './PaperGuide'
import FormatOptionCard from './FormatOptionCard'
import { getPosterFormat, POSTER_FORMAT_OPTIONS } from '../config/posterFormats'
import { getDefaultTemplateForFormat } from '../config/posterTemplates'
import { POSTER_MODEL_PRESETS } from '../config/posterModelPresets'
import { curatedModelsForSlug } from '../config/modelEditorialCollections'
import { createPosterLayouts } from '../poster-engine/layoutPlan'
import { parseProductList } from '../poster-engine/parseProduct'
import { createBrowserTextMeasure } from '../utils/posterBrowserMeasure'
import { resolveReadableHeaderTextColor, resolveReadablePriceColor, resolveReadableTextColor } from '../utils/posterColorContrast'
import { modelPopularityBadge, recordPersonalModelSelection, sortPosterModels } from '../utils/modelPopularity'
import { useModelPopularity } from '../utils/useModelPopularity'
import { trackEvent } from '../utils/telemetry'
import {
  PUBLIC_PAGES,
  SEO_FAQS,
  SEO_PAGES,
  SITE_URL,
} from '../seo/seoPages'
import { searchTopicsFor } from '../seo/searchIntent'
import RetailCalculator from './RetailCalculator'
import RetailListReview from './RetailListReview'
import '../styles/validade-zero.css'
// Estilos editoriais só são necessários nas páginas públicas.
// O gerador de SEO adiciona a mesma folha ao HTML destas rotas para evitar FOUC.
import '../styles/marketing.css'
import '../styles/background-gallery.css'
import '../styles/model-popularity.css'
import '../styles/product-photo.css'

const PrintableBackgroundGallery = lazy(() => import('./PrintableBackgroundGallery'))

const CREATOR_META = {
  title: 'Placas para Mercado Online Grátis | Ofertamática',
  description: 'Crie placas para mercado online e cartazes de oferta para supermercado grátis. Importe produtos, escolha A4, A5 ou A3, personalize e imprima sem cadastro.',
  path: '/',
}

const MODEL_HEADER_URLS = Object.fromEntries(Object.entries(import.meta.glob('../../img/headers/*.png', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.split('/').pop(), url]))

const POSTER_STYLE_KEY = 'ofertamatica:poster-style:v1'

const MODEL_PRESETS = POSTER_MODEL_PRESETS

// Busca de catálogo em português: a digitação sem acento deve localizar
// os mesmos modelos que o nome oficial, sem mudar os rótulos apresentados.
const normalizeModelSearch = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('pt-BR')

function upsertMeta(name, content) {
  let tag = document.querySelector(`meta[name="${name}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', name)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function upsertPropertyMeta(property, content) {
  let tag = document.querySelector(`meta[property="${property}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('property', property)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setCanonical(path) {
  let canonical = document.querySelector('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }
  const normalized = path === '/' ? '/' : '/' + String(path).replace(/^\/+|\/+$/g, '') + '/'
  canonical.href = SITE_URL + normalized
  return canonical.href
}

function setStructuredData(id, value) {
  document.getElementById(id)?.remove()
  const node = document.createElement('script')
  node.id = id
  node.type = 'application/ld+json'
  node.textContent = JSON.stringify(value)
  document.head.appendChild(node)
  return () => node.remove()
}

function usePageHead(page, { creator = false } = {}) {
  useEffect(() => {
    const path = page.path || '/' + (page.slug || '')
    const canonical = setCanonical(path)
    document.title = page.title
    upsertMeta('description', page.description)
    upsertMeta('robots', 'index,follow,max-image-preview:large')
    upsertPropertyMeta('og:title', page.title)
    upsertPropertyMeta('og:description', page.description)
    upsertPropertyMeta('og:url', canonical)
    upsertPropertyMeta('og:type', page.paperChoices ? 'article' : 'website')
    upsertPropertyMeta('og:image', SITE_URL + '/icons/icon-512.png')
    upsertPropertyMeta('og:image:width', '512')
    upsertPropertyMeta('og:image:height', '512')
    upsertPropertyMeta('og:image:alt', 'Logotipo do Ofertamática, criador de cartazes de oferta grátis')
    upsertMeta('twitter:card', 'summary')
    upsertMeta('twitter:image', SITE_URL + '/icons/icon-512.png')
    upsertMeta('twitter:title', page.title)
    upsertMeta('twitter:description', page.description)

    const cleanup = []
    const organization = {
      '@type': 'Organization',
      name: 'Ofertamática',
      url: SITE_URL + '/',
      logo: SITE_URL + '/icons/icon-192.png',
    }
    const publicPageType = page.slug === 'sobre'
      ? 'AboutPage'
      : page.slug === 'fale-conosco'
        ? 'ContactPage'
        : 'WebPage'

    cleanup.push(setStructuredData('ofertamatica-page-schema', creator ? {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Ofertamática',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: SITE_URL + '/',
      description: page.description,
      publisher: organization,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    } : {
      '@context': 'https://schema.org',
      '@type': publicPageType,
      name: page.heading || page.title,
      description: page.description,
      url: canonical,
      dateModified: page.updatedAt ? (() => {
        const names = { janeiro: '01', fevereiro: '02', março: '03', abril: '04', maio: '05', junho: '06',
          julho: '07', agosto: '08', setembro: '09', outubro: '10', novembro: '11', dezembro: '12' }
        const match = page.updatedAt.match(/(\d{1,2}) de ([a-zç]+) de (\d{4})/i)
        return match && names[match[2].toLocaleLowerCase('pt-BR')]
          ? `${match[3]}-${names[match[2].toLocaleLowerCase('pt-BR')]}-${match[1].padStart(2, '0')}`
          : undefined
      })() : undefined,
      publisher: organization,
      isPartOf: { '@type': 'WebSite', name: 'Ofertamática', url: SITE_URL + '/', publisher: organization },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Ofertamática', item: SITE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: page.heading || page.title, item: canonical },
        ],
      },
    }))

    document.getElementById('ofertamatica-faq-schema')?.remove()
    if (!creator && page.paperChoices) {
      cleanup.push(setStructuredData('ofertamatica-article-schema', {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: page.heading,
        description: page.description,
        mainEntityOfPage: canonical,
        inLanguage: 'pt-BR',
        author: organization,
        publisher: organization,
      }))
    } else {
      document.getElementById('ofertamatica-article-schema')?.remove()
    }

    return () => cleanup.forEach((fn) => fn?.())
  }, [creator, page])

  return null
}

export function CreatorSeoHead() {
  usePageHead(CREATOR_META, { creator: true })
  return null
}

function SeoHead({ page }) {
  usePageHead(page)
  return null
}

export function getPublicPage(pathname) {
  const clean = String(pathname || '/').replace(/^\/+|\/+$/g, '')
  return PUBLIC_PAGES.find((page) => page.slug === clean) || null
}

export function getSeoPage(pathname) {
  const clean = String(pathname || '/').replace(/^\/+|\/+$/g, '')
  return SEO_PAGES.find((page) => page.slug === clean) || null
}

function AiTeaser({ onCreate, compact = false }) {
  return (
    <section className={`ai-teaser ${compact ? 'compact' : ''}`}>
      <div className="ai-teaser-copy">
        <span className="marketing-kicker">PRÓXIMA IMPLEMENTAÇÃO</span>
        <h2>Crie seu cartaz com IA</h2>
        <p>Estamos preparando inteligência artificial para interpretar sua lista de produtos, organizar as informações e reduzir ajustes manuais.</p>
        <div className="ai-feature-row">
          <span>✦ Interpretação inteligente</span>
          <span>✦ Revisão antes de aplicar</span>
          <span>✦ Mais velocidade no varejo</span>
        </div>
      </div>
      <div className="ai-teaser-action">
        <span className="coming-soon-pill">EM BREVE</span>
        <button type="button" onClick={onCreate}>Criar cartaz agora</button>
        <small>O editor atual continua grátis.</small>
      </div>
    </section>
  )
}

function FaqSection() {
  return (
    <section className="marketing-section faq-section">
      <div className="marketing-heading">
        <span className="marketing-kicker">DÚVIDAS FREQUENTES</span>
        <h2>Respostas rápidas</h2>
        <p>As dúvidas mais comuns sobre criação, formatos e impressão.</p>
      </div>
      <div className="faq-grid">
        {SEO_FAQS.slice(0, 8).map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function MarketingFooter() {
  return (
    <footer className="marketing-footer">
      <div className="marketing-footer-brand">
        <a className="marketing-footer-identity" href="/" aria-label="Ofertamática — página inicial">
          <img className="marketing-footer-icon" src="/icons/icon-192.png?v=20261008b" width="32" height="32" alt="" decoding="async" />
          <strong>Ofertamática</strong>
        </a>
        <span>Da lista de produtos às placas prontas para imprimir.</span>
      </div>
      <nav aria-label="Links institucionais">
        <a href="/">Criar placas</a>
        <a href="/como-funciona/">Como funciona</a>
        <a href="/guias-para-varejo/">Guias</a>
        <a href="/validade-zero/">Validade Zero</a>
        <a href="/qual-papel-usar-para-cartaz/">Papel para cartazes</a>
        <a href="/sobre/">Sobre</a>
        <a href="/fale-conosco/">Fale conosco</a>
        <a href="mailto:atendimento@ofertamatica.com.br">E-mail de atendimento</a>
        <a href="/privacidade/">Privacidade</a>
        <button type="button" className="marketing-footer-privacy-button"
          onClick={() => window.dispatchEvent(new Event('oferta-open-consent'))}>
          Preferências de cookies
        </button>
        <a href="/termos/">Termos</a>
      </nav>
      <small>Grátis · sem cadastro obrigatório para começar</small>
    </footer>
  )
}

function ModelCard({ item, onCreate, badge }) {
  const headerFooterStyle = item.headerFooterStyle || 'moldura'
  const offerMode = item.offerMode || 'standard'

  // A galeria deve mostrar exatamente as mesmas cores que o editor aceita.
  // Assim, um modelo nunca muda de aparência depois que o usuário clica em “Usar este modelo”.
  const resolvedTextColor = resolveReadableTextColor(item.background, item.text)
  const resolvedPriceColor = resolveReadablePriceColor(item.background, item.price)
  const resolvedHeaderTextColor = resolveReadableHeaderTextColor(item.header, item.headerText)

  const format = useMemo(() => getPosterFormat('A4'), [])
  const measure = useMemo(() => createBrowserTextMeasure(), [])
  const preview = useMemo(() => {
    const parsed = parseProductList(`${item.product} ${item.value}`)[0] || {
      id: `model-${item.id}`,
      description: item.product,
      subdescription: '',
      complement: '',
      unit: '',
      price: item.value,
    }
    const product = {
      ...parsed,
      id: `model-${item.id}`,
      price: item.value,
      imageDataUrl: item.sampleImage || '',
      regularPrice: item.previewRegularPrice || (['de-por', 'clube', 'app'].includes(item.id) ? '24,90' : parsed.regularPrice),
      offerQuantity: item.id === 'leve-mais' ? '3' : parsed.offerQuantity,
      eachPrice: item.id === 'leve-mais' ? item.value : parsed.eachPrice,
      wholesalePrice: item.id === 'atacado' ? '4,99' : parsed.wholesalePrice,
      wholesaleQuantity: item.id === 'atacado' ? '6' : parsed.wholesaleQuantity,
      secondUnitPrice: item.id === 'segunda-unidade' ? '9,99' : parsed.secondUnitPrice,
    }
    const template = {
      ...getDefaultTemplateForFormat('A4'),
      headerStyle: 'retail',
      headerText: item.label,
      headerImage: MODEL_HEADER_URLS[item.headerImageId] || '',
      headerFooterStyle,
      offerMode,
      validityText: item.validityText || '',
      limitText: '',
      showCurrency: true,
      photoLayout: item.photoLayout || 'off',
      backgroundImage: '',
      backgroundVisible: false,
    }
    const layouts = createPosterLayouts([product], template, format, measure)
    return { product, template, layouts }
  }, [format, headerFooterStyle, item, measure, offerMode])

  function useModel() {
    try {
      localStorage.setItem(POSTER_STYLE_KEY, JSON.stringify({
        backgroundColor: item.background,
        textColor: resolvedTextColor,
        priceColor: resolvedPriceColor,
        headerColor: item.header,
        headerTextColor: resolvedHeaderTextColor,
        fontFamily: '"Burbank Big Cd Bk", Impact, "Arial Black", sans-serif',
        descriptionFontFamily: 'auto',
        priceFontFamily: '"Futura Price", Impact, "Arial Black", sans-serif',
        headerStyle: 'retail',
        headerText: item.label,
        headerImage: item.headerImageId || '',
        headerFooterStyle,
        showCurrency: true,
        offerMode,
        photoLayout: item.photoLayout || 'off',
        validityText: item.validityText || '',
        limitText: '',
      }))
    } catch {
      // Mesmo sem armazenamento local, o usuário ainda pode abrir o criador.
    }
    recordPersonalModelSelection(item.id)
    trackEvent('model_selected', { modelId: item.id })
    onCreate()
  }

  const pxPerMm = 96 / 25.4
  const naturalWidth = format.widthMm * pxPerMm
  const naturalHeight = format.heightMm * pxPerMm
  const isWhiteBlackFriday = /^bf-eco-/.test(headerFooterStyle)
  const scale = isWhiteBlackFriday ? 0.276 : 0.245

  return (
    <article className={'model-showcase-card model-showcase-card-real' + (isWhiteBlackFriday ? ' model-showcase-card-white-black-friday' : '')}>
      {badge ? <span className="model-showcase-badge">{badge}</span> : null}
      <div
        className="model-real-poster-shell"
        style={{
          '--poster-background': item.background,
          '--poster-price-color': resolvedPriceColor,
          '--poster-text-color': resolvedTextColor,
          '--poster-header-color': item.header,
          '--poster-header-text-color': resolvedHeaderTextColor,
          '--poster-font-family': '"Burbank Big Cd Bk", Impact, "Arial Black", sans-serif',
          '--poster-description-font-family': '"Burbank Big Cd Bk", Impact, "Arial Black", sans-serif',
          '--poster-price-font-family': '"Futura Price", Impact, "Arial Black", sans-serif',
          height: naturalHeight * scale,
        }}
        aria-label={`Prévia real do modelo ${item.name}`}
      >
        <div
          className="model-real-poster-scale"
          style={{
            width: naturalWidth,
            height: naturalHeight,
            transform: `scale(${scale})`,
          }}
        >
          <PosterSheet
            format={format}
            products={[preview.product]}
            template={preview.template}
            layoutPlans={preview.layouts}
            showBackground
          />
        </div>
      </div>
      <div className="model-card-copy">
        <span className="model-category">{item.category}</span>
        <strong>{item.name}</strong>
        <p>{item.note}</p>
        <button type="button" aria-label={`Usar modelo ${item.name} no criador`} onClick={useModel}>Usar este modelo</button>
      </div>
    </article>
  )
}

function relatedPages(page) {
  const sameGroup = SEO_PAGES.filter((item) => item.slug !== page.slug && item.group === page.group)
  const others = SEO_PAGES.filter((item) => item.slug !== page.slug && item.group !== page.group)
  return [...sameGroup, ...others].slice(0, 3)
}

const HOW_RELATED_GUIDES = [
  {
    name: 'Formato e quantidade por folha',
    title: 'Escolha o tamanho ideal para cada cartaz',
    text: 'Compare oito formatos: A4 com uma ou várias placas, A5 para balcão e A3 para vitrines. Veja o tamanho físico antes de começar.',
    link: '/formatos/',
    linkLabel: 'Comparar formatos',
  },
  {
    name: 'Papel e impressão',
    title: 'Imprima no papel e na escala corretos',
    text: 'Confira o tipo de papel, a gramatura e a orientação da folha. Faça uma prova antes de imprimir várias ofertas.',
    link: '/qual-papel-usar-para-cartaz/',
    linkLabel: 'Ver guia de impressão',
  },
]

// Segmentação por intenção de uso; um cartaz pertence a apenas um grupo.
const BLACK_FRIDAY_STYLE_FILTERS = [
  { id: 'todos', label: 'Todos os estilos' },
  { id: 'economicos', label: 'Fundo branco · econômico', models: ['black-friday-economico', 'black-friday-branco-impacto', 'esquenta-black-friday-antecipada', 'esquenta-black-friday-de-por', 'esquenta-black-friday-semana', 'esquenta-black-friday-especial'] },
  { id: 'classicos', label: 'Clássicos', models: ['black-friday', 'black-friday-white'] },
  { id: 'esquenta', label: 'Esquenta Black Friday', models: ['esquenta-black-friday-antecipada', 'esquenta-black-friday-de-por', 'esquenta-black-friday-semana', 'esquenta-black-friday-especial'] },
  { id: 'preco-direto', label: 'Preço direto', models: ['black-friday-etiqueta', 'black-friday-kit', 'black-friday-premium'] },
  { id: 'de-por', label: 'De / Por', models: ['black-friday-de-por', 'esquenta-black-friday-de-por', 'de-por'] },
  { id: 'impacto', label: 'Alto impacto', models: ['black-friday-relampago', 'black-friday-estouro', 'relampago'] },
]

const NATAL_STYLE_FILTERS = [
  { id: 'todos', label: 'Todos os estilos' },
  { id: 'simples', label: 'Simples · sem ilustração', models: ['natal-simples-vermelho', 'natal-simples-verde', 'natal-simples-creme'] },
  { id: 'economicos', label: 'Fundo branco · econômico', models: ['natal-simples-vermelho', 'natal-simples-verde', 'natal-economico', 'natal-ceia'] },
  { id: 'de-por', label: 'De / Por', models: ['natal-de-por'] },
  { id: 'coloridos', label: 'Coloridos', models: ['natal', 'natal-vermelho', 'natal-verde'] },
]

const GALLERY_STYLE_FILTERS = { 'cartaz-black-friday': BLACK_FRIDAY_STYLE_FILTERS, 'cartaz-de-natal': NATAL_STYLE_FILTERS }

function CuratedModelSection({ slug, onCreate }) {
  const [seasonFilter, setSeasonFilter] = useState('todos')
  const collection = curatedModelsForSlug(slug)
  if (!collection) return null
  const seasonal = slug === 'placas-sazonais'
  const gallery = collection.gallery
  const styleFilters = GALLERY_STYLE_FILTERS[slug]
  const selected = collection.models.map((id) => POSTER_MODEL_PRESETS.find((item) => item.id === id)).filter(Boolean)
  const filters = seasonal ? [
    { id: 'todos', label: 'Todas as campanhas' },
    { id: 'black-friday', label: 'Black Friday' },
    { id: 'halloween', label: 'Halloween' },
    { id: 'natal', label: 'Natal' },
    { id: 'outros', label: 'Outras datas' },
  ] : styleFilters || []
  const filtered = seasonFilter === 'todos' ? selected : selected.filter((model) => {
    if (styleFilters) return filters.find((option) => option.id === seasonFilter)?.models?.includes(model.id)
    if (!seasonal) return true
    if (seasonFilter === 'black-friday') return model.id.startsWith('black-friday') || model.id.startsWith('esquenta-black-friday')
    if (seasonFilter === 'outros') return !model.id.startsWith('black-friday') && !model.id.startsWith('esquenta-black-friday') && model.id !== 'halloween' && !model.id.startsWith('natal')
    if (seasonFilter === 'natal') return model.id.startsWith('natal')
    return model.id === seasonFilter
  })
  return (
    <section id={gallery?.anchor} tabIndex={gallery ? -1 : undefined} className="marketing-section curated-model-section" aria-label={gallery?.label || 'Modelos para usar nesta página'}>
      <div className="marketing-heading">
        <span className="marketing-kicker">EXEMPLOS EDITÁVEIS</span>
        <h2>{collection.heading}</h2>
        <p>{collection.intro}</p>
      </div>
      {filters.length ? (
        <div className="seasonal-gallery-toolbar">
          <div className="seasonal-gallery-filters" role="group" aria-label={seasonal ? 'Filtrar campanhas' : gallery?.filterLabel}>
            {filters.map((filter) => <button key={filter.id} type="button" aria-pressed={seasonFilter === filter.id}
              onClick={() => setSeasonFilter(filter.id)}>{filter.label}</button>)}
          </div>
          <span role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'modelo disponível' : 'modelos disponíveis'}</span>
        </div>
      ) : null}
      <div className="model-showcase-grid curated-model-grid">
        {filtered.map((model) => <ModelCard key={model.id} item={model} onCreate={onCreate} />)}
      </div>
      <p className="curated-model-note"><strong>Preços fictícios nas prévias.</strong> {collection.note}</p>
      <a className="curated-model-all-link" href="/modelos/">Comparar todos os modelos de cartazes <span aria-hidden="true">→</span></a>
    </section>
  )
}

function SearchTopicSections({ slug }) {
  const isHow = slug === 'como-funciona'
  const topics = isHow ? [...searchTopicsFor(slug), ...HOW_RELATED_GUIDES] : searchTopicsFor(slug)
  if (!topics.length) return null

  return (
    <section
      className={'marketing-section store-use-section ' + (isHow ? 'how-guide-section' : '')}
      aria-label="Orientações para criar placas e cartazes"
    >
      <div className="marketing-heading">
        <span className="marketing-kicker">{isHow ? 'PRÓXIMOS PASSOS' : 'GUIA DE CRIAÇÃO'}</span>
        <h2>{isHow ? 'Da planilha à impressão, sem complicação' : 'Escolha o tipo de cartaz certo para sua loja'}</h2>
        <p>{isHow ? 'Explore recursos que ajudam a preparar, personalizar e imprimir placas no tamanho certo.' : 'Dicas de criação, formatos e aplicação no dia a dia do varejo.'}</p>
      </div>
      <div className={'store-use-grid' + (topics.length === 1 ? ' store-use-grid-single' : '')}>
        {topics.map((topic, index) => (
          <article className="store-use-topic" key={topic.name}>
            <span className="store-use-topic-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <h3>{topic.title}</h3>
            <p>{topic.text}</p>
            <a href={topic.link}>{topic.linkLabel} <span aria-hidden="true">→</span></a>
          </article>
        ))}
      </div>
    </section>
  )
}

export function PublicPage({ page, onCreate, onChooseFormat }) {
  const [modelQuery, setModelQuery] = useState('')
  const modelSearchRef = useRef(null)
  const [modelCategory, setModelCategory] = useState('Todos')
  const [modelLimit, setModelLimit] = useState(12)
  const [modelView, setModelView] = useState('grade')
  const [modelSort, setModelSort] = useState('featured')
  const { globalCounts, personalCounts } = useModelPopularity(page.slug === 'modelos')
  const [modelMode, setModelMode] = useState(() => window.location.hash === '#fundos-para-imprimir' ? 'backgrounds' : 'filled')
  function chooseModelMode(mode) {
    setModelMode(mode)
    // Hash permite compartilhar um atalho direto sem criar página duplicada para SEO.
    window.history.replaceState(window.history.state, '', mode === 'backgrounds' ? '/modelos/#fundos-para-imprimir' : '/modelos/')
  }
  const [guideCategory, setGuideCategory] = useState('Todos')
  const [guideQuery, setGuideQuery] = useState('')
  // Mostra seis opções de início em telas pequenas; filtros sempre exibem
  // todos os resultados correspondentes e o catálogo completo continua acessível.
  const [guideLimit, setGuideLimit] = useState(() =>
    window.matchMedia('(max-width: 650px)').matches ? 6 : SEO_PAGES.length
  )
  const [copySupportStatus, setCopySupportStatus] = useState('')
  const copySupportEmail = async () => {
    if (!navigator.clipboard?.writeText) {
      setCopySupportStatus('Cópia automática indisponível. Selecione o endereço acima para copiar.')
      return
    }
    try {
      await navigator.clipboard.writeText('atendimento@ofertamatica.com.br')
      setCopySupportStatus('E-mail copiado para a área de transferência.')
    } catch {
      setCopySupportStatus('Não foi possível copiar automaticamente. Selecione o endereço acima.')
    }
  }
  const isModels = page.slug === 'modelos'
  const isFormats = page.slug === 'formatos'
  const isPaperGuide = page.slug === 'qual-papel-usar-para-cartaz'
  const isHow = page.slug === 'como-funciona'
  const isGuides = page.slug === 'guias-para-varejo'
  const isValidadeZero = page.slug === 'conheca-validade-zero'
  const isLegal = Boolean(page.legal)
  const isTrust = Boolean(page.trust)
  const isInstitutional = isLegal || isTrust
  const guideGroups = SEO_PAGES.reduce((acc, item) => {
    ;(acc[item.group] ||= []).push(item)
    return acc
  }, {})
  const guideCategoryNames = Object.keys(guideGroups)
  const normalizedGuideQuery = guideQuery.trim().toLocaleLowerCase('pt-BR')
  const visibleGuides = SEO_PAGES.filter((item) => {
    if (guideCategory !== 'Todos' && item.group !== guideCategory) return false
    if (!normalizedGuideQuery) return true
    return [item.heading, item.eyebrow, item.group, item.description, item.lead]
      .join(' ')
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedGuideQuery)
  })
  const guideFiltered = guideCategory !== 'Todos' || Boolean(normalizedGuideQuery)
  const displayedGuides = guideFiltered ? visibleGuides : visibleGuides.slice(0, guideLimit)
  const remainingGuides = Math.max(0, visibleGuides.length - displayedGuides.length)
  const modelCategories = ['Todos', ...new Set(MODEL_PRESETS.map((item) => item.category))]
  const normalizedModelQuery = normalizeModelSearch(modelQuery.trim())
  const rankedModels = sortPosterModels(MODEL_PRESETS, { globalCounts, personalCounts, mode: modelSort })
  const filteredModels = rankedModels.filter((item) => {
    const matchesCategory = modelCategory === 'Todos' || item.category === modelCategory
    const haystack = normalizeModelSearch([item.name, item.category, item.label, item.product, item.note].join(' '))
    const matchesQuery = !normalizedModelQuery || haystack.includes(normalizedModelQuery)
    return matchesCategory && matchesQuery
  })
  const visibleModels = filteredModels.slice(0, modelLimit)

  return (
    <>
      <SeoHead page={{ ...page, path: '/' + page.slug }} />
      <main id="conteudo-principal" tabIndex={-1} className={'seo-landing' + (isModels ? ' models-page' : '')}>
        <section className={'seo-hero ' + (isInstitutional ? 'seo-hero-institutional' : '')}>
          <div>
            <a className="seo-breadcrumb" href="/">Ofertamática <span>›</span> {page.eyebrow}</a>
            <span className="marketing-kicker">{page.eyebrow}</span>
            <h1>{page.heading}</h1>
            <p>{page.lead}</p>
            {isValidadeZero ? (
              <div className="seo-hero-actions validade-zero-hero-actions">
                <a className="validade-zero-open" href="/validade-zero/" target="_blank" rel="noopener noreferrer" aria-label="Abrir Validade Zero em nova aba">
                  Abrir Validade Zero <span aria-hidden="true">↗</span>
                </a>
                <span>Teste sem login · abre em uma nova aba</span>
              </div>
            ) : null}
            {isValidadeZero ? (
              <div className="validade-zero-product-note" role="note">
                <strong>O mesmo padrão visual do Ofertamática</strong>
                <p>Interface azul e clara, com foco em leitura rápida no estoque. O Validade Zero abre diretamente neste domínio, com seus dados e sua conta próprios.</p>
                <ul aria-label="Recursos do Validade Zero">
                  <li>EAN por câmera</li>
                  <li>Leitura de validade</li>
                  <li>Gestão de lotes</li>
                </ul>
              </div>
            ) : null}
            {!isInstitutional ? (
              <div className="seo-hero-actions">
                <button type="button" onClick={onCreate}>Criar meu cartaz grátis</button>
                <span>Grátis · sem cadastro obrigatório</span>
              </div>
            ) : null}
          </div>
          {!isInstitutional ? (
            <aside className="seo-benefit-card">
              <span>OFERTAMÁTICA</span>
              {page.benefits.map((benefit) => <strong key={benefit}>✓ {benefit}</strong>)}
            </aside>
          ) : null}
        </section>

        {page.slug === 'placas-sazonais' ? <CuratedModelSection slug={page.slug} onCreate={onCreate} /> : null}

        {isModels ? (
          <nav className="model-mode-switch" aria-label="Escolha como usar os modelos">
            <button type="button" aria-pressed={modelMode === 'filled'} onClick={() => chooseModelMode('filled')}>
              <strong>Modelos com preço</strong>
              <small>Escolha uma arte para gerar cartazes com descrição e preço.</small>
            </button>
            <button type="button" aria-pressed={modelMode === 'backgrounds'} onClick={() => chooseModelMode('backgrounds')}>
              <strong>Fundos prontos para imprimir</strong>
              <small>Imprima a arte sem produtos nem preços e use como folha pré-impressa.</small>
            </button>
          </nav>
        ) : null}

        {isModels ? (
          <p className="curated-seasonal-link"><strong>Campanhas e datas especiais:</strong> <a href="/cartaz-black-friday/">16 modelos Black Friday, incluindo fundo branco →</a> <span aria-hidden="true">·</span> <a href="/placas-sazonais/">Halloween, Natal e outras placas sazonais →</a></p>
        ) : null}

        {isModels && modelMode === 'backgrounds' ? (
          <Suspense fallback={<section className="marketing-section"><p>Preparando fundos para impressão...</p></section>}>
            <PrintableBackgroundGallery />
          </Suspense>
        ) : null}

        {isModels && modelMode === 'filled' ? (
          <>
            <section className="marketing-section">
              <div className="marketing-heading">
                <span className="marketing-kicker">GALERIA DE MODELOS</span>
                <h2>{MODEL_PRESETS.length} modelos de placas prontos para começar</h2>
                <p>Escolha um estilo por campanha ou setor. Ao clicar em “Usar este modelo”, as cores e o cabeçalho ficam preparados para o criador.</p>
              </div>
              <div className="model-gallery-tools">
                <div className="model-gallery-search-row">
                  <label className="model-search">
                    <span>Buscar modelo</span>
                    <input
                      ref={modelSearchRef}
                      type="search"
                      name="modelo"
                      autoComplete="off"
                      aria-controls="ofertamatica-model-results"
                      value={modelQuery}
                      placeholder="Ex.: hortifruti, atacado, oferta..."
                      onChange={(event) => {
                        setModelQuery(event.target.value)
                        setModelLimit(12)
                      }}
                    />
                  </label>
                  {modelQuery ? (
                    <button type="button" className="model-search-clear" onClick={() => {
                      setModelQuery('')
                      setModelLimit(12)
                      // O botão desaparece após limpar; preserve o contexto de teclado.
                      modelSearchRef.current?.focus()
                    }}>
                      Limpar busca
                    </button>
                  ) : null}
                </div>
                <strong role="status" aria-live="polite" aria-atomic="true">{visibleModels.length} de {filteredModels.length} encontrados · {MODEL_PRESETS.length} no total</strong>
              </div>
              <div className="model-popularity-toolbar">
                <div className="model-popularity-sort" role="group" aria-label="Ordenar modelos da galeria">
                  {[
                    ['featured', 'Destaques'], ['personal', 'Meus mais usados'], ['original', 'Ordem original'],
                  ].map(([id, label]) => (
                    <button type="button" key={id} aria-pressed={modelSort === id}
                      onClick={() => { setModelSort(id); setModelLimit(12) }}>{label}</button>
                  ))}
                </div>
                <small>{modelSort === 'personal'
                  ? 'Prioriza suas escolhas neste navegador; sem histórico, aparecem os destaques.'
                  : modelSort === 'featured'
                    ? 'Primeiro os modelos de maior destaque; o uso agregado pode ajustar a ordem.'
                    : 'Ordem original do catálogo.'}</small>
              </div>
              <p className="model-filter-swipe-hint">Deslize para ver mais categorias <span aria-hidden="true">→</span></p>
              <div className="model-category-strip" aria-label="Filtrar modelos por categoria">
                {modelCategories.map((category) => (
                  <button
                    type="button"
                    className={modelCategory === category ? 'active' : ''}
                    key={category}
                    onClick={() => {
                      setModelCategory(category)
                      setModelLimit(12)
                    }}
                    aria-pressed={modelCategory === category}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <div className="model-view-switch" role="group" aria-label="Visualização dos modelos">
                <button type="button" aria-pressed={modelView === 'grade'} onClick={() => setModelView('grade')}>Grade compacta</button>
                <button type="button" aria-pressed={modelView === 'detalhes'} onClick={() => setModelView('detalhes')}>Prévia maior</button>
              </div>
              <div id="ofertamatica-model-results" className={'model-showcase-grid ' + (modelView === 'detalhes' ? 'model-gallery-detailed' : 'model-gallery-compact')}>
                {visibleModels.map((item) => <ModelCard item={item} onCreate={onCreate} badge={modelPopularityBadge(item.id, globalCounts)} key={item.id} />)}
              </div>
              {visibleModels.length < filteredModels.length ? (
                <button
                  type="button"
                  className="model-show-more"
                  onClick={() => setModelLimit((value) => Math.min(value + 12, filteredModels.length))}
                >
                  Mostrar mais modelos ({filteredModels.length - visibleModels.length})
                </button>
              ) : null}
              {!filteredModels.length ? (
                <div className="model-empty-state">
                  <strong>Nenhum modelo encontrado</strong>
                  <span>Tente outro termo ou escolha “Todos”.</span>
                  <button type="button" onClick={() => {
                    setModelQuery('')
                    setModelCategory('Todos')
                    setModelLimit(12)
                    // A ação desmonta este estado vazio: volte ao campo de busca.
                    modelSearchRef.current?.focus()
                  }}>Limpar filtros</button>
                </div>
              ) : null}
            </section>
            <section className="marketing-section">
              <div className="marketing-heading">
                <span className="marketing-kicker">TIPOS DE OFERTA</span>
                <h2>Primeiro a placa fica pronta. Depois você escolhe se quer uma condição especial.</h2>
                <p>O fluxo padrão continua em 2 cliques. De/Por, Leve X por Y, Atacado/Varejo, Clube/App e 2ª unidade entram depois como opções, sem burocracia antes do resultado.</p>
              </div>
              <div className="workflow-grid offer-capability-grid">
                <article><span>✓</span><strong>Padrão</strong><p>Produto, unidade e preço em destaque para a rotina do dia a dia.</p></article>
                <article><span>DE</span><strong>De / Por</strong><p>Mostre preço anterior e oferta; o percentual de desconto é calculado automaticamente.</p></article>
                <article><span>X</span><strong>Leve X por Y</strong><p>Informe a quantidade, o valor do combo e, se quiser, o preço unitário “cada”.</p></article>
                <article><span>2</span><strong>Atacado / Varejo</strong><p>Exiba os dois preços e informe a quantidade mínima exigida para o atacado.</p></article>
                <article><span>★</span><strong>Clube / App</strong><p>Mostre um preço exclusivo e mantenha o preço normal como referência.</p></article>
                <article><span>2ª</span><strong>2ª unidade</strong><p>Comunique um valor especial para a segunda unidade sem criar outro cartaz.</p></article>
                <article><span>⏱</span><strong>Próximo à validade</strong><p>Sinalize produtos que precisam girar mais rápido e use a validade no próprio cartaz.</p></article>
                <article><span>!</span><strong>Últimas unidades</strong><p>Destaque saldo final ou estoque curto sem perder a leitura principal de produto e preço.</p></article>
              </div>
            </section>
          </>
        ) : null}

        {isPaperGuide ? <PaperGuide page={page} /> : null}

        {isFormats ? (
          <section className="marketing-section format-home-refresh format-guide-section">
            <div className="marketing-heading format-guide-heading">
              <span className="marketing-kicker">TAMANHO FÍSICO</span>
              <h2>Compare papel, divisão e uso recomendado</h2>
              <p>Os mesmos cartazes da página inicial: confira quantas placas cabem em cada folha, compare os tamanhos e selecione o formato para criar.</p>
            </div>
            <div className="format-showcase-grid">
              {POSTER_FORMAT_OPTIONS.filter((format) => format.id !== 'SRA3').map((format) => (
                <FormatOptionCard
                  key={format.id}
                  format={format}
                  onSelect={onChooseFormat || onCreate}
                />
              ))}
            </div>
            <div className="paper-guide-inline">
              <strong>Dúvida sobre papel ou gramatura?</strong>
              <p>O formato é uma parte da escolha. Confira também qual papel usar em cada tipo de cartaz e como imprimir no tamanho correto.</p>
              <a href="/qual-papel-usar-para-cartaz/">Qual papel usar para cartazes A4, A5 e A3 →</a>
            </div>
            <button className="marketing-primary-cta" type="button" onClick={onCreate}>Escolher um formato no criador</button>
          </section>
        ) : null}

        {isHow ? (
          <>
            <section className="marketing-section">
              <div className="marketing-heading">
                <span className="marketing-kicker">2 CLIQUES · PLACA PRONTA</span>
                <h2>O resultado vem antes da personalização</h2>
                <p>O fluxo principal foi reduzido ao essencial. Ajustes visuais e condições especiais existem, mas só entram se você quiser.</p>
              </div>
              <div className="workflow-grid">
                <article><span>1</span><strong>Escolha o formato</strong><p>Selecione A7, A6, A5, A4, A3 ou a quantidade de placas por folha.</p></article>
                <article><span>2</span><strong>Cole e gere</strong><p>Cole direto do Excel/ERP, mesmo com cabeçalho, ou importe TXT, CSV, XLS e XLSX.</p></article>
                <article><span>+</span><strong>Personalize se quiser</strong><p>Header, cores, fonte e tipo de oferta ficam disponíveis sem bloquear o resultado.</p></article>
                <article><span>✓</span><strong>Revise e imprima</strong><p>Confira papel, orientação e preços antes de enviar para a impressora.</p></article>
              </div>
            </section>
            <p className="how-retention-note">Sem cadastro para começar. Seu último trabalho fica salvo neste dispositivo para continuar depois.</p>
          </>
        ) : null}

        {isGuides ? (
          <section className="marketing-section retail-guides-section">
            <div className="marketing-heading">
              <span className="marketing-kicker">COMECE POR AQUI</span>
              <h2>Encontre o guia pela sua necessidade</h2>
              <p>Da preparação dos produtos à impressão, escolha o assunto que ajuda sua loja agora.</p>
            </div>

            {page.sections?.length ? (
              <div className="retail-guide-intro-grid" aria-label="Orientações essenciais">
                {page.sections.map((section, index) => {
                  const links = [
                    { href: '/criador-de-cartaz-de-oferta/', label: 'Começar a criar placas' },
                    { href: '/modelos/', label: 'Explorar modelos' },
                    { href: '/qual-papel-usar-para-cartaz/', label: 'Ver papel e impressão' },
                  ]
                  const link = links[index]
                  return (
                    <article className="retail-guide-intro-card" key={section.title}>
                      <span className="retail-guide-step" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                      <h3>{section.title}</h3>
                      <p>{section.text}</p>
                      {link ? <a href={link.href}>{link.label} <span aria-hidden="true">→</span></a> : null}
                    </article>
                  )
                })}
              </div>
            ) : null}

            <a className="paper-guide-featured retail-guide-paper-link" href="/qual-papel-usar-para-cartaz/">
              <span className="retail-guide-paper-icon" aria-hidden="true">▤</span>
              <span className="retail-guide-paper-copy">
                <span>GUIA DE IMPRESSÃO</span>
                <strong>Qual papel usar para cartazes de oferta?</strong>
                <small>Compare A4, A5 e A3, gramaturas, margens e escala de impressão</small>
              </span>
              <b aria-hidden="true">→</b>
            </a>

            <div className="retail-guide-catalog" aria-label="Catálogo de guias para varejo">
              <div className="retail-guide-catalog-heading">
                <div>
                  <span className="marketing-kicker">EXPLORE OS ASSUNTOS</span>
                  <h3>Guias para cada etapa da sua loja</h3>
                  <p>Filtre por departamento ou busque um tema específico.</p>
                </div>
                <label className="retail-guide-search">
                  <span>Buscar guia</span>
                  <input
                    type="search"
                    placeholder="Ex.: açougue, A4, preço..."
                    value={guideQuery}
                    onChange={(event) => setGuideQuery(event.target.value)}
                  />
                </label>
              </div>
              <div className="retail-guide-categories" aria-label="Filtrar guias por assunto">
                {['Todos', ...guideCategoryNames].map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={guideCategory === category ? 'active' : ''}
                    aria-pressed={guideCategory === category}
                    onClick={() => setGuideCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <div className="retail-guide-results" aria-live="polite">
                {displayedGuides.length} de {SEO_PAGES.length} guias visíveis
                {guideFiltered ? ' · busca e filtros aplicados' : ''}
              </div>
              <div className="retail-guide-card-grid">
                {displayedGuides.map((item) => (
                  <a className="retail-guide-catalog-card" href={'/' + item.slug + '/'} key={item.slug}>
                    <span className="retail-guide-card-category">{item.group}</span>
                    <h4>{item.heading}</h4>
                    <p>{item.description}</p>
                    <span className="retail-guide-card-link">Abrir guia <span aria-hidden="true">→</span></span>
                  </a>
                ))}
              </div>
              {!guideFiltered && remainingGuides > 0 ? (
                <button type="button" className="retail-guide-show-more" onClick={() => setGuideLimit(SEO_PAGES.length)}>
                  Ver todos os guias <span aria-hidden="true">→</span>
                  <small>Mais {remainingGuides} conteúdos</small>
                </button>
              ) : null}
              {!guideFiltered && guideLimit > 6 && window.matchMedia('(max-width: 650px)').matches ? (
                <button type="button" className="retail-guide-show-less" onClick={() => setGuideLimit(6)}>Mostrar menos guias <span aria-hidden="true">↑</span></button>
              ) : null}
              {!visibleGuides.length ? (
                <div className="retail-guide-empty">
                  <strong>Nenhum guia encontrado.</strong>
                  <p>Tente outro tema ou veja todos os guias disponíveis.</p>
                  <button type="button" onClick={() => { setGuideQuery(''); setGuideCategory('Todos') }}>Mostrar todos os guias</button>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {isGuides ? <FaqSection /> : null}

        {page.slug === 'privacidade' ? (
          <section className="marketing-section privacy-preferences-panel" id="preferencias-de-cookies"
            aria-labelledby="privacy-preferences-heading">
            <div>
              <span className="marketing-kicker">CONTROLE DE DADOS</span>
              <h2 id="privacy-preferences-heading">Gerencie suas preferências de cookies</h2>
              <p>Você pode revisar, aceitar, rejeitar ou revogar cookies opcionais quando quiser. A ferramenta de criação de cartazes continua disponível mesmo sem aceitar.</p>
            </div>
            <button type="button" onClick={() => window.dispatchEvent(new Event('oferta-open-consent'))}>
              Gerenciar preferências de cookies
            </button>
          </section>
        ) : null}

        {['fale-conosco', 'privacidade', 'termos'].includes(page.slug) ? (
          <section className="marketing-section institutional-email" aria-label="Contato oficial">
            <div>
              <span className="marketing-kicker">CONTATO OFICIAL</span>
              <h2>{page.slug === 'fale-conosco' ? 'Fale com nosso atendimento' : 'Fale conosco por e-mail'}</h2>
              <p>{page.slug === 'privacidade'
                ? 'Use este canal para questões de privacidade e solicitações relacionadas aos seus dados.'
                : page.slug === 'termos'
                  ? 'Envie dúvidas sobre os termos de uso ou o funcionamento da Ofertamática.'
                  : 'Dúvidas, problemas, sugestões e assuntos privados podem ser encaminhados diretamente para nossa equipe.'}</p>
              <div className="institutional-email-actions">
                <a className="institutional-email-address" href={'mailto:atendimento@ofertamatica.com.br?subject=' + (page.slug === 'privacidade' ? 'Privacidade%20-%20Ofertam%C3%A1tica' : page.slug === 'termos' ? 'Termos%20de%20Uso%20-%20Ofertam%C3%A1tica' : 'Atendimento%20Ofertam%C3%A1tica')}>
                  atendimento@ofertamatica.com.br <span aria-hidden="true">↗</span>
                </a>
                <button className="institutional-email-copy" type="button" onClick={copySupportEmail}>Copiar e-mail</button>
              </div>
              <span className="institutional-copy-status" role="status" aria-live="polite">{copySupportStatus}</span>
            </div>
            <span className="institutional-email-hint">O botão abre o aplicativo de e-mail configurado no dispositivo.</span>
          </section>
        ) : null}

        {(isLegal || isTrust) ? (
          <>
            {page.updatedAt ? <p className="trust-updated">{page.updatedAt}</p> : null}
            <section className="marketing-section legal-content trust-content">
              {(page.sections || []).map((section) => (
                <article key={section.title}>
                  <h2>{section.title}</h2>
                  <p>{section.text}</p>
                </article>
              ))}
            </section>
            {page.links?.length ? (
              <section className="marketing-section contact-actions" aria-label="Ajuda rápida">
                <div className="marketing-heading">
                  <span className="marketing-kicker">AJUDA RÁPIDA</span>
                  <h2>Encontre a informação que precisa</h2>
                </div>
                <div className="contact-link-grid">
                  {page.links.map((link) => (
                    <a href={link.href} key={link.href} target={link.href.startsWith('https://') ? '_blank' : undefined} rel={link.href.startsWith('https://') ? 'noopener noreferrer' : undefined}>
                      <strong>{link.label}</strong>
                      <span>{link.note}</span>
                      <b>Abrir →</b>
                    </a>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        {!isInstitutional ? <SearchTopicSections slug={page.slug} /> : null}

        {/* Páginas institucionais, catálogo, guias e navegação não solicitam anúncios. */}

        <section className="marketing-final-cta">
          <div>
            <span className="marketing-kicker">{isInstitutional ? 'OFERTAMÁTICA' : 'CRIE AGORA'}</span>
            <h2>{isInstitutional ? 'Voltar ao criador' : 'Monte sua próxima placa'}</h2>
            <p>{isInstitutional ? 'Escolha o formato e continue a criação.' : 'Escolha o formato, informe os produtos e revise antes de imprimir.'}</p>
          </div>
          <button type="button" onClick={onCreate}>Criar cartaz grátis</button>
        </section>

        <MarketingFooter />
      </main>
    </>
  )
}


/* Cada página SEO mostra um exemplo próprio em vez de repetir só caixas de texto.
   Preços são explicitamente fictícios; a placa é ilustrativa e não substitui a prévia real do editor. */
const SEO_POSTER_EXAMPLES = {
  'placas-para-padaria': { header: 'PADARIA', product: 'PÃO FRANCÊS', unit: 'KG', price: '12,90', color: '#fff0c6' },
  'cartazes-para-acougue': { header: 'AÇOUGUE', product: 'CONTRA FILÉ', unit: 'KG', price: '39,90', color: '#ffe8c9' },
  'cartazes-a-partir-de-excel': { header: 'OFERTA', product: 'ARROZ TIPO 1', unit: '5 KG', price: '24,90', color: '#fff078' },
  'cartaz-para-supermercado': { header: 'OFERTA', product: 'CAFÉ TORRADO', unit: '500 G', price: '18,90', color: '#fff078' },
  'criador-de-cartaz-de-oferta': { header: 'OFERTA', product: 'LEITE INTEGRAL', unit: '1 L', price: '4,99', color: '#fff078' },
  'gerador-de-cartaz-de-promocao': { header: 'PROMOÇÃO', product: 'BISCOITO', unit: 'PACOTE', price: '3,99', color: '#fff078' },
  'cartaz-de-preco-online': { header: 'PREÇO BAIXO', product: 'MACARRÃO', unit: '500 G', price: '4,49', color: '#e9fae1', accent: '#147b46' },
  'cartaz-de-oferta-para-imprimir': { header: 'OFERTA', product: 'AÇÚCAR', unit: '1 KG', price: '3,99', color: '#fff078' },
  'cartaz-a4': { header: 'OFERTA A4', product: 'FEIJÃO CARIOCA', unit: '1 KG', price: '7,49', color: '#fff078' },
  'cartaz-de-por': { header: 'OFERTA', product: 'ARROZ TIPO 1', unit: '5 KG', price: '19,90', regular: '24,90', color: '#fff078' },
  'cartaz-atacado-varejo': { header: 'ATACADO', product: 'REFRIGERANTE', unit: '2 L', price: '7,99', regular: '8,99', wholesale: true, color: '#fff078' },
  'como-fazer-cartaz-de-oferta': { header: 'OFERTA', product: 'MAMÃO FORMOSA', unit: 'KG', price: '4,99', color: '#fff078' },
}
function SeoPosterExample({ page, onCreate }) {
  const example = SEO_POSTER_EXAMPLES[page.slug]
  if (!example) return null
  return (
    <section className="marketing-section seo-poster-example" aria-label="Exemplo ilustrativo de cartaz">
      <div className="seo-poster-example-copy">
        <span className="marketing-kicker">VEJA UM EXEMPLO</span>
        <h2>Assim pode ficar seu cartaz</h2>
        <p>O exemplo abaixo usa dados fictícios para mostrar o contraste entre nome do produto, unidade e preço. Personalize seu modelo e confira as medidas no editor antes da impressão.</p>
        {example.regular ? <p className="seo-example-tip">{example.wholesale ? 'Atacado e varejo precisam indicar claramente a quantidade mínima.' : 'O valor anterior aparece como referência, sem reduzir o destaque da oferta.'}</p> : null}
        <button type="button" className="seo-example-create" onClick={onCreate}>Criar meu cartaz <span aria-hidden="true">→</span></button>
      </div>
      <div className="seo-example-frame">
        <div className="seo-example-art" style={{ '--example-paper': example.color, '--example-accent': example.accent || '#e21d2e' }} role="img" aria-label={'Exemplo fictício: ' + example.product + ' ' + example.unit + ', R$ ' + example.price}>
          <div className="seo-example-band">{example.header}</div>
          <div className="seo-example-product">{example.product}</div>
          <div className="seo-example-unit">{example.unit}</div>
          <div className="seo-example-divider" />
          {example.regular ? <div className="seo-example-regular">{example.wholesale ? 'VAREJO: R$ ' : 'DE R$ '}{example.regular}</div> : null}
          <div className="seo-example-value"><span>R$</span>{example.price}</div>
          <div className="seo-example-bottom">{example.wholesale ? 'CONSULTE A QUANTIDADE MÍNIMA' : 'EXEMPLO DEMONSTRATIVO'}</div>
        </div>
        <small>Preço ilustrativo, não representa oferta comercial.</small>
      </div>
    </section>
  )
}

export function SeoLanding({ page, onCreate }) {
  const isBlackFriday = page.slug === 'cartaz-black-friday'
  const gallery = curatedModelsForSlug(page.slug)?.gallery
  return (
    <>
      <SeoHead page={{ ...page, path: '/' + page.slug }} />
      <main id="conteudo-principal" tabIndex={-1} className={'seo-landing' + (gallery ? ' campaign-gallery-landing' : '') + (isBlackFriday ? ' black-friday-landing' : '')}>
        <section className="seo-hero seo-hero-guide">
          <div>
            <a className="seo-breadcrumb" href="/">Ofertamática <span>›</span> {page.eyebrow}</a>
            <span className="marketing-kicker">{page.eyebrow}</span>
            <h1>{page.heading}</h1>
            <p>{page.lead}</p>
            <div className="seo-hero-actions">
              {gallery ? (
                <>
                  <a className="black-friday-hero-models" href={'#' + gallery.anchor}>{gallery.heroLink} <span aria-hidden="true">↓</span></a>
                  <button type="button" onClick={onCreate}>Criar cartaz sem modelo</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={onCreate}>Criar cartaz</button>
                  <a href="/guias-para-varejo/">Ver todos os guias</a>
                </>
              )}
            </div>
          </div>
          <aside className="seo-benefit-card">
            {page.benefits.map((benefit) => <strong key={benefit}>✓ {benefit}</strong>)}
          </aside>
        </section>

        {/* Páginas-galeria (Black Friday, Natal) são coleções para escolher, não tutoriais genéricos.
            Os cartazes reais são a primeira coisa após a apresentação da campanha. */}
        {!gallery ? <SeoPosterExample page={page} onCreate={onCreate} /> : null}
        <CuratedModelSection slug={page.slug} onCreate={onCreate} />

        <RetailCalculator key={page.slug} slug={page.slug} />
        {page.slug === 'cartazes-a-partir-de-excel' ? <RetailListReview onCreate={onCreate} /> : null}

        <SearchTopicSections slug={page.slug} />

        {page.sections?.length ? (
          <section className="marketing-section" aria-label="Orientações específicas">
            <div className="marketing-heading">
              <span className="marketing-kicker">EXEMPLOS E CUIDADOS</span>
              <h2>Como usar estas placas na loja</h2>
            </div>
            <div className="store-use-grid">
              {page.sections.map((section) => (
                <article key={section.title}>
                  <h2>{section.title}</h2>
                  <p>{section.text}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {page.links?.length ? (
          <nav className="related-pages" aria-label="Links úteis para esta página">
            <span className="marketing-kicker">APRENDA MAIS</span>
            <h2>Outros recursos úteis</h2>
            <div>
              {page.links.map((link) => (
                <a href={link.href} key={link.href}>{link.label}<span>→</span></a>
              ))}
            </div>
          </nav>
        ) : null}

        <section className="marketing-section practical-section">
          <div className="marketing-heading">
            <span className="marketing-kicker">NA PRÁTICA</span>
            <h2>O que vale observar</h2>
          </div>
          <div className="practical-grid">
            {page.tips.map((tip, index) => (
              <article key={tip}><span>{String(index + 1).padStart(2, '0')}</span><p>{tip}</p></article>
            ))}
          </div>
        </section>

        {page.storeUse?.length ? (
          <section className="marketing-section store-use-section">
            <div className="marketing-heading">
              <span className="marketing-kicker">NA LOJA</span>
              <h2>Como aplicar no dia a dia</h2>
            </div>
            <div className="store-use-grid">
              {page.storeUse.map((item, index) => (
                <article key={item}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <p>{item}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* Somente guias com explicações específicas e exemplos poderão exibir anúncios,
            quando o AdSense estiver aprovado e a flag de produção estiver habilitada. */}
        {page.sections?.length >= 2 && page.tips?.length >= 3 && page.storeUse?.length >= 2
          ? <AdUnit placement={'seo-' + page.slug} />
          : null}

        <section className="related-pages">
          <span className="marketing-kicker">CONTINUE</span>
          <h2>Guias relacionados</h2>
          <div>
            {relatedPages(page).map((item) => (
              <a href={'/' + item.slug + '/'} key={item.slug}>{item.heading}<span>→</span></a>
            ))}
          </div>
        </section>

        <section className="marketing-final-cta compact-final-cta">
          <div>
            <span className="marketing-kicker">PRONTO PARA CRIAR?</span>
            <h2>Abra o criador e monte a placa</h2>
            <p>O resultado pode ser revisado e personalizado antes da impressão.</p>
          </div>
          <button type="button" onClick={onCreate}>Abrir criador</button>
        </section>

        <MarketingFooter />
      </main>
    </>
  )
}
